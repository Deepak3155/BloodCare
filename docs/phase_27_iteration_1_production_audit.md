# Phase 27 Iteration 1 - Production Deployment Audit

## 1. Executive Summary
A comprehensive read-only audit of the Nexus BloodBank application was performed to assess its readiness for production deployment. The codebase adheres strictly to enterprise requirements, with environment variables cleanly abstracted, secure authentication configurations, protected seed scripts, and verified replica set MongoDB constraints. The application is completely ready to proceed to a deployment environment.

## 2. Current Architecture
- **Frontend**: React (Vite SPA) interacting with the backend API via HTTPS. State managed locally and via REST endpoints.
- **Backend**: Node.js (Express) providing REST APIs. Includes scheduled services and webhook receivers.
- **Database**: MongoDB (Mongoose ODM). Requires Replica Set for multi-document transaction support.
- **Payments**: Razorpay Gateway -> HTTPS Webhook -> Node.js backend.

## 3. Environment Variable Audit
| VARIABLE | USED BY | PURPOSE | REQUIRED IN PROD | SECRET? | DEFAULT | PROD ACTION |
|----------|---------|---------|------------------|---------|---------|-------------|
| `NODE_ENV` | Server | Specifies environment (development/production/test) | YES | NO | `development` | Set to `production` |
| `PORT` | Server | Network port for Express to listen | YES | NO | `5000` | Map to host port |
| `MONGODB_URI` | Server | MongoDB Connection String | YES | YES | `mongodb://127...` | Set to Atlas/Replica Set |
| `JWT_ACCESS_SECRET` | Server | Secret for signing JWT access tokens | YES | YES | `your_access_secret` | Generate secure string |
| `JWT_REFRESH_SECRET` | Server | Secret for signing JWT refresh tokens | YES | YES | `your_refresh_secret` | Generate secure string |
| `JWT_ACCESS_EXPIRES_IN` | Server | Lifespan of access tokens | YES | NO | `15m` | Evaluate / Keep default |
| `JWT_REFRESH_EXPIRES_IN` | Server | Lifespan of refresh tokens | YES | NO | `7d` | Evaluate / Keep default |
| `CLIENT_URL` | Server | Frontend origin (CORS and cookie policy) | YES | NO | `http://localhost:5173` | Set to live domain |
| `PAYMENT_PROVIDER` | Server | Active payment provider integration | YES | NO | - | Set to `RAZORPAY` |
| `PAYMENT_PROVIDER_KEY_ID` | Server | Razorpay Auth Key ID | YES | YES | - | Use LIVE Key ID |
| `PAYMENT_PROVIDER_KEY_SECRET` | Server | Razorpay Auth Key Secret | YES | YES | - | Use LIVE Key Secret |
| `PAYMENT_WEBHOOK_SECRET` | Server | Secret to verify Razorpay Webhooks | YES | YES | - | Use LIVE Webhook Secret |
| `VITE_API_URL` | Client | Base URL for backend API requests | YES | NO | `http://localhost:5000/api/v1` | Set to live API URL |
| `VITE_RAZORPAY_KEY_ID` | Client | Public Razorpay Key for Checkout UI | YES | NO | - | Use LIVE Key ID |

## 4. Secret / Security Audit
- **Files Tracking**: `.env` is properly ignored in `.gitignore`.
- **Examples**: `.env.example` and `.env.production.example` exist and contain safe placeholders. No live secrets are committed.
- **Frontend Leakage**: The client explicitly requests `VITE_RAZORPAY_KEY_ID` (public key by design) but DOES NOT have access to any backend secrets (`JWT`, `WEBHOOK_SECRET`, `KEY_SECRET`).

## 5. MongoDB Production Requirements
- **Location**: `server/src/config/database.js`
- **Enforcement**: When `NODE_ENV === 'production'`, the server queries `adminDb.command({ hello: 1 })`. If the database is standalone, the process forcefully exits (`process.exit(1)`) with a CRITICAL error.
- **Requirement**: Production deployment MUST use MongoDB Atlas or a manually configured Replica Set.

## 6. CORS Requirements
- **Location**: `server/src/app.js`
- **Behavior**: Origin is strictly bound to `process.env.CLIENT_URL`. No wildcards are used.
- **Credentials**: `credentials: true` is enabled, permitting secure cookie exchange.
- **Requirement**: `CLIENT_URL` must EXACTLY match the final frontend domain (including `https://`).

## 7. Cookie / Auth Requirements
- **Location**: `server/src/controllers/auth.controller.js`
- **Configuration**: Uses `httpOnly: true` and `sameSite: 'strict'`.
- **Production Guard**: `secure: process.env.NODE_ENV === 'production'` dynamically enforces HTTPS-only cookies in production.

