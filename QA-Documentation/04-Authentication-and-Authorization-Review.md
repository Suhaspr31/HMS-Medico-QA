# Authentication and Authorization Review

## Scope and evidence

Static source review for manual QA. The matrix is unexecuted. **Verified source facts** describe implementation. **Hypotheses** identify possible impact. **Requires clarification** identifies an expected policy the repository does not establish. No security findings were reproduced.

## Authentication endpoints and workflows

All paths in this table start with `/api/auth`. Public means the route is declared before the auth router's bearer check. Public routes still pass through applicable app middleware. [Route order](../src/modules/auth/routes/authRoutes.js#L8-L18) · [App middleware](../src/app.js#L49-L108)

| Method and path | Bearer required | Input and verified behavior |
| --- | --- | --- |
| POST `/register` | No | Reads `firstName`, `lastName`, `email`, `password`, and optional `role` and `phone`. Looks up the email, returns 409 for an existing match, creates the user, issues tokens, and saves the refresh token. Returns 201 with `data.user` and both tokens. [Controller](../src/modules/auth/controllers/authController.js#L22-L43) |
| POST `/login` | No | Reads `email` and `password`. Missing values give 400, invalid credentials give 401, and inactive users with correct credentials receive 403. Success is 200 with the user and tokens, after saving last-login time and the refresh token. [Controller](../src/modules/auth/controllers/authController.js#L46-L72) |
| POST `/refresh-token` | No | Requires body `refreshToken`. Missing input gives 400. It verifies the JWT, finds the user by ID, compares it to the stored token, generates another pair, and saves the resulting refresh token. Success is 200 with the tokens. Failed verification or mismatch gives 401. The catch also maps unexpected errors inside this block to 401. [Controller](../src/modules/auth/controllers/authController.js#L75-L97) |
| POST `/forgot-password` | No | Reads `email`. Missing account gives 404. For an existing account, generates a random 32-byte token represented as hex, stores its SHA-256 hash and a ten-minute expiry, and returns 200 including the original token. The comment indicates email delivery is unfinished. [Controller](../src/modules/auth/controllers/authController.js#L128-L139) |
| POST `/reset-password` | No | Reads `token` and `newPassword`. Looks up the token hash with an expiry strictly later than now. A well-formed token string with no valid match gives 400. On success it changes the password, clears the reset fields, and returns 200. There is no Joi schema for these auth bodies. [Controller](../src/modules/auth/controllers/authController.js#L142-L155) · [Routes](../src/modules/auth/routes/authRoutes.js#L8-L18) |
| GET `/profile` | Yes | Finds the user identified by `req.user.id`. Returns 200 with `data.user`, or 404 if absent. [Controller](../src/modules/auth/controllers/authController.js#L106-L110) |
| POST `/logout` | Yes | Uses the token's user ID to set the stored refresh token to null. Returns 200. The bearer middleware does not consult the cleared field on subsequent requests. [Controller](../src/modules/auth/controllers/authController.js#L100-L103) · [Bearer middleware](../src/common/middleware/authMiddleware.js#L5-L21) |
| POST `/change-password` | Yes | Reads `currentPassword` and `newPassword`. Loads the caller, compares the current password, returns 401 if wrong, and saves the new password on success with 200. [Controller](../src/modules/auth/controllers/authController.js#L113-L125) |

### Passwords and tokens

- **Passwords.** `User.js` requires a password of at least six characters and excludes it from ordinary query projections. Its pre-save hook hashes a changed password with bcrypt cost 12. `comparePassword()` uses `bcrypt.compare()` against the stored hash. The user serializer removes password, refresh token, reset hash, and reset expiry from the user object. Auth responses can separately return tokens. [Model](../src/modules/auth/models/User.js#L4-L43)
- **JWT issuance.** `generateTokens()` signs both token kinds with `JWT_SECRET`. Access tokens carry `id`, `email`, and `role` with a seven-day expiry. Refresh tokens carry `id` with a 30-day expiry. The library adds the standard issued-at and expiration claims. The app does not set issuer, audience, a token-purpose claim, or a unique token ID in this helper. [Issuance](../src/modules/auth/controllers/authController.js#L6-L19)
- **Authentication.** `verifyToken()` requires a header beginning with `Bearer `, extracts the token, and calls `jwt.verify()` with the configured secret. Missing credentials and verification errors return 401. Successful verification assigns decoded claims to `req.user`. There is no database lookup for account status or role here. Expiry is enforced by the JWT verification call. [Middleware](../src/common/middleware/authMiddleware.js#L5-L21)
- **Authorization.** `authorize(...roles)` checks exact membership of `req.user.role` in the supplied list and returns 403 on denial. The router applies bearer verification first. This check answers which roles can use a route. Record-level access depends on the controller's query. [Role middleware](../src/common/middleware/authMiddleware.js#L24-L31) · [Example route order](../src/modules/patients/routes/patientRoutes.js#L9-L16)
- **Browser storage and requests.** `storeSession()` writes session state, including both tokens from login or registration, to browser `sessionStorage` under `medico.session`. `api()` sends the access token as an Authorization header. On a 401 from a non-auth endpoint, it shares an in-flight refresh request, merges returned tokens, and retries once. A 401 during refresh clears the session and returns to sign-in. The sign-out UI clears local state even when the logout call fails. [Storage and API helper](../public/app.js#L58-L87) · [Sign-out UI](../public/app.js#L341-L346) · [Auth submit](../public/app.js#L365-L374)

### Training mode

`GET /api/workspace` is public and returns the lab-mode flag plus a synthetic administrator identity when enabled. With `LAB_MODE=true`, middleware replaces the incoming authorization header on subsequent `/api` requests with a signed five-minute token for that identity. Module role checks still run. Missing `JWT_SECRET` produces 503 on requests reaching the lab middleware. The frontend initializes an in-memory lab session from the bootstrap response. Account handlers that explicitly query a user still depend on their database logic. The example configuration enables lab mode. The deployment setting is unknown. [Bootstrap and lab middleware](../src/app.js#L72-L108) · [Browser initialization](../public/app.js#L387-L402) · [Example configuration](../.env.example#L5-L9)

## Route and role inventory

Business paths are relative to the listed prefix. **Any** means the router requires a verified bearer token but has no explicit role allowlist for those paths. Additional controller checks still apply.

| Prefix | Any authenticated role | Role-gated paths |
| --- | --- | --- |
| `/api/patients` | GET `/`, `/:id` | POST `/` and PUT `/:id` for admin, receptionist, doctor. DELETE `/:id` for admin. [Routes](../src/modules/patients/routes/patientRoutes.js#L9-L16) |
| `/api/doctors` | GET `/`, `/:id` | POST `/`, PUT and DELETE `/:id` for admin. PUT `/:id/availability` for admin, doctor. [Routes](../src/modules/doctors/routes/doctorRoutes.js#L9-L20) |
| `/api/appointments` | POST `/`, GET `/` and `/:id`, PUT `/:id/reschedule` and `/:id/cancel` | PUT `/:id/status` for admin, doctor, receptionist. [Routes](../src/modules/appointments/routes/appointmentRoutes.js#L9-L21) |
| `/api/emr` | GET `/`, `/patient/:patientId`, `/:id` | POST `/`, PUT `/:id`, POST `/:id/prescriptions` and `/:id/lab-orders` for admin, doctor. [Routes](../src/modules/emr/routes/emrRoutes.js#L9-L20) |
| `/api/lab` | GET `/tests`, `/orders`, `/orders/:id` | POST `/tests` and PUT `/tests/:id` for admin. POST `/orders` for admin, doctor. PUT `/orders/:id/collect` and `/orders/:id/result` for admin, lab_technician. PUT `/orders/:id/cancel` for admin, doctor, lab_technician. [Routes](../src/modules/lab/routes/labRoutes.js#L9-L26) |
| `/api/pharmacy` | GET `/drugs`, `/drugs/:id`, `/dispense` | POST `/drugs`, GET `/drugs/low-stock`, PUT `/drugs/:id` and `/drugs/:id/add-stock`, POST `/dispense` for admin, pharmacist. [Routes](../src/modules/pharmacy/routes/pharmacyRoutes.js#L9-L22) |
| `/api/billing` | GET `/`, `/:id` | POST `/` and `/:id/payments`, PUT `/:id/cancel` for admin, receptionist. [Routes](../src/modules/billing/routes/billingRoutes.js#L9-L16) |
| `/api/notifications` | GET `/`, `/:id` and PUT `/:id/read`, with controller visibility rules | POST `/` for admin, doctor, receptionist, lab_technician. PUT `/:id/retry` for admin, receptionist. [Routes](../src/modules/notifications/routes/notificationRoutes.js#L21-L38) · [Visibility](../src/modules/notifications/controllers/notificationController.js#L6-L9) |

`GET /api/services` requires a bearer token in normal mode. `GET /api/workspace`, `GET /health`, `GET /ready`, and static assets are public. [App routes](../src/app.js#L45-L77) · [Service status](../src/app.js#L122-L138)

The user model defines seven roles, with `patient` as the default. In addition to the authenticated baseline in the route table, roles have these permissions. [User role enum](../src/modules/auth/models/User.js#L9-L13)

| Role | Additional permissions |
| --- | --- |
| `admin` | All listed gated operations and unrestricted notification visibility. |
| `doctor` | Create and edit patients, update care-team availability, change appointment status, write medical records, create and cancel lab orders, send notifications and see all notifications. |
| `receptionist` | Create and edit patients, change appointment status, manage invoices and payments, send and retry notifications, and see all notifications. |
| `lab_technician` | Collect samples, enter results, cancel lab orders, send notifications and see all notifications. |
| `pharmacist` | Manage drug catalog and stock, read low stock, and dispense. Own notifications only. |
| `nurse` | Authenticated baseline. Own notifications only. |
| `patient` | Authenticated baseline. Own notifications only. |

For notifications, the controller applies recipient scoping to list, detail, and mark-read for callers outside its staff visibility list. The UI's role checks affect displayed actions. Backend route and controller checks determine access. [Notification queries](../src/modules/notifications/controllers/notificationController.js#L58-L117) · [UI actions](../public/app.js#L245-L258)

## Potential security concerns

| Topic | Verified source fact | Hypothesis or requirement to clarify |
| --- | --- | --- |
| Privileged account provisioning | Public registration accepts a role field. The model checks enum membership. [Registration](../src/modules/auth/controllers/authController.js#L22-L36) · [Role enum](../src/modules/auth/models/User.js#L9-L13) | Public account provisioning may be broader than intended. **Requires clarification:** which roles may self-register and who approves staff roles? |
| Password recovery | The public request returns reset material for a found account and 404 for an unknown email. Recovery delivery is unfinished. [Recovery](../src/modules/auth/controllers/authController.js#L128-L155) | Account existence or recovery material may be exposed beyond the desired policy. **Requires clarification:** approved delivery channel and account-discovery policy. |
| Token lifecycle | Issuance uses a shared signing secret. Bearer verification uses the decoded JWT, with no user lookup or explicit purpose check in the middleware. Logout clears the stored refresh token, and password change/reset handlers do not clear it. Refresh has no explicit active-account check. [Controller](../src/modules/auth/controllers/authController.js#L6-L19) · [Refresh through recovery](../src/modules/auth/controllers/authController.js#L75-L155) · [Bearer middleware](../src/common/middleware/authMiddleware.js#L5-L21) | Session behavior may diverge from token-purpose, revocation, deactivation, password-change, and concurrent-session requirements. **Requires clarification:** required invalidation timing and whether refresh should support multiple sessions. |
| Browser storage | Session tokens reside in script-readable `sessionStorage`. [Frontend](../public/app.js#L58-L87) | Token exposure would depend on whether unauthorized script execution is possible. No such execution was demonstrated. **Requires clarification:** approved client-side token storage policy. |
| Record-level scope | For example, patient detail uses `findById()`, EMR history filters on the path patient ID, and doctor availability uses the target document ID. Notifications implement additional recipient scoping. [Patient detail](../src/modules/patients/controllers/patientController.js#L48-L53) · [EMR history](../src/modules/emr/controllers/emrController.js#L46-L55) · [Availability](../src/modules/doctors/controllers/doctorController.js#L74-L89) · [Notification detail](../src/modules/notifications/controllers/notificationController.js#L94-L100) | Clinical or administrative access may differ from intended ownership or care-team boundaries. **Requires clarification:** establish the approved cross-user and cross-department access matrix before judging these paths. |
| Training configuration | Lab mode supplies shared administrator authorization, and the example enables it. [Middleware](../src/app.js#L94-L108) · [Example](../.env.example#L5-L9) | If enabled outside an isolated training environment, ordinary role and data segregation expectations may not apply. **Requires clarification:** allowed deployment modes, data, and audiences. |

## Manual QA test matrix

All cases are planned. Use approved isolated environments and synthetic accounts. Unless specified, lab mode is off, the database is healthy, and the test remains below the global rate limit. Use separate identities A and B for cross-user cases. Capture status, response shape, and request ID where available. Redact raw credentials and tokens from evidence.

`R` means `Accept: application/json`. `J` adds `Content-Type: application/json`. `Bearer(A)` adds the specified fixture token in the Authorization header. “None” means no body. For expiry and invalid-signature checks, use preconfigured synthetic fixtures from the approved test environment.

| Test ID | Preconditions | HTTP method and endpoint | User role | Request headers/body | Expected status | Expected behavior | Database or security verification |
| --- | --- | --- | --- | --- | --- | --- | --- |
| AUTH-01 | Fresh synthetic email | POST `/api/auth/register` | Anonymous | J. Valid names, email and password. Omit role. | 201 | Default patient account and token pair returned. | One user created, bcrypt hash stored, no password or reset fields in user JSON. |
| AUTH-02 | Active synthetic account | POST `/api/auth/login` | Anonymous | J. Fixture email and correct password. | 200 | User and tokens returned. | Last-login time and stored refresh token updated. |
| AUTH-03 | Existing synthetic account | POST `/api/auth/login` | Anonymous | J. Fixture email and wrong password. | 401 | Credentials rejected. | No token returned, no session-field change. |
| AUTH-04 | Inactive synthetic account | POST `/api/auth/login` | Anonymous | J. Fixture email and correct password. | 403 | Deactivated account denied. | No new session material. |
| AUTH-05 | Protected route available | GET `/api/auth/profile` | Anonymous | R, omit Authorization. None. | 401 | Missing token rejected. | No profile or token material returned. |
| AUTH-06 | Malformed bearer fixture | GET `/api/auth/profile` | Unauthenticated | R and malformed bearer fixture. None. | 401 | Token verification fails. | No profile returned. |
| AUTH-07 | Expired access-token fixture | GET `/api/auth/profile` | Previously authenticated fixture | R and expired bearer fixture. None. | 401 | Expiry enforced. | No profile returned. Use a raw client to observe the initial status. |
| AUTH-08 | Tampered or invalid-signature synthetic fixture | GET `/api/auth/profile` | Unauthenticated | R and invalid-signature bearer fixture. None. | 401 | Signature verification fails. | No profile returned. |
| AUTH-09 | Synthetic A and B exist | GET `/api/auth/profile` | Patient A, then patient B | R and Bearer(A), then Bearer(B). None. | 200 each | Each response identifies only the authenticated caller. | Compare account IDs and confirm no other user's profile fields appear. |
| AUTH-10 | Pharmacist fixture, test stock data | GET `/api/pharmacy/drugs/low-stock` | Pharmacist | R and valid pharmacist bearer. None. | 200 | Allowed role receives the endpoint response. | Response is scoped to the intended read and no stock is modified. |
| AUTH-11 | Patient fixture | GET `/api/pharmacy/drugs/low-stock` | Patient | R and valid patient bearer. None. | 403 | Authenticated role denied. | No low-stock data returned. |
| AUTH-12 | Notification assigned to synthetic B | GET `/api/notifications/{BNotificationId}` | Patient A | R and Bearer(A). None. | 404 | Another recipient's notification is hidden. | No message content returned. |
| AUTH-13 | Same synthetic notification | GET `/api/notifications/{BNotificationId}` | Patient B, then doctor | R and respective valid bearer. None. | 200 each | Owner can read it. Doctor has staff-wide visibility. | Compare target IDs and check read-only behavior. |
| AUTH-14 | Both A and B have synthetic notifications | GET `/api/notifications` | Patient A | R and Bearer(A). None. | 200 | List contains only A's notifications. | Compare IDs and totals to the fixture scoped to A. |
| AUTH-15 | Clinical ownership policy awaiting approval | GET `/api/patients/{syntheticPatientId}` | Approved same-user and cross-user fixture roles | R and the assigned bearer. None. | Requires clarification | Compare the observed result with the approved clinical visibility rule once established. | Check record identity and field exposure using synthetic data only. |
| AUTH-16 | Current refresh token for A | POST `/api/auth/refresh-token` | A via body token | J. `refreshToken` set to A's current fixture token. | 200 | Returns a token pair. | Stored value matches the returned refresh token. Confirm identity and role on the issued access session. |
| AUTH-17 | Refresh token absent, then independently rejected fixture | POST `/api/auth/refresh-token` | Anonymous caller | J. Empty object first, then body with a rejected synthetic refresh fixture. | 400, then 401 | Missing input and invalid token take different paths. | No tokens issued or stored session changes. |
| AUTH-18 | Active synthetic session | POST `/api/auth/logout` | Patient A | J and Bearer(A). Empty object. | 200 | Logout succeeds. | A's stored refresh token is null, B's is unchanged. Verify local session cleanup separately. |
| AUTH-19 | Synthetic recovery fixture issued through authorized QA setup | POST `/api/auth/reset-password` | Anonymous caller | J. Approved reset token and synthetic new password. | 200 | Password replaced and recovery material cleared. | Stored password hash changes, reset fields are cleared, new credentials work. |
| AUTH-20 | Expired synthetic recovery fixture | POST `/api/auth/reset-password` | Anonymous caller | J. Expired fixture token and synthetic new password. | 400 | Expired recovery material rejected. | Password hash unchanged. |
| AUTH-21 | Synthetic A with known current password | POST `/api/auth/change-password` | Patient A | J and Bearer(A). Current and new synthetic passwords. | 200 | Password changed for caller. | Compare A and B hashes. Only A's changes. |
| AUTH-22 | Separate lab-mode environment with configured secret | GET `/api/workspace`, then GET `/api/services` | Anonymous browser | R. None. | 200 each | Public bootstrap reports lab mode and protected status responds through the shared lab identity. | Verify training configuration and isolation from real records. |
| AUTH-23 | Separate lab-mode environment with no signing secret and otherwise healthy startup | GET `/api/services` | Anonymous browser | R. None. | 503 | Lab request fails with the configuration error. | No protected response data. |
