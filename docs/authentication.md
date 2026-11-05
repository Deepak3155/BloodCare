# Authentication Architecture

## Tokens & Sessions
- **Access Token**: Short-lived (15m), stored in memory via Zustand, included as `Bearer` token in API headers.
- **Refresh Token**: Long-lived (7d), HttpOnly secure cookie. Hashed in the database.
- **Session ID**: Links the Access Token and Refresh Token to a single device login.

## Endpoints
- `POST /api/v1/auth/register`: Public registration (restricted to DONOR).
- `POST /api/v1/auth/login`: Validates credentials, issues JWT and HttpOnly cookie.
- `POST /api/v1/auth/refresh`: Rotates the refresh token, returns new access token.
- `POST /api/v1/auth/logout`: Clears cookies and revokes the active session.
- `POST /api/v1/auth/change-password`: Requires auth.
- `POST /api/v1/auth/forgot-password` & `reset-password`: Handles secure recovery.

## Security Controls
- Passwords hashed using bcrypt (12 rounds).
- Rate limits applied strictly on login/register endpoints.
- Generic error messages for failed logins and forgotten passwords.
- Audit logging for all authentication events.
- Automatic retry of 401s on frontend using Axios interceptors.