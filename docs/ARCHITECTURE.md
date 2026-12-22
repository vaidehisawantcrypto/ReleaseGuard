# ReleaseGuard: Architecture and Plan (Phase 1 draft)

## 1. How the parts connect

```mermaid
flowchart LR
  UI[React + Vite client] -->|Axios, JWT| R[Express routes]
  R --> M[Auth and validation middleware]
  M --> C[Controllers]
  C --> S[Services: risk engine, dashboard]
  C --> DB[(MongoDB via Mongoose)]
  S --> DB
```

- Controllers read the request, call a service or model, and send the response.
- The risk engine is a pure function (metrics in, result out). It can be tested without Express or MongoDB.

## 2. Folder structure

```
releaseguard-deployment-risk-monitor/
  client/src/{components,pages,services,context,hooks,utils}
  server/{config,controllers,models,routes,middleware,services,utils,scripts,tests}
  docs/ARCHITECTURE.md, docs/CODE0_LOG.md
  README.md  .gitignore
```

`server/config/riskRules.js` holds all thresholds. `server/scripts/seed.js` loads the demo data.

## 3. Data model

```mermaid
erDiagram
  USER ||--o{ SERVICE : owns
  SERVICE ||--o{ DEPLOYMENT : has
  DEPLOYMENT ||--o{ METRIC : "before and after"
  DEPLOYMENT ||--o{ ASSESSMENT : history
```

| Collection | Key constraint |
|---|---|
| users | unique `email` |
| services | unique `{createdBy, name, environment}` |
| deployments | unique `{serviceId, environment, version}` |
| metrics | unique `{deploymentId, period}` |
| assessments | index `{deploymentId, assessedAt}` |

Services, deployments and assessments carry `createdBy`. Every query filters on it. Metrics are reached only after the parent deployment's owner is checked.

## 4. Decisions

| Topic | Decision | Reason |
|---|---|---|
| Environment | The server copies it from the service onto the deployment | The two cannot disagree |
| Reassessment | Each run adds a new assessment; none is edited | Full history |
| Snapshots | Assessments store a copy of the metrics used | Deliberate duplication: old results stay explainable |
| Changed metrics | The latest assessment is shown as "Outdated" | No silent mismatch |
| Missing metrics | Status "Insufficient Data", score and category `null` | Never reads as healthy |
| Deletion | Blocked for a service with deployments, or a deployment with assessments | Protects history |
| Health | Taken from the latest assessment: Low = Healthy, Medium = Investigate, High = High Risk, otherwise Not assessed | Separate from deployment status |
| Token | JWT with expiry, kept in localStorage | Simple; the trade-off is exposure to XSS |
| Boundaries | Round differences to 4 decimals before comparing | Floating-point error |
| Zero baseline | Input rejects latency of 0; the engine also guards it | No division by zero |

## 5. Risk rules (as specified)

| Rule | Points |
|---|---:|
| Error rate rises by more than 5 percentage points | 40 |
| Latency rises by more than 100% | 30 |
| CPU rises by more than 30 percentage points | 20 |
| Success rate after release is below 95% | 20 |

Score is capped at 100. Low 0-29, Medium 30-59, High 60-100.

Known limitations:
- A success rate below 95% on its own scores 20, which is Low.
- That rule fires even if the baseline was already below 95%.
- Latency that exactly doubles does not trigger, because the rule says "more than".

## 6. API additions

`GET /api/assessments/:deploymentId` returns that deployment's full history, newest first. Logout is done in the client by discarding the token.

## 7. Plan

| Phase | Done when |
|---|---|
| 2 Backend | API and risk engine tests pass |
| 3 Frontend | All pages work |
| 4 Integration | The full workflow persists in MongoDB |
| 5 Testing | Core bugs fixed |
| 6 Code0 log | 3-5 real activities recorded |
| 7 Submission | README, screenshots, clean-clone check, public repo |

The optional AI analyst comes only after Phase 5.
## 8. Changes after Code0 review
- Emails are lowercased; metric period is limited to before/after.
- Input types are checked; metrics must be finite and non-negative (latency above 0).
- A service's environment is locked once it has deployments.
- Assessments store the thresholds used.
- Deleting a deployment with no assessments also deletes its metrics.
- Add Helmet, login rate limiting, restricted CORS, central error handling, .env.example.
- Deferred: roles, refresh tokens, CI/CD keys, Docker, audit logs.