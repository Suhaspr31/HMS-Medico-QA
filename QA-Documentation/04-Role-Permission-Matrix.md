# Role-permission matrix

Source of roles is `src/modules/auth/models/User.js`. The seven columns represent administrator, doctor, nurse, receptionist, patient, laboratory technician and pharmacist. These are normal-mode backend rules read from route middleware and controllers. Eligibility still depends on valid inputs, record existence and business state.

✓ means the operation is admitted by the role check. **Own** means recipient account scope. **All** means across recipients, subject to filters. **—** means the backend's explicit role list should deny that role. Every row requires sign-in. Signed-out callers are expected to receive 401 at protected routes with normal auth and reachable dependencies. A signed-in caller denied by a role gate should receive 403.

| Backend operation | Admin | Doctor | Nurse | Receptionist | Patient | Lab tech | Pharmacist |
|---|---|---|---|---|---|---|---|
| Own account profile, logout, change password | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| Patients list/detail | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| Patients create/edit | ✓ | ✓ | — | ✓ | — | — | — |
| Patients deactivate | ✓ | — | — | — | — | — | — |
| Care-team list/detail | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| Care-team create/edit/deactivate | ✓ | — | — | — | — | — | — |
| Care-team availability update | ✓ | ✓ | — | — | — | — | — |
| Appointments list/detail/book/reschedule/cancel | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| Appointment status update | ✓ | ✓ | — | ✓ | — | — | — |
| EMR list/detail/patient history | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| EMR create/edit/prescription/embedded lab order | ✓ | ✓ | — | — | — | — | — |
| Lab catalog list and orders list/detail | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| Lab catalog create/edit | ✓ | — | — | — | — | — | — |
| Lab order create | ✓ | ✓ | — | — | — | — | — |
| Lab sample collection and result entry | ✓ | — | — | — | — | ✓ | — |
| Lab order cancel | ✓ | ✓ | — | — | — | ✓ | — |
| Drug inventory list/detail and dispensing history | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| Drug create/edit/restock, low-stock query and dispense | ✓ | — | — | — | — | — | ✓ |
| Invoices list/detail | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| Invoice create, payment record and cancel | ✓ | — | — | ✓ | — | — | — |
| Notifications list/detail/mark read | All | All | Own | All | Own | All | Own |
| Notifications send | ✓ | ✓ | — | ✓ | — | ✓ | — |
| Notifications retry | ✓ | — | — | ✓ | — | — | — |
| Service status | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |

Public auth routes accept registration, login, forgot/reset password and token refresh requests. Their handlers apply the appropriate account/password/token checks where implemented. Registration accepts a role in the body and the User schema defaults to patient when omitted. The controller passes the requested role to the model. The model enum contains all seven roles. The training mode changes the permission model by attaching an administrator identity to API calls.

## Backend and frontend responsibilities

- Route `authorize(...)` lists enforce the explicit denials in the matrix. Most broad read routes use `verifyToken` alone and their controllers use record IDs or caller-supplied filters. That means access is not visibly tied to the patient's account for those reads. Notification list/detail/read additionally use `visibleTo(req.user)`. A non-staff caller's recipient filter cannot widen that query.
- `public/app.js` uses `can()` and per-view configuration to render create, edit and detail actions. Hiding a button is a frontend presentation rule. The common privileged actions have corresponding backend gates. No privileged write restriction was identified that depends only on a hidden button.
- `public/workspace.js` shows the patient chart's “Order a test” action for lab technicians, but the Laboratory create route lists administrator and doctor. The pharmacy view exposes the low-stock filter while its endpoint gates it to administrator and pharmacist. These are UI/API permission mismatches to verify. Signed-out workspace browsing uses a guest shell and the browser behavior is partly covered by a stubbed test.
- Investigate intended restrictions on privileged registration, patient-owned records, clinician assignment and cross-patient access, doctor availability edits, booking/cancelling another patient's appointment, and which nursing, pharmacy, reception or lab roles should see specific medical fields. The code-level behavior in the matrix is not a substitute for a hospital-approved policy.
