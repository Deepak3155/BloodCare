# Role-Based Access Control (RBAC) Matrix

## Roles

1. **SUPER_ADMIN**: Full system access, all permissions.
2. **BLOOD_BANK_ADMIN**: Management of assigned blood bank, branches, staff, inventory.
3. **STAFF**: Operational tasks (check-in, collection, lab results, issues) limited to their branch.
4. **HOSPITAL**: Create requests, view own patients, track reservations.
5. **DONOR**: View own history, appointments, certificates, and update own profile.

## Granular Permissions
Defined in `permissions.constants.js`. Endpoints should use `requirePermission('USER_VIEW')` to scale beyond basic roles.

## Boundaries
- **Ownership**: A donor can only fetch their own `/me` and `/appointments`.
- **Multi-Tenancy**: A blood bank admin accessing `/inventory` receives data strictly filtered by `bloodBankId`.
- **Hospitals**: Hospitals can only view patients where `hospitalId` matches their profile.