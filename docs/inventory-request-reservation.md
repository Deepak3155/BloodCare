# Inventory & Reservation Architecture

## Atomic Reservation Engine
Blood Reservations guarantee that exactly one Hospital can claim a physical unit. 
To prevent race conditions, reservations do not simply check if the unit is available and then reserve it. Instead, they leverage MongoDB's atomic `findOneAndUpdate`:

\`\`\`javascript
const component = await BloodComponent.findOneAndUpdate(
  { _id: componentId, status: 'AVAILABLE', expiryDate: { $gt: new Date() } },
  { status: 'RESERVED' },
  { new: true, session }
);
\`\`\`

If Hospital A and Hospital B attempt to reserve simultaneously, the MongoDB lock evaluates `Hospital A` first. It modifies the status to `RESERVED`. When `Hospital B` is evaluated milliseconds later, the query `{ status: 'AVAILABLE' }` no longer matches, failing safely without creating a duplicate claim.

## Unique Constraints
`BloodReservation` enforces uniqueness across `{ componentId: 1 }` uniquely filtered by `{ status: 'ACTIVE' }`.

## Expiry Overhaul
Replaced Phase 6's hardcoded 35-day logic with `ComponentConfiguration`, evaluating true shelf life explicitly. 
Units matching `{ status: 'QUARANTINED' }` are explicitly dropped from all aggregate availability results to prevent Hospital assumptions.
