# Physio Monitor AI

AI-powered clinical monitoring and rehabilitation platform, built as a browser application with
React, TypeScript and Vite. The workspace covers live vitals with ECG, camera-based rehabilitation
tracking, patient records with PDF reports, a manual clinical predictor, and analytics over the
full 60,000-record dataset that ships with the project.

## Quick start

Requires **Node.js 20 or newer**.

```bash
npm install
npm run dev      # development server, http://localhost:5173
npm run build    # type-check and build to dist/
npm run preview  # serve the production build
```

Open the printed URL, create an account on the register page, then sign in. Accounts, patients and
records are stored in the browser on the device that created them, so the workspace keeps its state
between visits on that browser.

## What is inside

| Page | What it does |
| --- | --- |
| Landing page | Product overview, feature and workflow sections |
| Register / login / password reset | Account creation and sign-in, stored in this browser |
| Dynamic Live Monitor | Vitals, ECG trace and the nearest-neighbour prediction, fed by a USB serial device or by a record from the dataset |
| AI Vision & Rehabilitation | Pose and face landmarks from the camera, joint angles, rep counting, pain index, saved as a session |
| Patient Records & PDF | Patients, session records, progress charts, CSV export and PDF reports |
| Manual Clinical Predictor | Vitals entered by hand, matched against the dataset with reference ranges |
| Dataset Analytics | Class distribution, alert summary, scatter plots, heart-rate distribution, accuracy distribution and per-class feature means over all 60,000 records |

## The dataset

`public/data/vitals-dataset.csv` holds 60,000 patient records with heart rate, SpO2, systolic and
diastolic pressure, body temperature, fall flag, disease class (Healthy, Heart Disease, Diabetes
Mellitus, Asthma, Hypertension) and the recorded data accuracy. The app parses this file in the
browser at run time:

- **Dataset Analytics** computes every figure on the page from the file.
- **Live Monitor** can step through any record number and treat that row as a live reading.
- **Manual Predictor** and **Live Monitor** classify a reading with a k-nearest-neighbour search over
  all 60,000 records (25 neighbours, distance-weighted, standardised features) and report the class,
  the neighbour agreement and the closest matching records.

Reference ranges shown next to the sliders are derived from the records labelled Healthy in the file.

## Live Monitor inputs

- **Sensor device (USB serial)** uses the Web Serial API. Connect a board that prints readings on a
  serial line and pick the port and baud rate. Lines are read as `key:value` pairs, as JSON, or as
  positional numbers in the order heart rate, SpO2, systolic, diastolic, temperature, fall.
  Web Serial needs Chrome or Edge and a secure context (`https://` or `localhost`).
- **Dataset record** reads a row of `vitals-dataset.csv` and can step through records or play them
  as a stream.

## Languages and themes

English and Arabic, with full right-to-left layout for Arabic, plus dark and light themes. Both are
switched from the header and remembered per browser.

## Project layout

```
src/
  components/   UI, layout and clinical components (3D heart, ECG, charts, dialogs)
  context/      Auth, clinical state, notifications, toasts, i18n
  data/         dataset parser and predictor, clinical types, navigation
  i18n/         English source strings and the Arabic dictionary
  pages/        landing, auth and clinical pages
  utils/        serial parsing, PDF report, formatting
public/data/    vitals-dataset.csv
```

## Notes

- Patient photographs and camera frames are processed in the tab and never uploaded.
- PDF reports are generated in the browser and downloaded directly.
- Web Serial and camera access are browser features, so they depend on the browser and its
  permissions; the dataset and manual paths need neither.
