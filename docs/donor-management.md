# Donor Management

## Donor Lifecycle
1. **Registration**: User registers as a DONOR role. A `User` and `Donor` record are created.
2. **Profile Completion**: Donor updates contact and address information via `/api/v1/donors/me`.
3. **Verification**: Authorized staff verifies the donor's blood group and ID via `/api/v1/donors/:id/verify`.
4. **Availability**: Donor toggles `availabilityStatus` and `emergencyAvailability`.
5. **Eligibility**: `donorEligibility.service.js` calculates real-time eligibility based on permanent/temporary deferrals and wait times.
6. **Donation**: Subsequent phases add donations to the donor's history.
7. **Deferral**: Admin may permanently or temporarily defer a donor, disabling their emergency availability and marking them ineligible.

## Privacy Model
This system implements strict DTO (Data Transfer Object) models:
- **Public DTO**: Used for `GET /search`. Only returns `displayName` (e.g. "Alice S."), `bloodGroup`, `city`, `state`, and `availabilityStatus`. Strips exact address, phone, email, and private notes.
- **Private DTO**: Used for `GET /me`. Returns the donor's full information to themselves.
- **Admin DTO**: Used for `GET /`. Returns necessary operational information to authorized staff.

## Endpoints
- `GET /api/v1/donors/search`: Public search endpoint.
- `GET /api/v1/donors/me`: Get own profile.
- `PATCH /api/v1/donors/me`: Update allowed profile fields.
- `GET /api/v1/donors/:id`: Staff gets donor details.
- `PATCH /api/v1/donors/:id/verify`: Verify donor.
- `POST /api/v1/donors/:id/deferrals`: Add deferral.
