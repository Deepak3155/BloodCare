# BloodCare Frontend (`client/`)

React single-page application for **BloodCare**, built with Vite, Tailwind CSS, React Router, Zustand, Leaflet, and Recharts.

## Scripts

```bash
npm install      # Install dependencies
npm run dev      # Start Vite dev server (default: http://localhost:5173)
npm run build    # Build production bundle to dist/
npm run preview  # Preview production build locally
npm run lint     # Run Oxlint static checks
npm test         # Run Vitest unit and component tests
```

## Environment Variables

Copy `.env.example` to `.env`:

```env
VITE_API_URL=http://localhost:5000/api/v1
# VITE_RAZORPAY_KEY_ID=your_public_razorpay_key_id
```

> Never put backend secrets (JWT secrets, database URIs, or payment secret keys) in `VITE_*` variables — Vite bundles them into public client JavaScript.

See the root [README.md](../README.md) for complete setup and architecture documentation.
