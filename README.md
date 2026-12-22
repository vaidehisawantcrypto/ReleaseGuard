# ReleaseGuard — Deployment Risk Detection & Release Health Monitoring System

ReleaseGuard is a full-stack **MERN** (MongoDB, Express.js, React.js + Vite, Node.js) application for monitoring software deployments, comparing before/after performance metrics, and calculating deterministic release risk assessments.

> **Advisory-only safety policy:** ReleaseGuard identifies regressions and recommends actions (`Monitor`, `Investigate`, or `Investigate immediately and consider rollback if regression is confirmed.`). It **never** executes an automatic rollback.

---

## Features

- **Authentication & Ownership Isolation:** JWT authentication with `bcrypt` (`bcryptjs`) password hashing, lowercased email normalization, and login/registration rate limiting. Every service, deployment, metric, and assessment query is scoped to the authenticated user (`createdBy`).
- **Live Monitoring Dashboard:** Real-time statistics aggregated from MongoDB (services, deployments, high/medium/low/insufficient counts, average risk score, outdated assessments), Recharts risk distribution donut chart, chronological risk score trend area chart, active risk alerts, recent deployments table, and service health grid.
- **Service Management:** Create, search, filter, edit, and safely delete services. Environment (`Development`, `Staging`, `Production`) is automatically locked once deployments exist for a service. Services with deployments cannot be deleted.
- **Deployment Registration:** Register releases linked to a service. The server copies `environment` and `serviceName` from the parent service so they cannot disagree. Deleting an unassessed deployment removes its metrics; deployments with assessment history cannot be deleted.
- **Before / After Performance Metrics:** Record baseline (`before`) and post-release (`after`) metrics (`errorRate`, `averageLatency`, `cpuUtilization`, `successRate`, optional `requestCount`) with strict validation (finite, non-negative, `averageLatency > 0`).
- **Independent Pure Risk Engine:** Located in `server/utils/riskEngine.js` with thresholds centralized in `server/config/riskRules.js`. Zero Express/Mongoose coupling — tested standalone.
- **Immutable Assessment History:** Every assessment stores metric snapshots, deltas, triggered rules, and the exact thresholds used. Reassessment appends a new record without modifying history. If metrics change after the latest assessment, the UI flags that assessment as **Outdated**.
- **Detailed Comparison & Charts:** Side-by-side metric comparison table, delta calculations, triggered rules breakdown, score ring gauge, and Recharts grouped bar charts (percentage metrics and latency separated for clear scale).
- **Responsive Enterprise UI:** Dark navy/charcoal interface built with React 19, Vite, Tailwind CSS v4, Lucide icons, Axios, and Recharts.

---

## Tech Stack

| Layer | Technologies |
|---|---|
| Frontend | React.js, Vite, Tailwind CSS v4, React Router DOM, Axios, Recharts, Lucide React |
| Backend | Node.js, Express 5, Mongoose 9, JWT (`jsonwebtoken`), `bcryptjs`, `express-validator`, Helmet, `express-rate-limit`, CORS |
| Database | MongoDB / MongoDB Atlas |
| Testing | Node.js built-in test runner (`node --test`) + `assert/strict` |

---

## Project Structure

```text
releaseguard-deployment-risk-monitor/
├── client/
│   ├── src/
│   │   ├── components/       # Layout, Badges, Modal, Feedback, AssessmentDetailView
│   │   ├── context/          # AuthContext (JWT session management)
│   │   ├── pages/            # Dashboard, Services, Deployments, DeploymentDetail, Assessments, Rules, AuthPages
│   │   ├── services/         # Axios instance with Bearer token & 401 handling
│   │   ├── utils/            # Formatters and semantic badge styles
│   │   ├── App.jsx
│   │   ├── index.css
│   │   └── main.jsx
│   ├── .env.example
│   ├── index.html
│   ├── package.json
│   └── vite.config.js        # Proxies /api to http://localhost:5000 in dev
├── server/
│   ├── config/
│   │   ├── db.js             # MongoDB connection with credential-safe error hints
│   │   └── riskRules.js      # Centralized thresholds, weights, categories & recommendations
│   ├── controllers/          # auth, service, deployment, metric, assessment, dashboard
│   ├── middleware/           # auth (JWT), validate, errorHandler
│   ├── models/               # User, Service, Deployment, Metric, Assessment
│   ├── routes/               # Express routers with validation & rate limiting
│   ├── scripts/
│   │   └── seed.js           # Idempotent demo data seeder
│   ├── services/             # dashboardService, assessmentService
│   ├── tests/
│   │   ├── riskEngine.test.js
│   │   └── api.test.js
│   ├── utils/
│   │   └── riskEngine.js     # Pure deterministic risk calculation engine
│   ├── .env.example
│   ├── app.js                # Express app setup (importable for tests)
│   ├── package.json
│   └── server.js             # Server entry point
├── docs/
│   ├── ARCHITECTURE.md
│   └── CODE0_LOG.md
├── .gitignore
└── README.md
```

