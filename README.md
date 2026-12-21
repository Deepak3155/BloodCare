# BloodCare – Blood Donation & Blood Bank Management System

**BloodCare** is a full-stack MERN web application designed as a comprehensive Indian blood donation and blood bank management platform for academic demonstration and evaluation. It connects voluntary blood donors, blood banks, laboratory staff, hospitals, and administrators with role-based access control, inventory traceability, GPS-assisted discovery, and an interactive Pan-India facility network map.

> **Important Notice:** BloodCare is an **academic college project demonstration**. All seeded names, hospitals, blood banks, and records are fictional demonstration data. BloodCare is **not** officially certified, clinically approved for live patient care, or connected to Indian government blood bank databases (such as e-RaktKosh).

---

## 1. Key Features

- **Role-Based Portals (RBAC & Tenant Isolation)**
  - **Public Portal:** Home page, GPS-enabled **Find Donors** search (privacy-preserving; never exposes precise donor coordinates or addresses), and interactive **India Network Map** (Leaflet + OpenStreetMap tiles; zero paid API keys required).
  - **Donor Portal:** Registration, profile with one-click GPS detection & manual fallback, appointment booking, donation history, eligibility tracking, achievements, certificates, monetary donations (Razorpay test/live integration), blood requests, and notification center.
  - **Staff Portal:** Operational dashboard, appointment check-in, clinical screening, phlebotomy & collection, laboratory testing & component separation, inventory management, and hospital blood request fulfillment.
  - **Hospital Portal:** Hospital dashboard, patient registry, blood requests (`Requested → Approved → Reserved → Issued → Delivered`), and STAT emergency requests.
  - **Super Admin / Blood Bank Admin Portal:** Executive dashboard, donor directory, hospital verification, blood bank & branch management (with branch-specific GPS coordinates), staff management, blood requests oversight, reports & analytics, and system settings.
- **India Localization**
  - Fictional Indian names, institutions, addresses, 6-digit PIN codes, valid Indian coordinates, INR (`₹`) formatting (`en-IN`), `+91` phone formatting, `DD/MM/YYYY` dates, and `Asia/Kolkata` (IST) context.
- **Centralized GPS & Geolocation**
  - Reusable browser Geolocation API service with explicit user permission, manual fallback, reverse geocoding through the backend (Nominatim-compliant 1 req/sec global throttle, caching, rate limiting), and Haversine distance calculations in kilometres.
- **Security & Clinical Privacy Safeguards**
  - JWT access tokens + `HttpOnly` refresh token cookies (`Secure` & `SameSite=Strict` in production).
  - Strict role-based authorization and facility/tenant isolation.
  - Constant-time HMAC verification (`crypto.timingSafeEqual`) for payment signatures and Razorpay webhooks.
  - Precise donor GPS coordinates and residential addresses are never exposed in public donor search results or on the public network map.
  - Rate limiting (`express-rate-limit`), HTTP security headers (`helmet`), strict CORS origin enforcement, and Zod input validation.
  - Production seed script hard-blocked when `NODE_ENV=production`.

---

## 2. Technology Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend (`client/`)** | React 19, Vite 8, Tailwind CSS 4, React Router 7, Zustand 5, Axios, React Hook Form, Zod, Leaflet 1.9.4, Recharts, Lucide React |
| **Backend (`server/`)** | Node.js, Express 4, MongoDB & Mongoose 7, Socket.io 4, JWT, bcrypt, Zod, Helmet, CORS, Express Rate Limit, Morgan, Razorpay SDK |
| **Testing & Quality** | Jest, Supertest, `mongodb-memory-server` (backend), Vitest & React Testing Library (frontend), Playwright (E2E), Oxlint |
| **Maps & Geolocation** | Leaflet 1.9.4 + OpenStreetMap raster tiles (no API key required) + Nominatim reverse geocoding |

---

## 3. Repository Structure

```text
blood-donation-management-system/
├── client/                  # React + Vite frontend SPA
│   ├── src/
│   │   ├── components/      # Reusable UI, layout, notification, GPS & map components
│   │   ├── features/        # API service modules by domain
│   │   ├── layouts/         # Public, Auth, Donor, Staff, Hospital, Admin layouts
│   │   ├── pages/           # Role-based pages and unit tests
│   │   ├── routes/          # React Router & RBAC route guards
│   │   ├── services/        # Axios instance & centralized locationService
│   │   └── store/           # Zustand authentication store
│   └── .env.example
├── server/                  # Node.js + Express REST API
│   ├── src/
│   │   ├── config/          # MongoDB connection & startup configuration
│   │   ├── constants/       # Roles, permissions, statuses & enums
│   │   ├── controllers/     # HTTP route controllers
│   │   ├── middleware/      # Auth, RBAC, and global error handler
│   │   ├── models/          # Mongoose schemas & indexes
│   │   ├── routes/          # Versioned API routes (/api/v1/*)
│   │   ├── scripts/         # Seed script & index sync utility
│   │   ├── services/        # Business logic & transaction workflows
│   │   ├── utils/           # JWT, responses, clinical compatibility, geolocation
│   │   └── validators/      # Zod request validation schemas
│   ├── tests/               # Jest unit, workflow, security & audit tests
│   └── .env.example
├── docs/                    # Architecture, workflow & deployment documentation
├── e2e/                     # Playwright end-to-end tests
├── package.json             # Root workspace scripts
└── README.md
```

---

## 4. Prerequisites

