# Demo dataset & results

The demo seed (`cd server && npm run seed:demo`) prepares one grower account (`hydrogrow`) with four crops at four different lifecycle points, plus matching sensor history, alerts, growth verifications and automation rules. It is idempotent: previous demo readings, alerts, growth records and rules for that user are cleared before reseeding.

## Growth scenario

| Crop | Key | Planting day | Current day | Progress | Stage | Source |
| --- | --- | --- | --- | --- | --- | --- |
| Lettuce | HG001 | 1 | 4 | 8% | Seedling | Schedule |
| Spinach | HG002 | 1 | 18 | 36% | Vegetative | Schedule |
| Tomato | HG012 | 1 | 90 | 75% | Fruiting | Photo-verified, 96% confidence |
| Capsicum | HG014 | 1 | 110 | 91.7% | Mature — harvest ready | Photo-verified, 98% confidence |

Farm setup:

| Crop | Grow unit | Plants | System |
| --- | --- | --- | --- |
| Lettuce | NFT Rack 1 | 24 | NFT |
| Spinach | DWC Bed 2 | 16 | DWC |
| Tomato | Dutch Bucket 3 | 12 | Dutch bucket |
| Capsicum | Dutch Bucket 4 | 10 | Dutch bucket |

All four crops are bound to the simulator device `HYDROGROW-SIM-001` and appear in the shared **Selected Crops** selector used across Dashboard, Monitoring, Alerts, Analytics, Sensor History, Growth Tracking and Automation.

## Sensor history

- **292 readings** — 73 hourly points per crop over the last 72 hours.
- Each reading carries `cropKey`, so every page can show history for the active crop only.
- Values are generated around each crop's own requirement midpoints (pH, EC, temperature, humidity, PPFD) with realistic sinusoidal drift, plus fixed NPK / water-level bands.
- Two intentional events are embedded:
  - Lettuce water level dips to **51–52%** (below the 55–85% band) ~30 h ago.
  - Tomato potassium trends **112 mg/L** over the last 3 hours (below the 120–220 band).

## Alerts

| Crop | Type | Severity | Title | State |
| --- | --- | --- | --- | --- |
| Lettuce | SENSOR | WARNING | Water level out of range | Resolved (auto) |
| Spinach | SENSOR | INFO | pH adjusted to target band | Resolved |
| Tomato | SENSOR | CRITICAL | Temperature critical | Resolved |
| Tomato | CROP | WARNING | Calcium check recommended | **Active** |
| Capsicum | CROP | INFO | Harvest window open | **Active** |
| Capsicum | AUTOMATION | INFO | Night irrigation (PUMP_ON) | Resolved |

Active alerts roll up into each crop's `alertSummary`, which drives the status badge on My Farm and the Dashboard.

## Automation rules

| Rule | Sensor | Condition | Threshold | Action |
| --- | --- | --- | --- | --- |
| Low moisture irrigation | moisture | LESS_THAN | 55 | PUMP_ON |
| High temperature ventilation | temperature | GREATER_THAN | 30 | FAN_ON |
| Low light supplement | ppfd | LESS_THAN | 250 | LIGHT_ON |
| Low EC nutrient dosing | ec | LESS_THAN | 1.2 | ALERT |

## Verification performed

- `npm run seed:demo` completed and printed all four crops with the day / percent / stage / harvest-ready values shown above.
- `GET /api/crops/my` returned 4 farm crops with the same growth fields; photo-verified crops also returned their latest verification (stage, confidence, status).
- Dashboard rendered the four crops in the Selected Crops bar with the correct stage cards, and switching crops changed the monitoring values, stage and alert list.
- Alerts page showed only the active crop's alerts (Tomato: calcium warning; Capsicum: harvest window) after filtering by `cropId`.
- Analytics and Sensor History rendered the per-crop 292-point history; records without a `cropKey` are excluded from crop views.
- Growth Tracking showed schedule stages for Lettuce/Spinach and verification badges (96% / 98%) for Tomato/Capsicum.
- Automation page listed the four rules and the last action on Capsicum (night irrigation, 22 h ago).
- `npm run build` on the client passed with no console errors during the walkthrough.

Screenshots for each of these views are in [`docs/screenshots/`](screenshots/).
