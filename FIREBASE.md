# Virtual Trainer | Firebase and admin setup

## Existing project

The default project is ai-virtual-trainer-8651f. The hosted admin version already has a database and an admin account. Reuse them. See README.md for setup and updates. Hosting reads the project configuration from /__/firebase/init.json. The GitHub workflow publishes only dist/. No private credentials belong in the project.

If you intentionally change the database rules, review the differences from the live rules, test in the emulators and only then deploy them separately. This command overwrites the default database rules.

```
firebase deploy --only firestore:rules --project ai-virtual-trainer-8651f
```

## Assign your first administrator

1. On the hosted site choose Cloud account and create your own account with an email and a unique password. If you already created it, sign in. Under Account details on Home, copy your Firebase UID. You can also find it in Firebase Console under Authentication > Users.
2. Sign out. In Firebase Console, open Firestore Database > Data > Start collection. Use the collection ID admins. If it exists, use Add document.
3. For Document ID paste your own UID exactly. Do not use Auto-ID or your email. Add the string field label with the value Owner, and save.
4. On the website select Admin dashboard and sign in with the same email and password. There is no default admin password. Only the project owner or another trusted console operator should create role documents. A document's existence grants the role. Delete the role document to revoke it. Changing its label does not revoke access.
5. Create a separate test member through Cloud account. Log a set and send feedback, then sign back into the admin dashboard to see both. Use Refresh to load new records.

## What the three modes do

- Cloud account saves profile settings, workout plans, goals and completed sets in Firestore. Sign in on another device or use Refresh data on Home to load the latest records. Avoid changing the same profile on two devices simultaneously. This is a manual refresh model. It does not queue offline cloud writes.
- Admin dashboard shows member emails, most recent login, sets, reps, duration and activity by exercise. Active means at least one saved set in the past seven days. Export CSV downloads set records without member emails. Print / Save PDF uses the browser print dialog. Publish one current announcement and resolve or reopen feedback. Changes appear for members on refresh or next login.
- Suspend blocks further access to app data through Firestore rules. It does not erase records, remove previously displayed information or disable Firebase Authentication itself. Use Authentication > Users in the console if you need to disable the identity. Restore access in the dashboard. Admins cannot suspend other admins from the dashboard.
- Custom exercises appear under Library for manual logging. Built-in exercises and automatic counting thresholds stay fixed to protect existing plans. Removing an exercise preserves its logs.
- Local account uses the browser's existing username-based storage. Previous local accounts and history remain separate. They are not uploaded. Use the same browser profile and site address to access old local data. Use npm start for a local preview.
- Password reset applies to Firebase accounts only. Cloud users sign in again after reloading. The app processes camera frames locally. It sends completed set information, including review notes, to Firestore. Project administrators can access cloud workout records, feedback and emails. Keep private or sensitive details out of feedback.

## Files and development

public/index.html, app.js, workouts.js and style.css contain the trainer. public/pose.js contains the bundled pose model and runtime. public/admin.css styles the new controls. Edit src/cloud.js for authentication and admin behaviour. Run npm ci once, then npm run build to regenerate dist/ after changes. firestore.rules enforces access for client requests.

This is a small-project build. The admin refresh reads all cloud members, exercises, feedback and sets. Monitor reads in Firebase before increasing usage. Review email verification, abuse controls and data retention before a wider public rollout. Do not store service account credentials in the website.

## Local tests only

With Firebase CLI and Java 21 available, run npm run emulate in the project folder. Use a clean demo-trainer emulator instance on 127.0.0.1 ports 5000, 8080 and 9099. Localhost port 5000 is reserved for demo mode. Do not enter real credentials there. With Python and pip installed, use another terminal:

```
python -m pip install playwright requests
python -m playwright install chromium
python tests/flows.py
```

The test fixtures only target local emulators and require a fresh database. They create disposable accounts and assign a local test role. These credentials do not work on the deployed website.

## Documentation

- https://firebase.google.com/docs/hosting/quickstart
- https://firebase.google.com/docs/auth/web/password-auth
- https://firebase.google.com/docs/firestore/security/rules-conditions