---

## Architecture Overview

```mermaid
flowchart LR
  UI["React + Vite Client\n(Tailwind + Recharts)"] -->|Axios + Bearer JWT| API["Express 5 API"]
  API --> MW["Helmet, CORS, Rate Limit,\nAuth & Validation Middleware"]
  MW --> CTRL["Controllers"]
  CTRL --> SVC["Services\n(dashboardService, assessmentService)"]
  CTRL --> ENG["Pure Risk Engine\n(utils/riskEngine.js)"]
  CTRL --> DB[("MongoDB / Atlas\nvia Mongoose 9")]
  SVC --> DB
```

---

## Database Design

```mermaid
erDiagram
  USER ||--o{ SERVICE : owns
  SERVICE ||--o{ DEPLOYMENT : has
  DEPLOYMENT ||--o{ METRIC : "before and after"
  DEPLOYMENT ||--o{ ASSESSMENT : history
```

| Collection | Key Indexes & Constraints | Purpose |
|---|---|---|
| `users` | Unique `email` (lowercased) | Authenticated engineer accounts (`password` bcrypt-hashed, excluded by default) |
| `services` | Unique `{ createdBy, name, environment }` | Registered microservices; environment locked once deployments exist |
| `deployments` | Unique `{ serviceId, environment, version }`, index `{ createdBy, deployedAt }` | Releases linked to a service; `environment` copied by server |
| `metrics` | Unique `{ deploymentId, period }` (`before` / `after`) | Validated baseline and post-release metrics (`averageLatency > 0`) |
| `assessments` | Index `{ deploymentId, assessedAt }`, index `{ createdBy, assessedAt }` | Immutable assessment history with metric snapshots, deltas, triggered rules, and thresholds |

---

## Risk Engine Rules

Rules are defined once in `server/config/riskRules.js` and evaluated in `server/utils/riskEngine.js`:

| Rule | Condition | Points |
|---|---|---:|
| Error Rate Spike | `after.errorRate - before.errorRate > 5` percentage points | +40 |
| Latency Regression | `((after.averageLatency - before.averageLatency) / before.averageLatency) * 100 > 100`% | +30 |
| CPU Utilization Spike | `after.cpuUtilization - before.cpuUtilization > 30` percentage points | +20 |
| Low Success Rate | `after.successRate < 95`% | +20 |

- **Maximum Score:** `100` (sum capped with `Math.min(rawScore, 100)`)
- **Floating-Point Handling:** Differences and percentages are rounded to 4 decimal places before threshold comparison.
- **Categories & Recommendations:**
  - `0–29` → **Low** (Health: `Healthy`) → `Monitor`
  - `30–59` → **Medium** (Health: `Investigate`) → `Investigate`
  - `60–100` → **High** (Health: `High Risk`) → `Investigate immediately and consider rollback if regression is confirmed.`
- **Missing or Invalid Data:** Returns `status: "Insufficient Data"`, `riskLevel: "Insufficient Data"`, `riskScore: null` (never defaults to Low/Healthy).

**Known limitations:**
- A success rate below 95% on its own scores `20` (`Low`).
- The success rate rule evaluates only post-release success rate, even if baseline was already below 95%.
- Latency that *exactly* doubles (+100%) does not trigger because the rule requires *greater than* 100%.

