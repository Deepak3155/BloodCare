# Database Architecture

This document describes the database architecture and models for the Blood Donation and Blood Bank Management System.

## Overview

The database uses MongoDB and is structured around a highly normalized pattern with clear boundaries and traceability. The core principle is that a physical **Blood Unit** can be traced back to its collection **Donation** and its **Donor**, and forward to its **Component**, **Reservation**, **Issue**, and ultimately the receiving **Patient**.

## Important Collections

### Users & Identity
- **User**: Core authentication and basic profile data. Contains `email`, `passwordHash`, `role` (SUPER_ADMIN, BLOOD_BANK_ADMIN, STAFF, HOSPITAL, DONOR).
- **Donor**: Detailed medical profile for a donor. References `User`. Contains blood group verification, location, contact preferences, and deferral status.
- **Hospital**: Medical facility requesting blood. References `User`.
- **Staff**: System staff members belonging to a Blood Bank. References `User`.
- **Patient**: End recipient of blood. Contains sensitive medical data. Not exposed publicly.

### Blood Bank Management
- **BloodBank**: The parent organization.
- **BloodBankBranch**: Specific branch/location of a blood bank.
- **StorageLocation**: Physical storage areas (refrigerators, freezers) inside a branch.

### Donation Lifecycle
- **DonationCamp**: External camps/drives for collecting blood.
- **Appointment**: Donor appointments for donations.
- **Donation**: A single collection event. Tracks volume, duration, and collection status.
- **Deferral**: Temporary or permanent rejection records for a donor.

### Blood & Inventory Management
- **BloodUnit**: The most critical entity. Represents a physical collected unit of whole blood or apheresis. Tracks `unitCode`, `expiryDate`, and current location/owner.
- **LabResult**: Laboratory screening results (TTI screening, blood typing verification) for a specific unit/donation.
- **BloodComponent**: Products derived from a `BloodUnit` (e.g., Plasma, Platelets, PRBC). Tracks independent expiry and storage.
- **InventoryTransaction**: Append-only log of every movement, state change, and status update for units and components.

### Request & Fulfillment
- **BloodRequest**: A request from a hospital for specific blood groups and components.
- **EmergencyRequest**: Extended critical request bypassing standard matching.
- **BloodReservation**: Soft-allocation of physical units to a request to prevent double-booking.
- **BloodIssue**: Final dispatch/transfusion record of units to a patient.
- **BloodTransfer**: Inter-bank unit transfers.

### Financial & Engagement
- **MonetaryDonation**: Financial contributions.
- **PaymentTransaction**: Logs from payment gateways.
- **Achievement** & **DonorAchievement**: Gamification elements for regular donors.
- **Certificate**: Verified donation certificates.

### System
- **Notification**: Alerts across channels (SMS, Email, In-app).
- **AuditLog**: Append-only log of critical system actions for security and compliance.

## Entity Relationship Diagram

\`\`\`text
User
 │
 ├── Donor
 │    └── Donation
 │         ├── Deferral
 │         └── BloodUnit ──────────┐
 │               ├── LabResult     │
 │               └── BloodComponent (PRBC, Plasma, etc.)
 │                                 │
 ├── Staff                         │  (Inventory Transactions track these)
 │                                 │
 ├── BloodBank ────── Branch       │
 │                                 │
 └── Hospital                      │
      ├── Patient                  │
      └── BloodRequest             │
           ├── EmergencyRequest    │
           ├── BloodReservation ───┘  <-- (Reserves specific units/components)
           └── BloodIssue
\`\`\`

## Indexes and Constraints
- **Unique Indexes**: Implemented on all `*Code` fields (e.g. `unitCode`, `donorCode`), registration numbers, and compound keys where applicable to prevent duplicates.
- **Search Indexes**: Created on `bloodGroup`, `rhFactor`, `expiryDate`, `status`, and `branchId` to optimize inventory queries.

## Security & Privacy
- Sensitive patient information is isolated in the `Patient` model.
- Passwords are never returned in default queries (`select: false`).
- Audit logs capture all state transitions.
- All non-trivial records use `deletedAt` for soft-deletion to maintain full traceability.
