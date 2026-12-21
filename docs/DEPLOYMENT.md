# Blood Donation Management System - Deployment Guide

This guide outlines the practical steps required to deploy the Blood Donation Management System to a production environment.

## 1. PRE-DEPLOYMENT CHECKLIST

### 1.1 Infrastructure Requirements
- **Frontend**: A static file host (e.g., AWS S3 + CloudFront, Vercel, Netlify, or Nginx).
- **Backend**: A Node.js runtime environment (e.g., AWS ECS, Docker, Heroku, Render).
- **Database**: A MongoDB Replica Set or MongoDB Atlas. **WARNING: Standalone MongoDB instances are strictly unsupported** because the application utilizes MongoDB Transactions for critical workflows (e.g., payments, inventory processing).
- **Payments**: A registered Razorpay production account.

### 1.2 Configuration Files
1. Create a production environment file for the backend based on `server/.env.production.example`.
2. Create a production environment file for the frontend based on `client/.env.production.example`.

## 2. DEPLOYMENT STEPS

### 2.1 Database
1. Provision a MongoDB Replica Set (or use MongoDB Atlas).
2. Obtain the connection URI.
3. Apply network security/firewalls to restrict access strictly to your backend servers.

### 2.2 Backend (Node.js API)
1. Install dependencies: `cd server && npm ci --omit=dev`
2. Set the environment variables in your host environment (see `server/.env.production.example` for required keys).
3. Start the server using the standard start script: `npm start` (this executes `node src/server.js`).
   - *Note: The application implements graceful shutdown and responds to `SIGTERM` and `SIGINT` signals.*
4. Configure a reverse proxy (e.g., Nginx) or load balancer to forward traffic to the Node.js process on port 5000.

### 2.3 Frontend (React SPA)
1. Set the required build-time environment variables (`VITE_API_URL` and `VITE_RAZORPAY_KEY_ID`).
2. Run the production build: `cd client && npm ci && npm run build`
3. Upload the generated `dist/` folder to your static hosting provider.
4. **Important**: Configure your static host to rewrite all 404 requests to `index.html` to support React Router's client-side routing.

## 3. POST-DEPLOYMENT VERIFICATION

### 3.1 Health Check
Verify the API is running and connected to the database by hitting the health endpoint:
```
GET /api/v1/health
```
- Expect `200 OK` if the server is healthy and connected to MongoDB.
- Expect `503 Service Unavailable` if the backend is running but has lost database connectivity.

### 3.2 Smoke Tests
1. **Authentication**: Register a test user and ensure JWT cookies are correctly set and respected by the frontend.
2. **Payment Workflow**: Navigate to the monetary donation page. Initiate a donation and ensure the Razorpay checkout modal successfully loads.
3. **Webhooks**: Perform a test transaction via Razorpay. Ensure Razorpay successfully reaches your `POST /api/v1/payments/webhooks/razorpay` endpoint and receives a `200 OK` response.

## 4. SECURITY & MAINTENANCE
- **Seed Script Protection**: The development database seed script (`server/src/scripts/seed.js`) is hard-blocked in production (`NODE_ENV=production`) to prevent demonstration records or seeded accounts from being created in a production database. In development, it is idempotent and preserves existing users, passwords, roles, profiles, and linked records (skipping any new designated account whose password environment variable is not set).
- **Rate Limiting**: Global API routes are restricted to 1000 requests / 15 minutes. Authentication routes are strictly limited to 10 requests / 15 minutes to mitigate brute-force attacks.
- **CORS**: Ensure your backend `CLIENT_URL` exactly matches your frontend's deployed origin.
