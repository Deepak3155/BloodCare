# Blood Donation and Blood Bank Management System

A professional, production-quality Blood Donation and Blood Bank Management System built with the MERN stack.

## 1. Project Overview
This platform facilitates comprehensive blood bank operations, bridging the gap between donors, blood banks, and hospitals. It supports robust traceability workflows, automated inventory management, appointment scheduling, and integrated payment processing.

## 2. Architecture
This is a monorepo containing two primary decoupled systems:
- `client`: React single-page application built with Vite, Tailwind CSS, Zustand, and React Router.
- `server`: Node.js REST API built with Express, MongoDB/Mongoose, and Socket.io for real-time notifications.

## 3. Prerequisites
- **Node.js**: v18.x or newer
- **MongoDB**: 
  - **Development**: MongoDB Standalone or Replica Set
  - **Production**: MongoDB Replica Set or MongoDB Atlas (Strictly required for multi-document transaction support)

## 4. Development Setup

### 4.1 Environment Configuration
1. Copy `server/.env.example` to `server/.env` and update the local values.
2. Copy `client/.env.example` to `client/.env` and update the local values.

### 4.2 Installation & Startup
```bash
# Clone the repository
git clone <repo-url>
cd blood-donation-management-system

# Install all dependencies across client and server
npm run install:all

# Start both development servers concurrently
npm run dev
```

### 4.3 Database Seeding
To populate your local development database with sample roles, donors, and hospitals:
```bash
cd server
npm run seed
```
*Note: The seed script will aggressively purge existing sample data. It refuses to run if `NODE_ENV=production`.*

## 5. Production Build & Deployment

### 5.1 Deployment Guide
Please see [docs/DEPLOYMENT.md](./docs/DEPLOYMENT.md) for a comprehensive pre-deployment checklist, infrastructure requirements, and smoke-testing procedures.

### 5.2 Environment Configuration (Production)
Use the provided templates to configure your production environments safely:
- Backend: Refer to `server/.env.production.example` for required variables (e.g., `MONGODB_URI`, `CLIENT_URL`, `PAYMENT_WEBHOOK_SECRET`).
- Frontend: Refer to `client/.env.production.example` for build-time variables (e.g., `VITE_API_URL`, `VITE_RAZORPAY_KEY_ID`).

### 5.3 Frontend Build
The frontend requires its environment variables to be present during the build step:
```bash
cd client
npm ci
npm run build
```
Deploy the resulting `dist/` directory to a static host.

### 5.4 Backend Startup
```bash
cd server
npm ci --omit=dev
npm start
```
The backend includes a dynamic health endpoint (`GET /api/v1/health`) that verifies active database connectivity, returning `503 Service Unavailable` if MongoDB is unreachable. It also securely implements graceful shutdown for `SIGINT` and `SIGTERM`.

## 6. Payment Integration (Razorpay)
The application integrates with Razorpay for monetary donations.
- **Frontend**: The checkout SDK securely mounts using the public `VITE_RAZORPAY_KEY_ID`.
- **Backend**: Transactions are generated securely, and fulfillment relies exclusively on cryptographic webhook verification via `PAYMENT_WEBHOOK_SECRET`. 

## 7. Security Considerations
- **Transactions**: Production database mutability is wrapped in ACID transactions.
- **RBAC**: Multi-tenant role-based access control heavily restricts data leakage.
- **Rate Limiting**: Global requests are bounded to 1000/15min, with strict authentication rate-limits applied at 10/15min.

## 8. Testing
The repository features exhaustive test coverage encompassing unit, integration, and full browser E2E workflows.

```bash
# Backend Integration Tests
cd server
npm test

# Frontend Unit Tests
cd client
npm test

# E2E Browser Workflows
npx playwright test
```
