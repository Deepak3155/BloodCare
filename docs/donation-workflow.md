# Donation Workflow (Phase 5)

## Overview
This document covers the end-to-end lifecycle for a Donor completing an appointment, being screened by medical staff, having blood collected, and generating a newly quarantined \`BloodUnit\`.

## State Transitions
1. **Appointment**: \`BOOKED\` → \`CONFIRMED\` → \`CHECKED_IN\` → \`COMPLETED\`
2. **DonorScreening**: \`PENDING\` → \`ELIGIBLE\` (generates draft Donation) or \`DEFERRED\` (generates Deferral).
3. **Donation**: \`SCHEDULED\` → \`COLLECTED\` (generates BloodUnit and InventoryTransaction).
4. **BloodUnit**: Always starts as \`QUARANTINED\` pending Phase 6 Laboratory verification.

## Concurrency & Idempotency Controls
The most critical operation in this phase is \`completeCollection\`. 
To avoid duplicating blood units if a client clicks "Complete" twice during a network delay:
1. **Idempotency Check**: The service explicitly checks if \`donation.collectionStatus === 'COLLECTED'\`.
2. **MongoDB Transactions**: 
   - Updating the \`Donation\`
   - Creating the \`BloodUnit\`
   - Creating the \`InventoryTransaction\`
   - Incrementing the \`Donor.totalDonations\`
   All of these happen inside a MongoDB Session. If any of these fail, the entire transaction rolls back ensuring there are no orphaned blood units.

## Privacy Model
- **Public**: Medical screening responses and deferral codes are strictly hidden from donors and general public APIs.
- **Staff Access**: Only staff can view screening queues, create deferrals, and generate blood units.
