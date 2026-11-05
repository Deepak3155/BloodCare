# System Stability Audit - Phases 1 to 7

## Overview
This document outlines the final system stability audit resolving architectural debt, testing infrastructure gaps, and API reliability issues identified across the foundational phases. 

## MongoDB Transaction Test Infrastructure
The prior issues (`ClientMetadataMissingField` with `MongoMemoryReplSet`) preventing transaction testing in Jest are resolved by explicitly configuring `mongodb-memory-server` to utilize the `7.0.14` MongoDB binary. 
- Mongoose `7.6.3` uses MongoDB Node Driver `v5`. 
- Node driver `v5` enforces handshake metadata constraints that `mongodb-memory-server` previously failed against when using MongoDB server binaries `< 7.1` in replica set mode.
- We standardized the test helper in `mongoTestServer.js` to initialize the `7.0.14` binary, allowing native ReplicaSet testing without mocking mongoose abstractions.

## Transaction Verification
- **Phase 5 (Donation Collection)**: Confirmed atomicity. Intentional midway failures now mathematically prove that the Donation, Blood Unit, Inventory Transaction, and Donor increment either all commit or all rollback without partial state corruption.
- **Phase 6 (Laboratory Verification)**: Handled complex Verification logic enforcing explicit Separation of Duties between the tester and verifier. Rollback successfully resets status to `PENDING` and `TESTING`.
- **Phase 7 (Inventory Reservation)**: Solved simultaneous physical unit claims using Mongo's `findOneAndUpdate` query locking `status: AVAILABLE`. Promise.all concurrency tests prove exactly one caller wins while the other aborts cleanly.

## Inventory Invariants
- Parent Blood Units correctly transition to `PROCESSED_INTO_COMPONENTS`, dropping from availability aggregates to prevent double-counting.
- `QUARANTINED` and `TESTING` statuses are completely filtered from the `/inventory/availability` route.
- Component physical IDs and Blood Unit physical IDs are both exclusively indexed for `ACTIVE` reservations.

## Component Expiry Architecture
The arbitrary 35-day logic has been gutted from the laboratory separation service. 
The system leverages `ComponentConfiguration.shelfLifeDays` explicitly tied to the `componentType`. If none exists, it degrades safely.

## Authorization and Ownership Scope
- **Endpoints**: Extensive `restrictTo` definitions lock Hospital, Lab, and Inventory resources from standard donors or unauthorized staff.
- **Mock Middleware**: All `mockHospitalMw` wrappers were deleted from production routing. `req.user.hospitalId` strictly governs read/write scope inside the controller via the verified JWT.
- **Request State Machine**: Restricted transitions are enforced natively (e.g. `unitsRequested` versus `reservedUnits`).

## Scheduler Architecture (Reservation Expiry)
MongoDB TTL indexes were intentionally rejected as they hard-delete historical documents.
`reservationExpiry.job.js` was introduced to query expired ACTIVE reservations and perform idempotent, transaction-safe updates that revert physical units to `AVAILABLE`. This job is designed to be invoked securely by external schedulers (e.g., cron or BullMQ).
