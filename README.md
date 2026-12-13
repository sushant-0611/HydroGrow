# HydroGrow

A smart hydroponic farm management platform that connects a hydroponic grower, an IoT device simulator, and an admin dashboard. It ingests live sensor data, compares readings against crop-specific target bands, raises and resolves alerts per crop, tracks growth stages (including photo-based verification), and runs automation rules (pumps, fans, lights).

## Features

- **Crop knowledge base** — pH, EC, temperature, humidity, photoperiod, PPFD and NPK requirements per crop.
- **My Farm** — add crops, set planting date / plant count / grow area, track per-crop lifecycle progress.
- **Live monitoring** — 9 parameters (pH, EC, temperature, humidity, water level, N, P, K, light) streamed from the simulator device every few seconds.
- **Per-crop alerts** — threshold breaches are evaluated per crop and deduplicated; alerts auto-resolve when readings return to band.
- **Growth tracking** — schedule-based stages for all crops; photo-verified stages for Tomato (`HG012`) and Capsicum (`HG014`).
- **Analytics & sensor history** — per-crop 7-day history stored in MongoDB and rendered as charts and logs.
- **Automation** — rules such as *moisture < 55 → PUMP_ON*, *temperature > 30 → FAN_ON*, *PPFD < 250 → LIGHT_ON*.
- **Marketplace & admin** — produce listings, orders, user/crop/sensor/alert administration.

## Tech stack

| Layer | Stack |
| --- | --- |
| Backend | Node.js, Express, Mongoose, JWT auth |
| Database | MongoDB Atlas |
| Frontend | React 18, Vite, Chart.js, custom CSS design system |
| Device | `simulator-app` — Vite app that emulates the ESP32 hydroponic device and pushes readings to the backend |

## Demo scenario — four crops, four lifecycle stages

The project ships with a deterministic demo seed (`npm run seed:demo`) that puts every page in a coherent, presentation-ready state:

| Crop | Key | Day | Progress | Stage | Growth source |
| --- | --- | --- | --- | --- | --- |
| Lettuce | HG001 | 4 | 8% | Seedling | Schedule |
| Spinach | HG002 | 18 | 36% | Vegetative | Schedule |
| Tomato | HG012 | 90 | 75% | Fruiting | Photo-verified (96%) |
| Capsicum | HG014 | 110 | 91.7% | Mature / Harvest ready | Photo-verified (98%) |

The seed also creates **292 hourly sensor readings** (73 per crop), **6 alerts** across all severities and states, **4 automation rules**, and per-crop alert summaries. See [docs/DEMO-RESULTS.md](docs/DEMO-RESULTS.md) for the full dataset and how it was verified.

## Screenshots

| Dashboard | My Farm |
| --- | --- |
| ![Dashboard](docs/screenshots/10-dashboard.png) | ![My Farm](docs/screenshots/12-my-farm.png) |

| Monitoring | Alerts |
| --- | --- |
| ![Monitoring](docs/screenshots/11-monitoring.png) | ![Alerts](docs/screenshots/13-alerts.png) |

| Analytics | Sensor history |
| --- | --- |
| ![Analytics](docs/screenshots/25-analytics.png) | ![Sensor history](docs/screenshots/24-sensor-history.png) |

| Growth tracking | Automation |
| --- | --- |
| ![Growth tracking](docs/screenshots/23-growth-tracking.png) | ![Automation](docs/screenshots/14-automation.png) |

| Crop selection (shared component) | Device simulator |
| --- | --- |
| ![Selected crops](docs/screenshots/90-selected-crops-dashboard.png) | ![Simulator](docs/screenshots/50-simulator.png) |

All 33 screenshots live in [`docs/screenshots/`](docs/screenshots/).

## Demo video

- [Watch the 89-second narrated walkthrough](docs/demo/HydroGrow-Demo.mp4) — English voiceover: sign in, walk the four crops through their lifecycle stages, then visit Monitoring, Alerts, Analytics, Sensor History, Automation, My Farm and the device simulator.
- [Vertical cut for Reels / Shorts](docs/demo/HydroGrow-Demo-Reels.mp4) — same walkthrough in 1080x1920.

Recorded live against the running backend and simulator with the demo dataset above.

## Project structure

```
HydroGrow/
├── client/            # React dashboard (Vite, port 5173)
├── server/            # Express API (port 5000)
│   ├── controllers/   # auth, crops, sensors, alerts, automation, marketplace, admin
│   ├── services/      # threshold, alert, growth, automation, sensor services
│   ├── models/        # Mongoose schemas
│   ├── seed/          # knowledge base + demo users
│   └── scripts/       # demoSeed.js — four-crop demo dataset
├── simulator-app/     # device emulator (Vite, port 5174)
├── docs/              # screenshots + demo results
├── report/            # final project report (DOCX/PDF + assets)
├── presentation/      # final project presentation (PPTX)
└── DQ/                # IEEE paper and weekly reports (PDF)
```

## Getting started

### 1. Backend

```bash
cd server
npm install
cp .env.example .env        # set MONGODB_URI and JWT_SECRET
npm run seed                # knowledge base + demo users
npm run seed:demo           # four-crop demo dataset
npm run dev                 # http://localhost:5000
```

### 2. Client

```bash
cd client
npm install
npm run dev                 # http://localhost:5173
```

### 3. Device simulator

```bash
cd simulator-app
npm install
npm run dev                 # http://localhost:5174
```

The simulator posts readings to the API and mirrors the crop/day currently selected on the dashboard, so charts, alerts and automation all stay consistent per crop.

## Environment variables

See [`server/.env.example`](server/.env.example). `.env` files are git-ignored.