---

## API Endpoints

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `GET` | `/api/health` | Public | Server & MongoDB connection status |
| `POST` | `/api/auth/register` | Public | Register a new user (rate limited) |
| `POST` | `/api/auth/login` | Public | Log in and receive a JWT (rate limited) |
| `GET` | `/api/auth/me` | JWT | Get authenticated user profile |
| `GET` | `/api/dashboard` | JWT | Real MongoDB dashboard stats, distribution, trend & alerts |
| `GET` | `/api/risk-rules` | JWT | Risk engine thresholds, weights & recommendations |
| `GET` | `/api/services` | JWT | List user services with latest health & deployment counts |
| `POST` | `/api/services` | JWT | Create a service |
| `GET` | `/api/services/:id` | JWT | Get single service |
| `PUT` | `/api/services/:id` | JWT | Update service (environment locked after first deployment) |
| `DELETE` | `/api/services/:id` | JWT | Delete service (blocked if deployments exist) |
| `GET` | `/api/deployments` | JWT | List deployments (supports `serviceId`, `environment`, `riskLevel`, `search`) |
| `POST` | `/api/deployments` | JWT | Register deployment (inherits `environment` from service) |
| `GET` | `/api/deployments/:id` | JWT | Deployment detail with metrics, assessments & outdated flag |
| `PUT` | `/api/deployments/:id` | JWT | Update deployment metadata |
| `DELETE` | `/api/deployments/:id` | JWT | Delete unassessed deployment and its metrics (blocked if assessed) |
| `GET` | `/api/deployments/:deploymentId/metrics` | JWT | Get `before` and `after` metrics |
| `PUT` | `/api/deployments/:deploymentId/metrics` | JWT | Upsert `before` and/or `after` metrics |
| `PUT` | `/api/deployments/:deploymentId/metrics/:period` | JWT | Upsert a single metric period (`before` or `after`) |
| `POST` | `/api/assessments` | JWT | Run risk engine & append immutable assessment record |
| `GET` | `/api/assessments` | JWT | List all assessments (supports `riskLevel`, `status`, `search`) |
| `GET` | `/api/assessments/:deploymentId` | JWT | Full assessment history for a deployment (newest first) |
| `GET` | `/api/assessments/detail/:id` | JWT | Single assessment snapshot detail |

---

## Installation & Setup

### Prerequisites
- Node.js 20+ (verified on Node `v22.19.0`)
- npm 10+ (verified on npm `10.9.3`)
- MongoDB Atlas cluster **or** local MongoDB instance

### 1. Install Dependencies

```bash
cd releaseguard-deployment-risk-monitor/server
npm install

cd ../client
npm install
```

### 2. Configure Environment Variables

Copy `server/.env.example` to `server/.env` (do not commit `.env`):

```env
PORT=5000
MONGO_URI=mongodb+srv://<username>:<password>@<cluster-url>/releaseguard?retryWrites=true&w=majority
JWT_SECRET=replace-with-a-long-random-secret-key
JWT_EXPIRES_IN=7d
CLIENT_URL=http://localhost:5173
NODE_ENV=development
```

> **Common MongoDB Atlas URI fix:** Remove the `<` and `>` angle brackets around your password, do **not** include a port number on `mongodb+srv://` URIs, URL-encode special characters in the password (such as `@`, `:`, `/`, `#`), include a database name (`/releaseguard`) before `?`, and allowlist your IP in Atlas **Network Access**.
>
> **Local MongoDB option:** `MONGO_URI=mongodb://127.0.0.1:27017/releaseguard`

### 3. Optional: Seed Demo Data

The seed script is idempotent and creates a demo workspace covering Low, Medium, High, and Insufficient Data assessments:

```bash
cd server
npm run seed
```

Default demo account created by `server/scripts/seed.js` (overridable via `DEMO_EMAIL` / `DEMO_PASSWORD`):
- Email: `demo@releaseguard.dev`
- Password: `ReleaseGuard!2026`

### 4. Run Locally

Open two terminals:

