# AI Virtual Trainer

[![Build, test and publish](https://github.com/sidatabrar01-code/Virtual-Trainer/actions/workflows/publish.yml/badge.svg?branch=main)](https://github.com/sidatabrar01-code/Virtual-Trainer/actions/workflows/publish.yml)

**[Try the live app](https://ai-virtual-trainer-8651f.web.app/) · [Run locally](#run-locally) · [How counting works](#how-counting-works)**

AI Virtual Trainer uses a webcam to count repetitions, flag partial movements and help you review a workout. Pose estimation runs in the browser. You can keep a local training log or sign in to sync workouts across devices.

## Try a set

One problem shaped the design. When the camera could see my whole body, I was too far from the laptop to press Start. The studio lets me start first and step into view before counting begins.

1. Choose a local account and open the workout studio.
2. Select **Squat**, enable the camera and allow browser access.
3. Start the set, then step back and turn sideways so your hip, knee and ankle are visible.
4. Watch the joint visibility indicator and repetition counter. Save the set to review it in your history.

Want to explore without a camera? Use the exercise library to log a set manually.

![Workout studio showing the camera controls, repetition counter, timer, joint angle and coaching panel](docs/studio.png)

## How counting works

MediaPipe estimates body landmarks from camera frames. JavaScript checks which joints are visible, selects a tracking side and measures joint angles. Exercise-specific rules interpret the movement over time.

For a squat, the app measures the angle at the knee using the hip, knee and ankle. The default rules use **158°** for the standing position and **108°** for the bent position. Returning to standing completes the cycle. Holding the bent position for several frames should still produce only one rep.

These thresholds are software settings, not recommended training targets. Camera angle, lighting and occlusion can affect the count. Exercise recognition uses movement rules rather than a separately trained exercise classifier. Real-world counting accuracy has not yet been established.

| Tracking mode | Exercises |
| --- | --- |
| Side view | Bicep curls, squats, push-ups, crunches, lunges, knee raises, tricep extensions |
| Front view | Shoulder press, lateral raises |
| Timed hold | Plank |
| Manual entry | 40 additional exercises |

## Training and progress

- Plan a week of workouts, schedule rest days and record resistance and reps in reserve.
- Review tempo, left/right joint angles and flagged repetitions alongside workout history.
- Export a CSV or use the print view to save a PDF.
- Authorized administrators can review cloud activity and manage member access.

## Run locally

Install Git and Node.js 22 with npm. From a terminal, run the following commands.

```sh
git clone https://github.com/sidatabrar01-code/Virtual-Trainer.git
cd Virtual-Trainer
npm ci
npm start
```

Open [the local preview](http://127.0.0.1:4173/) and create a **Local account**. This preview uses browser storage. It cannot sign in to production Firebase. Press Ctrl+C to stop the server and restart it after source edits.

For isolated cloud testing, see the [Firebase and emulator guide](FIREBASE.md).

## Tests and deployment

```sh
npm run build
npm test
```

The checks cover asset references, JavaScript syntax, PWA icons, login modes and simulated repetition counting. They do not measure webcam accuracy. A useful next test is to compare recorded sets against manual counts and track missed and duplicate reps separately.

The [GitHub Actions workflow](.github/workflows/publish.yml) builds and tests pushes to main. With the deployment secret configured, it publishes the generated dist/ folder to Firebase Hosting. Firestore rules are deployed separately. Fork owners should configure their own Firebase project before deploying.

## Where the code lives

| File | Responsibility |
| --- | --- |
| [app.js](public/app.js) | Camera input, joint angles, exercise detection and coaching |
| [workouts.js](public/workouts.js) | Exercise catalogue, workout tools and progress |
| [cloud.js](src/cloud.js) | Authentication, synchronization and admin features |
| [firestore.rules](firestore.rules) | Database access controls |
| [sw.js](src/sw.js) | Offline caching and updates |
| [build.mjs](scripts/build.mjs) | Production build and versioned assets |

After the first successful online load and cache download, the installed web app supports local workouts offline. Cloud sign-in, synchronization and administration require a connection. Local accounts remain in the browser where they were created.

<details>
<summary>Original project setup notes</summary>

The [original Windows and Firebase setup guide](docs/original-setup.md) covers the initial repository setup. Existing contributors can skip initialization and follow the local instructions above.

</details>

## Author

[Sidat Abrar Idrish](https://www.linkedin.com/in/sidat-abrar-idrish-06026225a/) · [GitHub](https://github.com/sidatabrar01-code)
