# Production Configuration Guide

This document outlines the required configuration for deploying the BloodCare system to a production environment.

## 1. Environment Variables

### Backend (`server/.env`)
| Variable | Description | Required | Secret | Example / Format |
|----------|-------------|----------|--------|-------------------|
| `NODE_ENV` | Environment identifier | Yes | No | `production` |
| `PORT` | The port the Node.js process binds to | Yes | No | `5000` |
| `MONGODB_URI` | Database connection string | Yes | Yes | `mongodb+srv://<user>:<pwd>@<cluster>.mongodb.net/<db>?retryWrites=true&w=majority` |
| `JWT_ACCESS_SECRET` | Secret key for signing access tokens | Yes | Yes | *Use a cryptographically random 64+ char string* |
| `JWT_REFRESH_SECRET` | Secret key for signing refresh tokens | Yes | Yes | *Use a cryptographically random 64+ char string* |
| `CLIENT_URL` | The exact URL of your deployed frontend | Yes | No | `https://your-frontend-domain.com` |
| `PAYMENT_PROVIDER` | Active payment provider | Yes | No | `RAZORPAY` |
| `PAYMENT_PROVIDER_KEY_ID`| Live Razorpay Account Key ID | Yes | Yes | `rzp_live_xxxxxxxxxxx` |
| `PAYMENT_PROVIDER_KEY_SECRET`| Live Razorpay Account Secret | Yes | Yes | `xxxxxxxxxxxxxxxxxxxxx` |
| `PAYMENT_WEBHOOK_SECRET` | Live Razorpay Webhook Secret | Yes | Yes | *Your chosen webhook secret* |

### Frontend (`client/.env`)
| Variable | Description | Required | Secret | Example / Format |
|----------|-------------|----------|--------|-------------------|
| `VITE_API_URL` | The exact URL of your deployed backend API | Yes | No | `https://api.your-domain.com/api/v1` |
| `VITE_RAZORPAY_KEY_ID` | Public Live Razorpay Key for Checkout UI | Yes | No | `rzp_live_xxxxxxxxxxx` |

## 2. Secret Handling
- **Never** commit `.env` files to source control.
- Ensure your CI/CD pipeline injects secrets at build/runtime.
- The frontend only receives variables prefixed with `VITE_`. Do NOT prefix backend secrets with `VITE_` as they will be injected into the public JavaScript bundle.

## 3. MongoDB Requirements
- The application natively implements **MongoDB Transactions** for atomic data operations (e.g., inventory deduction + blood request state changes + audit logging).
- **CRITICAL**: Transactions require a **MongoDB Replica Set** or a **MongoDB Atlas** cluster.
- The application will **fail to start** in production if it detects a standalone deployment.

## 4. CORS Configuration
- In production, CORS strictly respects the `CLIENT_URL` environment variable.
- Wildcards (`*`) are explicitly disabled because `credentials: true` (cookies) is enabled.

## 5. Cookie Configuration
- In production (`NODE_ENV=production`), refresh tokens are stored in `HttpOnly` cookies dynamically flagged as `Secure` (requiring HTTPS).
- `SameSite` is set to `Strict` to prevent CSRF attacks.
- Note: Because cookies require HTTPS in production, you must set up SSL termination via a load balancer or reverse proxy.

## 6. Trust Proxy
- The Express backend dynamically configures `app.set('trust proxy', 1)` when `NODE_ENV=production`.
- This ensures that rate-limiting and secure cookies function correctly when deployed behind load balancers (AWS ALB, Heroku router, Nginx).

## 7. Frontend API Configuration
- Vite utilizes `/api` proxy mapping for local development. 
- In production, the `api.js` Axios instance intercepts `import.meta.env.VITE_API_URL` and uses it as the hardcoded absolute base URL. You must provide this environment variable during the `npm run build` step.

## 8. Razorpay Configuration
- Razorpay handles payment gateways.
- Ensure your webhook is configured on the Razorpay Dashboard to point to `https://api.your-domain.com/api/v1/payments/webhooks/razorpay`.
- Ensure the webhook is listening for the `payment.captured` event.

## 9. Health Endpoint
- A readiness probe is available at `GET /api/v1/health`.
- Returns `200 OK` when the application is healthy and Mongoose is connected.
- Returns `503 Service Unavailable` if the database connection drops.

## 10. Startup Requirements
- The application utilizes a "fast-fail" startup mechanism.
- If `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, or `MONGODB_URI` are missing from the environment, the Node process will immediately terminate with exit code `1`.

## 11. Graceful Shutdown
- The backend natively intercepts `SIGTERM` and `SIGINT` signals.
- It stops accepting new HTTP connections, waits for ongoing requests to finish, gracefully closes the MongoDB connection, and then exits cleanly. This is compatible with zero-downtime rolling deployments in Docker/Kubernetes.

## 12. Production Seed Restriction
- The database seeder (`server/src/scripts/seed.js`) is strictly hard-blocked in production. 
- If executed when `NODE_ENV=production`, it will refuse to run to prevent demonstration records or seeded accounts from being created in a production database. In development, it is idempotent and preserves existing users, passwords, roles, profiles, and linked records (skipping any new designated account whose password environment variable is not set).

## 13. Local vs Production Differences
- **Development**: Relies on standalone MongoDB, unsecure cookies (HTTP allowed), relaxed CORS, proxy-based API routing, and dummy payment credentials.
- **Production**: Enforces Replica Set, Secure cookies (HTTPS required), strict CORS bounds, explicit API bases, and fast-fail secret validation.
