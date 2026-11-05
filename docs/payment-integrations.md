# Payment Integrations Architecture

## Overview
This document outlines the architecture for integrating external payment providers (specifically Razorpay) into the Blood Donation Management System.

## PaymentProvider Abstraction
The system uses an abstract `PaymentProvider` base class located at `server/src/services/paymentProvider.service.js`.
This class defines three required methods:
- `createOrder(options)`
- `verifySignature(options)`
- `verifyWebhookSignature(rawBody, signature, secret)`

A `TestPaymentProvider` provides a deterministic fallback for the test suite, allowing end-to-end testing without network calls or environment variables.

## Razorpay Provider
The `RazorpayPaymentProvider` utilizes the official `razorpay` Node SDK.
- **Sandbox Configuration**: Controlled strictly through environment variables.
- **Environment Variable Names** (No values provided):
  - `PAYMENT_PROVIDER=RAZORPAY`
  - `PAYMENT_PROVIDER_KEY_ID`
  - `PAYMENT_PROVIDER_KEY_SECRET`
  - `PAYMENT_WEBHOOK_SECRET`

## Amount Handling Approach
The application's `MonetaryDonation` model acts as the **authoritative source of truth** for all payment amounts.
Razorpay requires amounts to be passed in the smallest currency unit (e.g., paise for INR, cents for USD). The frontend *never* provides the amount directly to the provider initiation endpoint; it simply calls `initiatePayment(donationId)`, and the backend natively queries the database, passing the secured integer value to Razorpay.

## Webhook Architecture
The Webhook endpoint is mapped to `POST /api/v1/payments/webhooks/razorpay`.

### Raw Body Handling
To correctly verify cryptographic signatures against incoming webhooks, the raw JSON string is required before Express parses it. `server/src/app.js` employs a custom `verify` interceptor in `express.json()` to attach `req.rawBody` exclusively for webhook routes.

### WebhookEvent Model
`server/src/models/WebhookEvent.js` is implemented to enforce idempotency.
Fields: `provider`, `eventId`, `eventType`, `status`, `processedAt`.
A unique compound index on `{ provider: 1, eventId: 1 }` guarantees that a duplicate webhook event triggered by network retries is immediately rejected at the database level with a `11000` Duplicate Key error, allowing the controller to return an idempotent `200 OK`.

### Idempotency & Concurrency Strategy
If multiple callbacks race (e.g., the webhook arrives simultaneously with the client-side redirect polling the verify API), Mongoose `session.startTransaction()` explicitly controls read-commits.
Furthermore, if a transaction is already marked `SUCCESS`, the verify endpoint gracefully skips state-mutation and returns the already-successful transaction. Out-of-order events or duplicate webhooks will similarly skip mutating `MonetaryDonation` or firing duplicate `Notification`/`AuditLog` events.

### State Machine Behavior
- Webhooks only listen for `order.paid` or `payment.captured`.
- A transaction cannot be downgraded from `SUCCESS` to `FAILED` by a rogue or delayed pending webhook.
- The state updates strictly transition `PENDING` -> `SUCCESS` or `PENDING` -> `FAILED`.

### Error Handling & Security Rules
- Signatures are mathematically verified using `crypto.createHmac` matching Razorpay specs.
- Mongoose Transactions wrap all updates, preventing scenarios where a Payment is marked SUCCESS but the corresponding Audit Log/Webhook Event marker drops.
- **No secrets, keys, or private signatures** are ever logged to stdout or stored in the `AuditLog`.
- The webhook controller traps exceptions gracefully and returns `500` without leaking stack traces or logic to the provider.

## Test Provider Behavior
If `PAYMENT_PROVIDER=RAZORPAY` is not exported to the runtime environment, the `paymentProvider.service.js` dynamically mounts the `TestPaymentProvider`. This deterministic mock requires no external networking, maintains identical idempotency boundaries, and ensures the 24 foundational CI/CD tests continue unhindered.

## Frontend Sandbox Flow

### Integration Overview
The frontend React application interfaces with the backend to trigger and confirm payments seamlessly using the Razorpay Checkout script. It preserves backend authority over transaction integrity and prevents exposing any confidential keys to the public web browser.

### Flow Execution
1. **Frontend Donation Creation**: The user submits the donation form (`amount` and `purpose`). The frontend dispatches `POST /api/v1/monetary-donations`, which safely records the amount inside the database.
2. **Backend Order Creation**: The frontend immediately requests `POST /api/v1/monetary-donations/:id/pay`. The backend, without trusting any client-supplied amount, establishes a Razorpay Order and returns the `providerOrderId` alongside public initialization parameters.
3. **Razorpay Checkout**: The frontend injects the official Razorpay Checkout script dynamically and initializes it using only the **public configuration** (e.g., `VITE_RAZORPAY_KEY_ID`).
4. **Backend Signature Verification**: Upon receiving the checkout callback containing `razorpay_payment_id`, `razorpay_order_id`, and `razorpay_signature`, the frontend dispatches `POST /api/v1/payments/:transactionId/verify`.
5. **Authoritative Payment Status**: The frontend *does not* mutate the payment state to `SUCCESS` locally based on the callback alone. It awaits the backend API response to determine and display the conclusive authoritative state.

### Security and Development Restrictions
- The frontend only ever receives and mounts the public configuration key.
- The `VITE_*` namespace strictly forbids the inclusion of the `PAYMENT_PROVIDER_KEY_SECRET` or `PAYMENT_WEBHOOK_SECRET`.
- The user's input amount is never directly used to dictate the payment checkout order; it originates unconditionally from the backend.
- The frontend test suite strictly mocks the `window.Razorpay` dependency, eliminating reliance on real network integrations or credentials during automated verification.
- Production credentials are never used in local or CI test environments. Webhook processing and cryptographic validation are completely relegated to server-side execution.
