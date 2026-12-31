# EduLanka

EduLanka is a free learning platform for Sri Lankan children (Grades 1 to 5). Students learn through subjects, games and quizzes in English, Sinhala and Tamil, and can follow their progress. There are four roles: student, parent, teacher and admin.

## What is in this repository

| Folder or file | What it is |
| --- | --- |
| `src/` | The web app (React, TypeScript, Tailwind CSS, Vite). |
| `public/` | Static files served by the web app. |
| `backend/` | The Express API that handles trusted operations such as roles and quiz creation. It has its own [README](backend/README.md). |
| `firestore.rules` | Firestore security rules. |
| `docs/` | Project documents. |
| `.figma/` | Figma Make project files. |
| `package.json` | Web app scripts and dependencies. |

## Requirements

- Node.js `20.19` or newer (or `22.12` or newer). Check with `node -v`.
- npm (it comes with Node.js). Use npm in this project. `package-lock.json` is the lockfile.
- Access to the team's Firebase project, for the backend credentials (see below).

## Run the web app

1. Install the dependencies (once, and again whenever `package.json` changes):

   ```powershell
   npm install
   ```

2. Start the app:

   ```powershell
   npm run dev
   ```

3. Open `http://localhost:8443` in your browser.

## Run the backend

Some features call the backend API, for example the admin dashboard (user list, roles and metrics) and quiz creation. Run the backend in a **second terminal**, at the same time as the web app.

1. Go to the backend folder and install its dependencies (once):

   ```powershell
   cd backend
   npm install
   ```

2. Copy `.env.example` to `.env`:

   ```powershell
   copy .env.example .env
   ```

3. Add the Firebase service-account credentials. Ask the team leader for the file. Put it in `backend/` as `serviceAccountKey.json`, or use the options in the [backend README](backend/README.md).
4. Start the API:

   ```powershell
   npm run dev
   ```

The API runs at `http://localhost:3000`. Check it at `http://localhost:3000/api/health`.

Full backend setup, all API routes, environment variables and troubleshooting are in [backend/README.md](backend/README.md).

## Scripts

Web app (run in the main folder):

- `npm run dev` - start the development server at `http://localhost:8443`.
- `npm run build` - build the app for production.
- `npm run preview` - preview the production build.
- `npm run format` - format the code.

Backend (run in `backend/`): `npm run dev`, `npm start`, `npm test`. See the [backend README](backend/README.md).

## Tests

The backend has automated API tests:

```powershell
cd backend
npm test
```

They use fake Firebase credentials, so they need no key file and no internet connection.

## Roles and the first admin

Users have one of four roles: `student`, `parent`, `teacher` or `admin`. Only an admin can change another user's role. The very first admin is created once with a script. The steps are in the **Create the first admin** section of the [backend README](backend/README.md).

## Working as a team

- Create a branch for each task, and open a pull request into `main`. Do not push straight to `main`.
- Pull the latest `main` before you start a new branch:

  ```powershell
  git checkout main
  git pull
  git checkout -b your-name/short-task-name
  ```

- Add only the files you changed (`git add path/to/file`). Avoid `git add .`.
- Run `npm test` in `backend/` before you open a pull request that changes the backend.

## Security reminders

- Never commit `.env` files or `serviceAccountKey.json`. They are secrets. Anyone with the service-account key can act as an administrator of the Firebase project.
- Do not paste keys, tokens or passwords into chats, issues or pull requests.
- If a secret is ever committed by mistake, tell the team leader straight away so the key can be replaced.
