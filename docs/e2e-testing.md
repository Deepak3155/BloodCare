# E2E Testing Guide

The E2E testing framework uses **Playwright** with a dedicated test server and in-memory database to ensure isolated, reproducible test runs without affecting development or production data.

## Infrastructure

- **Runner**: Playwright (`playwright.config.js`)
- **Server**: `server/src/e2e-server.js` (runs on port 5001)
- **Database**: `mongodb-memory-server` (in-memory MongoDB)
- **Seeding**: Deterministic E2E seed data via `server/src/utils/e2eSeeder.js`

## Key E2E Features

1. **Authentication Mocking via Proxy**: The Vite frontend proxies `/api` to the backend on `localhost:5001` during tests. This ensures `SameSite=lax` cookies are attached correctly by the browser without triggering CORS/CSRF blocking.
2. **Deterministic DB State**: Every test run starts with a clean `mongodb-memory-server` instance populated with standard E2E users (Admin, Donor, Staff, Hospital, Lab).
3. **External Provider Mocking**: External services like Razorpay are mocked at the `require()` level in the Node.js backend using a custom module hook in `e2e-server.js`. The Razorpay frontend script `checkout.js` is intercepted via Playwright `page.route` to mock the checkout modal.

## How to Run

Run the entire E2E suite:
```bash
npm run test:e2e
```

Run a specific test file:
```bash
npm run test:e2e e2e/auth.spec.js
```

## Writing Tests

1. Create a `.spec.js` file inside the `/e2e` directory.
2. Rely on the E2E seeder data rather than creating users via API dynamically. The credentials (e.g. `e2e_donor@example.com` / `Password123!`) are guaranteed to exist.
3. Test negative flows (e.g. accessing a Staff route with a Donor token) by asserting the browser lands on the `/unauthorized` or `/login` pages.

## Razorpay Mocks

The Razorpay E2E flow validates the backend REST APIs natively (testing `crypto` HMAC signatures). Playwright overrides the frontend SDK via `page.route` and executes the `options.handler` callback mimicking a successful or failed user interaction.
