# System Configuration and Admin Settings

## Overview

The System Configuration subsystem provides a robust, atomic, and secure way to manage global and localized application parameters. It centralizes parameters such as expiry times, operational buffers, and clinical intervals.

## Roles and Scope

The system utilizes strict RBAC (Role-Based Access Control) to prevent cross-contamination of settings.

*   `SUPER_ADMIN`: Can read and write to **Global Settings** (where `bloodBankId` is `null`).
*   `BLOOD_BANK_ADMIN`: Can read and write to **Local Settings** (where `bloodBankId` matches their own). They cannot write to global settings or another bank's settings.
*   `STAFF`, `HOSPITAL`, `DONOR`: Do not have access to this namespace.

## Optimistic Concurrency Control

To prevent lost updates (where concurrent administrators overwrite each other), the configuration model enforces Mongoose's Optimistic Concurrency Control (`optimisticConcurrency: true`). All updates via the API must increment and validate the internal `__v` counter automatically handled by the repository layer.

## Audit Logs

All configuration mutations (creation, updates) automatically generate an `AuditLog` entry.
- `action`: `SETTING_CREATED` or `SETTING_UPDATED`
- `entityType`: `SystemSetting`
- `oldValues`: Contains the previous `settingValue`.
- `newValues`: Contains the updated `settingValue` and `dataType`.

## Known Setting Keys

The application core respects the following `settingKey`s out-of-the-box:

*   `RESERVATION_EXPIRY_HOURS`: Overrides the default 24-hour expiry time for component reservations.
*   `EMERGENCY_REQUIRED_BY_BUFFER_HOURS`: Overrides the default 2-hour required buffer for emergency dispatch timelines.
*   `WHOLE_BLOOD_INTERVAL_DAYS`: Overrides the standard 56-day whole blood interval between collections.

## Architecture Guidelines

*   Do NOT store secrets, credentials, or private API keys in this module.
*   Configuration should remain read-heavy. The backend will cache or retrieve these atomically upon functional requests.
*   Do not duplicate models. Other core entities like `BloodBank`, `ComponentConfiguration`, and `Achievement` remain authoritative for their specific domains.
