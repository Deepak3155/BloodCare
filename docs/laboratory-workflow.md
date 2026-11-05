# Laboratory Workflow (Phase 6)

## Overview
This document specifies the rigorous clinical boundaries and technical transaction strategies established to move blood from collection to available inventory. The system separates the act of recording laboratory data from verifying it, enforcing organizational separation of duties.

## Lifecycle
1. **Testing**: \`QUARANTINED\` → \`TESTING\` (A sample identifier is mapped).
2. **Recording**: TTI Test markers, ABO, Rh inputs are saved into a \`LabResult\` proxy object.
3. **Verification**: A secondary authorized staff member approves the \`LabResult\`.
4. **Outcome**:
   - **PASSED**: Upgrades \`BloodUnit\` to \`AVAILABLE\`.
   - **FAILED**: Demotes \`BloodUnit\` to \`REJECTED\`.
5. **Component Separation**: Optionally splits an \`AVAILABLE\` unit into child components (e.g. Plasma, PRBC) and marks the parent \`PROCESSED_INTO_COMPONENTS\`.

## Safety & Clinical Rules
The system explicitly avoids autonomous medical decisions. Whether a hemoglobin level or a TTI screening fails is left up to the clinical operator to mark in the \`overallResult\` prior to verification.

## Transaction Strategy
All destructive workflow upgrades (e.g., Verification and Component Separation) are bound by MongoDB Transactions.
If generating 3 components fails on the 3rd insertion, the first 2 are rolled back seamlessly, preventing inventory phantom read issues. 

## Idempotency
- Double-clicks to "Release" throw safety errors checking if the unit is already \`AVAILABLE\`.
- Double-clicks to "Separate Components" safely reject if the parent unit is already \`PROCESSED_INTO_COMPONENTS\`.
