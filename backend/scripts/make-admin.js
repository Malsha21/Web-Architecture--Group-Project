// Makes an existing user an admin.
//
// Usage (run it from the backend folder):
//   node scripts/make-admin.js user@example.com
//
// The user must already have an account (registered in the app).
import { auth, db } from '../firebase-admin.js';

const email = (process.argv[2] || '').trim().toLowerCase();

if (!email || !email.includes('@')) {
  console.error('Usage: node scripts/make-admin.js user@example.com');
  process.exit(1);
}

try {
  const user = await auth.getUserByEmail(email);
  const claims = user.customClaims || {};

  if (claims.role === 'admin') {
    console.log(`${email} is already an admin.`);
  } else {
    // Keep any other claims the user already has
    await auth.setCustomUserClaims(user.uid, { ...claims, role: 'admin' });
    console.log(`${email} (uid ${user.uid}) now has the admin role.`);
  }

  // Keep the Firestore profile in step with the claim
  await db.collection('users').doc(user.uid).set(
    { role: 'admin', updatedAt: new Date().toISOString() },
    { merge: true },
  );
  console.log('Firestore profile updated.');
  console.log('The user must sign out and sign in again to receive the new role.');
  process.exit(0);
} catch (error) {
  if (error.code === 'auth/user-not-found') {
    console.error(`No account found for ${email}. Register in the app first, then run this again.`);
  } else {
    console.error('Could not make this user an admin:', error.message);
  }
  process.exit(1);
}
