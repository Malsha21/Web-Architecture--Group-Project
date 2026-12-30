import { after, before, beforeEach, describe, it, mock } from 'node:test';
import assert from 'node:assert/strict';
import { generateKeyPairSync } from 'node:crypto';

// ---------------------------------------------------------------------------
// Setup: fake Firebase credentials and fake Firebase calls.
// These tests never contact Firebase and never need serviceAccountKey.json.
// ---------------------------------------------------------------------------
const { privateKey } = generateKeyPairSync('rsa', {
  modulusLength: 2048,
  privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
  publicKeyEncoding: { type: 'spki', format: 'pem' },
});

process.env.FIREBASE_SERVICE_ACCOUNT_JSON = JSON.stringify({
  type: 'service_account',
  project_id: 'test-project',
  private_key_id: 'test',
  private_key: privateKey,
  client_email: 'test@test-project.iam.gserviceaccount.com',
  client_id: '1',
});
process.env.RATE_LIMIT_MAX = '1000';

// Import after the settings above (a normal import would run too early)
const { default: app } = await import('../app.js');
const { auth, db } = await import('../firebase-admin.js');

// Fake signed-in users. The token text decides who is "logged in".
const FAKE_USERS = {
  'admin-token': { uid: 'admin1', role: 'admin' },
  'teacher-token': { uid: 'teacher1', role: 'teacher' },
  'student-token': { uid: 'student1', role: 'student' },
};

let server;
let baseUrl;
let savedProfiles = []; // every Firestore write the route tries to make

before(() => {
  mock.method(auth, 'verifyIdToken', async (token) => {
    if (FAKE_USERS[token]) return FAKE_USERS[token];
    throw new Error('Invalid token');
  });
  // The user whose role is being changed already has another claim ("theme")
  mock.method(auth, 'getUser', async (uid) => ({
    uid,
    customClaims: { role: 'student', theme: 'blue' },
  }));
  mock.method(auth, 'setCustomUserClaims', async () => {});
  mock.method(db, 'collection', (name) => ({
    doc: (id) => ({
      set: async (data, options) => { savedProfiles.push({ name, id, data, options }); },
    }),
  }));

  server = app.listen(0);
  baseUrl = `http://localhost:${server.address().port}`;
});

beforeEach(() => {
  auth.setCustomUserClaims.mock.resetCalls();
  savedProfiles = [];
});

after(() => {
  mock.restoreAll();
  server.closeAllConnections?.();
  server.close();
});

async function changeRole(uid, { token, role, rawBody } = {}) {
  const headers = { 'content-type': 'application/json' };
  if (token) headers.authorization = `Bearer ${token}`;
  const body = rawBody !== undefined ? rawBody : JSON.stringify({ role });
  const response = await fetch(`${baseUrl}/api/users/${uid}/role`, { method: 'PATCH', headers, body });
  return { status: response.status, body: await response.json() };
}

const claimsCalls = () => auth.setCustomUserClaims.mock.calls.length;

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------
describe('role change: an admin changes another user', () => {
  it('updates the role and keeps the other claims', async () => {
    const { status, body } = await changeRole('student1', { token: 'admin-token', role: 'teacher' });
    assert.equal(status, 200);
    assert.equal(body.uid, 'student1');
    assert.equal(body.role, 'teacher');

    assert.equal(claimsCalls(), 1);
    assert.deepEqual(auth.setCustomUserClaims.mock.calls[0].arguments, [
      'student1',
      { role: 'teacher', theme: 'blue' },
    ]);
  });

  it('also saves the new role in the Firestore profile', async () => {
    await changeRole('student1', { token: 'admin-token', role: 'parent' });
    assert.equal(savedProfiles.length, 1);
    assert.equal(savedProfiles[0].name, 'users');
    assert.equal(savedProfiles[0].id, 'student1');
    assert.equal(savedProfiles[0].data.role, 'parent');
    assert.deepEqual(savedProfiles[0].options, { merge: true });
  });

  it('accepts a role written in capital letters', async () => {
    const { status, body } = await changeRole('student1', { token: 'admin-token', role: 'TEACHER' });
    assert.equal(status, 200);
    assert.equal(body.role, 'teacher');
  });

  it('lets an admin promote another user to admin', async () => {
    const { status, body } = await changeRole('student1', { token: 'admin-token', role: 'admin' });
    assert.equal(status, 200);
    assert.equal(body.role, 'admin');
  });
});

describe('self-demotion block: an admin cannot remove their own admin role', () => {
  for (const role of ['student', 'parent', 'teacher']) {
    it(`blocks admin -> ${role} with 403 and changes nothing`, async () => {
      const { status, body } = await changeRole('admin1', { token: 'admin-token', role });
      assert.equal(status, 403);
      assert.equal(body.error, 'Admins cannot remove their own admin role.');
      assert.equal(claimsCalls(), 0, 'claims must not be changed');
      assert.equal(savedProfiles.length, 0, 'Firestore must not be written');
    });
  }

  it('blocks it even when the role is written in capital letters', async () => {
    const { status } = await changeRole('admin1', { token: 'admin-token', role: 'STUDENT' });
    assert.equal(status, 403);
    assert.equal(claimsCalls(), 0);
  });

  it('still lets an admin keep their own admin role', async () => {
    const { status, body } = await changeRole('admin1', { token: 'admin-token', role: 'admin' });
    assert.equal(status, 200);
    assert.equal(body.role, 'admin');
  });
});

describe('role change: who is allowed to do it', () => {
  it('a student gets 403 and nothing changes', async () => {
    const { status } = await changeRole('student1', { token: 'student-token', role: 'admin' });
    assert.equal(status, 403);
    assert.equal(claimsCalls(), 0);
    assert.equal(savedProfiles.length, 0);
  });

  it('a teacher gets 403 and nothing changes', async () => {
    const { status } = await changeRole('student1', { token: 'teacher-token', role: 'admin' });
    assert.equal(status, 403);
    assert.equal(claimsCalls(), 0);
  });

  it('a request without a token gets 401 and nothing changes', async () => {
    const { status } = await changeRole('student1', { role: 'teacher' });
    assert.equal(status, 401);
    assert.equal(claimsCalls(), 0);
  });
});

describe('role change: bad input', () => {
  it('rejects a role that does not exist', async () => {
    const { status } = await changeRole('student1', { token: 'admin-token', role: 'king' });
    assert.equal(status, 400);
    assert.equal(claimsCalls(), 0);
  });

  it('rejects a request with no role', async () => {
    const { status } = await changeRole('student1', { token: 'admin-token', rawBody: '{}' });
    assert.equal(status, 400);
    assert.equal(claimsCalls(), 0);
  });
});
