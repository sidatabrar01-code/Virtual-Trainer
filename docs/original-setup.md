# AI Virtual Trainer

Use this as your main source folder. The web app and installed PWA use the same Firebase Hosting site at https://ai-virtual-trainer-8651f.web.app/ and the existing cloud accounts. Keep your old ZIP as a backup. No new Firebase project, database or admin account is needed.

## 1. Preview on Windows

Extract the ZIP. Open Virtual-Trainer in VS Code. The Explorer should show .github, public, src, scripts, firebase.json and package.json. In Terminal > New Terminal use PowerShell. Install Git for Windows if git --version is unavailable. Node.js 22 or newer is recommended.

```powershell
npm ci
npm start
```

Open http://127.0.0.1:4173/ and choose Local account. Create a test user. This preview uses local storage. It cannot sign into production. Press Ctrl+C to stop. Run npm start again after edits to rebuild. Use npm run emulate for isolated cloud testing as described in FIREBASE.md.

## 2. Put this folder on GitHub once

Create an empty private repository at https://github.com/new named virtual-trainer. Leave README, license and gitignore unchecked. If you already have a repository with work in it, use a new empty one or merge carefully. Do not force-push. Replace YOUR_USERNAME with your GitHub username below.

```powershell
git init -b main
git add .
git status
git commit -m "Add Virtual Trainer web app and PWA"
git remote add origin https://github.com/YOUR_USERNAME/virtual-trainer.git
git push -u origin main
```

If Git asks for your identity, set git config user.name "Your Name" and git config user.email "Your GitHub email", then retry the commit. Complete GitHub sign-in in your browser. The first push runs the checks. The publish step skips until you connect Firebase.

## 3. Link Firebase to this repository once

In the same terminal run the Firebase CLI you already installed.

```powershell
firebase login
firebase init hosting:github --project ai-virtual-trainer-8651f
```

- Select the Google account that owns the project. Approve GitHub access for the intended repository. Enter YOUR_USERNAME/virtual-trainer when prompted.
- Answer No for the wizard's build script and automatic live deployment prompts. This ZIP already has both in .github/workflows/publish.yml. Decline overwriting existing files. The wizard may generate extra firebase-hosting-*.yml files. These are ignored by Git. Keep only publish.yml tracked.
- In GitHub open Settings > Secrets and variables > Actions. Confirm that FIREBASE_SERVICE_ACCOUNT_AI_VIRTUAL_TRAINER_8651F exists. The wizard creates a Firebase Hosting service account key and stores it as a repository secret. Never paste a key into chat or Git. If your organization blocks service account keys, stop here and use an approved keyless workflow or the manual command below.
- Run git status and check that the setup did not change firebase.json or replace dist/ as the hosting directory. If your local CLI chose a different secret name, change both references in publish.yml to the exact name shown in GitHub.
- Open the repository's Actions tab, choose **Check and publish Virtual Trainer**, then Run workflow on main. Confirm that **Publish to live Firebase Hosting** actually ran. A green build alone does not mean deployment if the secret was missing. This action replaces the live website and leaves Firestore rules unchanged.

## 4. Future changes

Edit the source in this folder. Check the result with npm start and stop the preview with Ctrl+C. Here is a sample update to the homepage.

```powershell
npm run build
npm test
git status
git add public/index.html
git commit -m "Update homepage"
git push
```

Stage every file you changed intentionally. The main branch publishes automatically after checks. Review the Actions log for the live step. Only give trusted people write access to main. To reverse a bad change, use git revert COMMIT_ID and push the resulting commit.

If you prefer to deploy manually after signing in to Firebase, npm run deploy builds, tests and publishes Hosting only. Firestore rules require a separate reviewed deployment. The tests on GitHub check the build and counting logic. See tests/ for separate local browser tests.

## 5. Install the web app after the live deployment

Visit your live HTTPS site in Chrome or Edge. Wait for the first download to finish. Use Install Virtual Trainer if shown or the browser's install option. On iPhone use Safari > Share > Add to Home Screen. Browser eligibility and menu wording vary.

The app caches public files including the pose runtime for offline local workouts. Cloud sign-in, admin functions and sync require a connection. Local accounts do not automatically transfer to other browsers or devices. The worker excludes Firebase API responses. Reopen or reload online to receive updates. A running workout is never force-reloaded. The original Android APK and downloaded HTML copies stay separate.

## Where to edit

| Source | Responsibility |
| --- | --- |
| public/index.html, public/style.css | Layout and appearance |
| public/app.js, public/workouts.js | Camera, movement rules, workouts and progress |
| src/cloud.js, public/admin.css | Firebase login, sync and admin panel |
| public/manifest.webmanifest, public/install.js, public/install.css | Installation and app identity |
| src/sw.js, scripts/build.mjs | Offline files and versioned filenames |
| firestore.rules | Cloud data access rules |
| .github/workflows/publish.yml | Checks and Hosting deployment |

Do not edit dist/ or node_modules/. Both are generated. The model in public/pose.js is a bundled third-party dependency. Check FIREBASE.md for role assignment and privacy details.

References: https://firebase.google.com/docs/hosting/github-integration and https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps/Guides/Making_PWAs_installable