- **Node.js**: v20.19.0 or newer (v22.12.0+ recommended; Vite 8.4.4 requires `^20.19.0` or `>=22.12.0`)
- **npm**: v9.x or newer
- **MongoDB**:
  - **Development:** Local MongoDB standalone or Replica Set (`127.0.0.1:27017`)
  - **Production:** MongoDB Replica Set or MongoDB Atlas (required for multi-document ACID transactions)

---

## 5. Local Development Setup

### 5.1 Clone & Install Dependencies

```bash
git clone https://github.com/Deepak3155/BloodCare.git
cd BloodCare
npm run install:all
```

### 5.2 Configure Environment Variables

Copy the example templates and replace placeholder values with your local settings. **Never commit `.env` files.**

```bash
# Backend
cp server/.env.example server/.env

# Frontend
cp client/.env.example client/.env
```

*(On Windows PowerShell, use `Copy-Item server\.env.example server\.env` and `Copy-Item client\.env.example client\.env`.)*

Key backend variables (`server/.env`):
- `NODE_ENV=development`
- `PORT=5000`
- `MONGODB_URI=mongodb://127.0.0.1:27017/blood-bank-dev`
- `JWT_ACCESS_SECRET` / `JWT_REFRESH_SECRET` (use strong random strings)
- `CLIENT_URL=http://localhost:5173`
- Optional: `PAYMENT_PROVIDER`, `PAYMENT_PROVIDER_KEY_ID`, `PAYMENT_PROVIDER_KEY_SECRET`, `PAYMENT_WEBHOOK_SECRET`
- Optional: `GEOCODING_PROVIDER_URL`, `GEOCODING_API_KEY`, `GEOCODING_CONTACT_EMAIL`, `GEOCODING_USER_AGENT`

Key frontend variables (`client/.env`):
- `VITE_API_URL=http://localhost:5000/api/v1`
- Optional: `VITE_RAZORPAY_KEY_ID` (public key only — never place secret keys in `VITE_*` variables)

### 5.3 Seed Demonstration Data (Development Only)

To populate your local database with fictional Indian demonstration users, blood banks, branches, hospitals, donors, and clinical records:

```bash
cd server
npm run seed
```

> **Note:** The seed script is idempotent and **preserves existing users, passwords, roles, profiles, and linked records** - it does not clear or delete existing data. It refuses to run if `NODE_ENV=production`. No default passwords are hardcoded; if a password environment variable is not set, creating that new designated account is skipped with a warning.
>
> Seed password environment variables (set locally in `server/.env` as needed):
> - **Private `SUPER_ADMIN` credential** (kept strictly separate from demo credentials): `SEED_ADMIN_PASSWORD` (required to create `admin@example.com` if absent; never shared with demo accounts).
> - **Demo account credentials** (`bloodbank@example.com`, `staff@example.com`, `hospital@example.com`, `donor@example.com`): `SEED_BLOOD_BANK_ADMIN_PASSWORD`, `SEED_STAFF_PASSWORD`, `SEED_HOSPITAL_PASSWORD`, `SEED_DONOR_PASSWORD`, with `SEED_DEMO_PASSWORD` as an optional shared fallback for those four demo accounts only.

### 5.4 Run Development Servers

From the repository root:

```bash
npm run dev
```

Or run them separately:

```bash
npm run dev:server   # Backend API at http://localhost:5000
npm run dev:client   # Frontend SPA at http://localhost:5173
```

Health check endpoint: `GET http://localhost:5000/api/v1/health`

---

## 6. Production Build & Startup

### Frontend Build

```bash
cd client
npm ci
npm run build
```

Serve the generated `client/dist/` directory via any static host (Vercel, Netlify, Nginx, etc.). Ensure `VITE_API_URL` is configured at build time.

### Backend Startup

```bash
cd server
npm ci --omit=dev
npm start
```

Refer to [docs/DEPLOYMENT.md](./docs/DEPLOYMENT.md), [docs/production-configuration.md](./docs/production-configuration.md), and [docs/production-mongodb.md](./docs/production-mongodb.md) for deployment checklists and MongoDB Replica Set requirements.

---

## 7. Testing & Linting

```bash
# Backend Jest unit & integration tests
npm run test:server

# Frontend Vitest unit & component tests
npm run test:client

# Frontend linter (Oxlint)
npm run lint:client

# Backend linter (ESLint)
npm run lint:server

# Playwright E2E tests
npm run test:e2e
```

---

## 8. Payment Integration (Razorpay)

Monetary donations support Razorpay integration:
- **Development default:** `PAYMENT_PROVIDER=TEST` (no live keys needed).
- **Production:** Set `PAYMENT_PROVIDER=RAZORPAY` along with `PAYMENT_PROVIDER_KEY_ID`, `PAYMENT_PROVIDER_KEY_SECRET`, and `PAYMENT_WEBHOOK_SECRET` on the backend, and the public `VITE_RAZORPAY_KEY_ID` on the frontend.
- Webhook signatures are cryptographically verified using HMAC-SHA256 with constant-time comparison (`crypto.timingSafeEqual`).

---

## 9. Academic Disclaimer

This software was created exclusively as a college/university software engineering project demonstration. It uses synthetic Indian sample data and open-access mapping/geocoding services (OpenStreetMap & Nominatim). It must **not** be deployed for real-world clinical decision-making, medical diagnostics, blood transfusion safety compliance, or government regulatory reporting without formal medical validation, legal review, and security certification.