**Terminal 1 — Backend API (`http://localhost:5000`)**
```bash
cd releaseguard-deployment-risk-monitor/server
npm run dev
```

**Terminal 2 — Frontend Client (`http://localhost:5173`)**
```bash
cd releaseguard-deployment-risk-monitor/client
npm run dev
```

The Vite dev server automatically proxies `/api` requests to `http://localhost:5000`.

### 5. Build Frontend for Production

```bash
cd releaseguard-deployment-risk-monitor/client
npm run build
```

---

## Testing & Actual Test Results

Run the automated test suites (unit + API/MongoDB integration tests):

```bash
cd server
npm test
```

> Integration tests default to `mongodb://127.0.0.1:27017/releaseguard_test` (override with `TEST_MONGO_URI`). The test database is dropped before and after the run.

### Verified Run Results (22 Dec 2026, Node `v22.19.0`, local MongoDB)

- **Backend tests (`npm test`):** **21 passed, 0 failed** (duration `~2.05s`)
  - **Risk Engine Unit Tests (`tests/riskEngine.test.js`):** 13/13 passed
    - Healthy deployment (`score: 0`, `Low`, `Monitor`)
    - Error rate spike > 5 pp (`+40`, `Medium`, `Investigate`)
    - Latency increase > 100% (`+30`, `Medium`)
    - Exact boundary values (`5 pp`, `100%`, `30 pp`, `95%`) do not trigger
    - Floating-point boundary precision (`5.6 - 0.6 === 5`)
    - CPU spike > 30 pp alone (`+20`, `Low`)
    - Success rate < 95% alone (`+20`, `Low`)
    - Combined regression (`70`, `High`, rollback advisory recommendation)
    - Maximum score capping (`40 + 30 + 20 + 20 = 110 -> 100`)
    - Missing `before` or `after` object (`Insufficient Data`, `riskScore: null`)
    - Missing/NaN required field (`Insufficient Data`, `riskScore: null`)
    - Zero baseline latency guard (no division by zero)
    - Input immutability
  - **API & MongoDB Integration Tests (`tests/api.test.js`):** 8/8 passed
    - `GET /api/health` connected state
    - Unauthenticated access rejected (`401`)
    - Registration, lowercased email normalization, duplicate rejection (`409`), login, invalid password (`401`)
    - Service creation, ownership isolation between users, deployment `environment` inheritance, environment lock (`409`), blocked delete with deployments (`409`)
    - Invalid metric rejection (`averageLatency: 0`, negative `errorRate`) and valid upsert
    - Low, Medium, High, and Missing-Data assessments; `outdated` detection after metric edits; immutable history ordering and snapshot integrity
    - Blocked delete on assessed deployment (`409`); allowed delete on unassessed deployment (removing its metrics)
    - Real MongoDB-aggregated dashboard stats scoped per user
- **Frontend Production Build (`npm run build` in `client/`):** **Succeeded in `694ms`** (`vite v8.4.5`, 2913 modules transformed)
  - Note: Vite emits a non-blocking informational chunk-size notice (`dist/assets/index-*.js` > 500 kB due to Recharts bundle).
- **Seed Idempotency (`npm run seed` run twice):** Verified no duplicate user/service/deployment/metric/assessment records created.
- **Live Express API Smoke Test (against local MongoDB with seeded demo data):**
  - `GET /api/health` → `status: "ok"`, `database: "connected"`
  - `POST /api/auth/login` → JWT returned
  - `GET /api/dashboard` → `totalServices: 5`, `totalDeployments: 6`, `totalAssessments: 6`, `highRiskDeployments: 1`, `mediumRiskDeployments: 2`, `lowRiskDeployments: 2`, `insufficientDataDeployments: 1`, `averageRiskScore: 36`
  - `GET /api/services` → 5 services
  - `GET /api/deployments` → 6 deployments
  - `GET /api/assessments` → 6 assessments
  - `GET /api/risk-rules` → version `1.0.0`

---

## Documentation Notes

- Existing design notes are preserved in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).
- Activity logs are preserved in [docs/CODE0_LOG.md](docs/CODE0_LOG.md).
- No deployment URLs or screenshots are claimed in this README until actually captured/deployed.