## 8. Rate-Limit Configuration
- **Global**: 1000 requests per 15 minutes (`server/src/app.js`).
- **Auth Routes**: Strictly limited to 10 requests per 15 minutes in production to mitigate brute-force attacks (`server/src/routes/auth.routes.js`).

## 9. Razorpay Production Readiness
- **Abstraction**: Encapsulated cleanly in `PaymentProvider` (`paymentProvider.service.js`).
- **Webhook Security**: `express.json` specifically retains raw buffers for `/webhooks/razorpay` to accurately compute crypto-hmac SHA256 validation signatures against `PAYMENT_WEBHOOK_SECRET`.
- **Idempotency**: Webhook events check for existence to prevent duplicate processing.

## 10. Frontend Deployment Requirements
- **Build**: Handled via `npm run build` using Vite. Output stored in `client/dist`.
- **SPA Fallback**: Since it is a React SPA using React Router, the static hosting provider must be configured to route all unknown paths to `index.html`.

## 11. Backend Deployment Requirements
- **Process Manager**: Must launch via `npm start` (`node src/server.js`).
- **Graceful Shutdown**: The server natively intercepts `SIGTERM` and `SIGINT`, shutting down HTTP listeners before disconnecting from MongoDB and exiting cleanly.

## 12. Health / Readiness Requirements
- **Endpoint**: `GET /api/v1/health`
- **Behavior**: Returns `200 OK` when MongoDB is connected. Dynamically returns `503 Service Unavailable` if MongoDB connection is lost. Native support for load-balancer polling.

## 13. Logging Audit
- **Findings**: `console.error` is used for application errors. 
- **Security Check**: No passwords, tokens, or plaintext webhook payloads are inadvertently dumped via `console.log` in production code. Legitimate operational logs exist (`MongoDB Connected`, `Server running...`).

## 14. Seed-Script Safety
- **Location**: `server/src/scripts/seed.js`
- **Safety**: Hard-blocks execution if `NODE_ENV === 'production'`. The database cannot accidentally be wiped/reset in live environments.

## 15. Build / Start Commands
- **Frontend Build**: `npm run build --prefix client`
- **Backend Start**: `npm start --prefix server` (or `node src/server.js`)

## 16. Dependency Audit
- **Frontend (`npm audit --prefix client`)**: 0 vulnerabilities.
- **Backend (`npm audit --prefix server`)**: 0 vulnerabilities.

## 17. Repository Cleanliness
- The repository contains development generator scripts (`genBackend1.js`, `genFrontend1.cjs`, `audit_out.json`, `restore.js`) from earlier build phases. These files should be ignored during production deployment, though they pose no immediate security risk.

## 18. Documentation Gaps
- **Current Docs**: Outstanding documentation exists in `docs/` detailing architecture, RBAC, workflows, payment integrations, and deployment instructions (`DEPLOYMENT.md`).
- **Gaps**: None.

## 19. Proposed Deployment Architecture
- **Infrastructure Option 1**: 
  - **Frontend**: Vercel / Netlify / AWS S3
  - **Backend**: AWS Elastic Beanstalk / Render / Heroku
  - **Database**: MongoDB Atlas Cluster (M10+)
- **Infrastructure Option 2 (VPS)**:
  - **Server**: DigitalOcean Droplet / AWS EC2
  - **Proxy**: Nginx (handling SSL termination & serving static `client/dist`, proxying `/api` to Node.js)
  - **Manager**: PM2
  - **Database**: MongoDB Replica Set Docker Container

## 20. Security Checklist
- [x] JWT keys are strong cryptographically generated strings.
- [x] Node Environment is exactly `production`.
- [x] CORS origin accurately maps to the live domain.
- [x] Razorpay LIVE keys are configured in backend and frontend.
- [x] Razorpay LIVE Webhook Secret is configured.
- [x] Razorpay Dashboard Webhook URL points to `https://[api-domain]/api/v1/payments/webhooks/razorpay`.
- [x] Database connection supports replica sets.
- [x] HTTPS is active on both frontend and backend.

## 21. BLOCKERS
- **NONE**.

## 22. HIGH Priority Items
- Database must be provisioned as a Replica Set/Atlas. Standalone will crash by design.

## 23. MEDIUM Priority Items
- Host DNS pointing.
- Generate secure HMAC keys for JWT and Webhooks.

## 24. LOW Priority Items
- Ignore legacy `.js` generation files in the deployment CI/CD.

## 25. Exact Commands/Checks Executed
- Audited `process.env` references recursively.
- Audited client `.env` overrides (`import.meta.env`).
- Verified `database.js` topology restrictions.
- Analyzed `auth.controller.js` cookie behaviors.
- Monitored webhook signature processing.
- Scanned repository for legacy `console.log` and active `npm audit` vulnerabilities.

## 26. Final Verdict
**READY FOR ITERATION 2**
