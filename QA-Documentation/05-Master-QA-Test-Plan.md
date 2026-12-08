# HMS-Medico Master QA Test Plan

## 1. Project overview and objectives

HMS-Medico is an Express and MongoDB application with a browser workspace and nine backend modules. Its workflows connect patient administration, visit scheduling, clinical records, laboratory, pharmacy, billing, and simulated notifications. The objective is to establish whether an authorized user can complete a representative patient journey, whether access follows approved rules, and whether API responses, browser views, and stored records agree. [Project understanding](01-Project-Understanding.md) · [Application routes](../src/app.js#L140-L148)

- **Source-verified** means the implementation or test assertion was observed in the repository.
- **Planning assumption** means a proposed resource, fixture, priority, or schedule to confirm before execution.
- **Requires clarification** means there is no approved expected result. Record the observation as characterization or mark the acceptance check blocked.
- **Execution status** is planned throughout. No requests or tests were executed for this plan.

## 2. Scope

**In scope.** Browser workflows, documented API endpoints, normal-mode authentication and role restrictions, a separate training-mode smoke check, cross-module links, MongoDB persistence, state transitions, validation, error handling, and targeted regression. Include `/health`, `/ready`, and authenticated Service Status as environment checks. Reuse the current Node test suite as an initial signal. [Test analysis](05-Existing-Test-Analysis.md) · [CI](../.github/workflows/ci.yml) · [Operational routes](../src/app.js#L59-L138)

**Out of scope for this two-day pass.** Production or external deployment testing, real patient data, real email or SMS delivery, payment settlement, performance certification, exhaustive browser and device coverage, formal accessibility certification, standalone Admin or Analytics functionality, and source or schema changes. Repeated submissions and failure recovery are limited to isolated synthetic data. [Notification sender](../src/modules/notifications/utils/sender.js) · [Billing controller](../src/modules/billing/controllers/billingController.js) · [QA working rules](../AGENTS.md)

## 3. Module-wise coverage matrix

The matrix identifies coverage areas and test references. Existing IDs remain in their original documents. New module rows define coverage objectives for later detailed cases. The priority is a proposed execution order, and some cases within a module have lower priority. [Module analysis](03-Module-Analysis.md) · [Role matrix](04-Role-Permission-Matrix.md) · [Initial risk assessment](06-Initial-Risk-Assessment.md)

| Module | Major workflows | Planned coverage | Priority and reuse |
| --- | --- | --- | --- |
| Authentication | Register, sign in, profile, refresh, logout, password change and recovery, training bootstrap | Browser session, token rejection, representative allowed and denied roles, account persistence, logout and recovery behavior. Verify the policy for account status and session revocation. [Routes](../src/modules/auth/routes/authRoutes.js) · [Controller](../src/modules/auth/controllers/authController.js) | **P0** core login and access. **P1** lifecycle and training mode. Reuse [AUTH-01–09 and AUTH-16–23](04-Authentication-and-Authorization-Review.md#manual-qa-test-matrix). |
| Patients | Create, search, list, detail, edit, deactivate | Create-read-update, soft deletion, list visibility, pagination, name limits, invalid IDs, denied writes and approved record scope. [Routes](../src/modules/patients/routes/patientRoutes.js) · [Controller](../src/modules/patients/controllers/patientController.js) | **P0** approved privacy scope. **P1** CRUD. **P2** search and pagination. Reuse [PAT-001–025](03-Patient-API-Test-Cases.md#test-cases). |
| Doctors | Create and maintain care-team profiles and weekly availability | Verify admin management, allowed availability edits, directory filters, inactive profile behavior and whether a booked slot must match the saved schedule. [Routes](../src/modules/doctors/routes/doctorRoutes.js) · [Availability schema](../src/modules/doctors/validators/doctorValidator.js) | **P1** care-team setup and booking linkage. **P2** directory filters. |
| Appointments | Book, search, reschedule, cancel and change status | Check create/read/update against UI and stored data. Cover conflicts, adjacent slots, reversed times, timezone boundaries, status transitions and authorized concurrent bookings if a separate window is approved. [Controller](../src/modules/appointments/controllers/appointmentController.js) · [Model indexes](../src/modules/appointments/models/Appointment.js) | **P1** booking, conflicts and state. **P2** filter variations. |
| EMR | Create and retrieve visits, read patient history, edit records, add prescriptions and embedded lab entries | Match patient, doctor and appointment references. Verify chart rendering and applicable access rules. Clarify whether a new prescription replaces prior entries and whether an embedded lab entry should feed the lab queue. [Routes](../src/modules/emr/routes/emrRoutes.js) · [Controller](../src/modules/emr/controllers/emrController.js) | **P0** approved clinical access. **P1** clinical linkage and chart. Reuse [AUTH-15](04-Authentication-and-Authorization-Review.md#manual-qa-test-matrix) as the ownership-policy starting point. |
| Laboratory | Maintain catalog, order a test, collect a sample, enter a result, cancel an order | Check catalog selection, order linkage and permitted roles. Compare stored result, collection timestamps and queue state with the approved transition rules. [Routes](../src/modules/lab/routes/labRoutes.js) · [Controller](../src/modules/lab/controllers/labController.js) | **P1** orders and result integrity. **P2** catalog filters. |
| Pharmacy | Maintain inventory, add stock, view low stock, dispense and list dispensing history | Reconcile stock deltas with dispense lines. Cover insufficient stock and approved thresholds. Defer concurrent or interrupted writes to a disposable fixture window if it does not fit the baseline. [Routes](../src/modules/pharmacy/routes/pharmacyRoutes.js) · [Controller](../src/modules/pharmacy/controllers/pharmacyController.js) | **P1** stock and dispense integrity. **P2** threshold boundaries. Reuse [AUTH-10–11](04-Authentication-and-Authorization-Review.md#manual-qa-test-matrix). |
| Billing | Create and list invoices, record payment, cancel | Check quantity, price, tax, discount and balance using approved examples. Compare payment history with persisted status and UI values. Include partial/full payment and overpayment rejection. [Routes](../src/modules/billing/routes/billingRoutes.js) · [Controller](../src/modules/billing/controllers/billingController.js) | **P1** financial correctness. **P2** filtering and display variations. |
| Notifications | Create, simulate delivery, list and read visible items, mark read and retry | Check recipient visibility and role-gated sending/retry. Verify persisted read and delivery status. Exercise failure/retry only with an approved synthetic failure fixture. [Routes](../src/modules/notifications/routes/notificationRoutes.js) · [Controller](../src/modules/notifications/controllers/notificationController.js) | **P1** recipient privacy. **P2** simulated delivery and retry. Reuse [AUTH-12–14](04-Authentication-and-Authorization-Review.md#manual-qa-test-matrix). |

## 4. Test strategies

### Functional and frontend

- Execute one normal workflow per module with an appropriate account. Check required input, visibility of permitted actions, form submission, feedback, detail views, and state after a reload. Use the primary browser for the complete journey and a second browser for sign-in, navigation, one record form, and the patient chart if time permits. Browser choice is a planning assumption.
- Check keyboard navigation, focus on invalid fields, unsaved changes, selectors displaying the right entity, and distinct empty and unavailable states. Treat UI role visibility and backend enforcement as separate observations. [Browser app](../public/app.js) · [Workspace components](../public/workspace.js) · [Existing browser-script tests](../test/frontend.test.js)

### API, authentication, and authorization

- Compare method, path, headers, payload, status and JSON response with the route and controller. Confirm that invalid input yields the expected field paths where provided. Capture the request ID for correlation. Keep normal smoke traffic below the app rate limit, and isolate any rate-limit check from the rest of the run. [App and middleware](../src/app.js) · [Validator](../src/common/middleware/validate.js) · [Error handler](../src/common/middleware/errorHandler.js)
- Reuse the auth matrix for missing, malformed, expired, or invalid-signature token fixtures and a representative allow/deny pair. Run permissions with lab mode off. Use separate synthetic identities for ownership checks, using approved access expectations, and a separate training configuration for lab-mode smoke. Check refresh, sign-out, and recovery against the approved lifecycle policy. [Authentication review](04-Authentication-and-Authorization-Review.md)

### Integration and database integrity

- Follow a traceable synthetic journey through **patient → appointment → visit record → laboratory order and result → dispense → invoice and payment**. Create each record using the appropriate workflow. Use the separate lab order flow when the intended result is a laboratory queue item. Attach a simulated notification and reopen the patient chart to compare all linked records. [EMR controller](../src/modules/emr/controllers/emrController.js) · [Lab controller](../src/modules/lab/controllers/labController.js) · [Chart links](../public/workspace.js)
- Record before and after values with read-only inspection of the QA database. Verify IDs, relationship fields, status, timestamps, document counts, and survival after re-reading. Check that rejected writes leave relevant state unchanged. For deactivation, confirm the record remains persisted and compare list and detail behavior with the agreed policy. For dispensing and payments, compare all affected records and totals. Use isolated fixtures for concurrency or staged failures if approved. [Patient controller](../src/modules/patients/controllers/patientController.js) · [Pharmacy controller](../src/modules/pharmacy/controllers/pharmacyController.js) · [Billing controller](../src/modules/billing/controllers/billingController.js)

### Negative and boundary coverage

- Reuse patient tests for missing values, malformed JSON, invalid IDs, invalid enums and name-length edges. Expand to each module with its actual validation rules. Check before/at/after date and time limits, allowed status edges, stock equal to requested quantity, insufficient stock, and payments at or above the remaining balance. Select one variable at a time and verify persistence as well as the response. [Patient API cases](03-Patient-API-Test-Cases.md) · [Appointment validator](../src/modules/appointments/validators/appointmentValidator.js) · [Dispense validator](../src/modules/pharmacy/validators/pharmacyValidator.js) · [Billing validator](../src/modules/billing/validators/billingValidator.js)
- Keep source behavior separate from expected business behavior. For example, the lab result handler saves result fields without assigning a completed status, and the billing line builder uses unit price as its amount. Observe those paths against approved workflow and arithmetic examples before classifying outcomes. [Lab result handler](../src/modules/lab/controllers/labController.js#L115-L132) · [Invoice line calculation](../src/modules/billing/controllers/billingController.js#L4-L22)

## 5. Risk-based execution priority

| Priority | Scheduling rule | HMS-Medico examples |
| --- | --- | --- |
| **P0 — First and release-critical** | Execute during the first available window. Escalate a blocked or failed check immediately. | Sign-in and protected scope, approved clinical record access, absence of unauthorized writes, ability to open the core workspace. |
| **P1 — Core workflow and integrity** | Run during the two-day baseline after P0 prerequisites. | Patient CRUD, appointment conflicts, clinical and lab linkage, stock reconciliation, invoice and payment calculations, notification recipient scope. |
| **P2 — Secondary and boundary** | Run after core workflows, prioritizing cases near changed code or observed failures. | Search and pagination, threshold boundaries, retry wording, error variations, secondary browser smoke. |
| **P3 — Deferred breadth** | Record explicitly for a later session. | Extended browser/viewport permutations, additional low-impact display variations, and repeated combinations already covered by equivalence. |

These are plan priorities. The initial risk assessment uses its own older preliminary ratings. A policy gap is a planning blocker for the affected acceptance check. It does not establish a defect.

## 6. Environment and synthetic test data

**Planning assumptions.** One QA engineer, an approved build, a reachable isolated MongoDB database, and approximately six focused test hours per day. Use Node.js 20 for CI parity, a primary desktop browser, an API client, and read-only access for database evidence. Verify application and database health at the start. Keep secrets in local configuration and record only safe configuration flags in evidence. [Package manifest](../package.json) · [CI](../.github/workflows/ci.yml) · [Environment template](../.env.example)

- Prepare synthetic accounts for the seven roles, plus two distinct test identities for ownership checks and dedicated accounts for lifecycle scenarios. Prepare a normal environment with `LAB_MODE=false` and a separate training configuration.
- Prepare active and inactive patients, multiple timestamp-ordered records, bookable staff, a lab test and linked order, stock around a reorder boundary, invoices with known line totals, and notifications assigned to different recipients.
- Establish fixture IDs, expected starting quantities, an agreed timezone, and a reset or cleanup procedure. Preserve failure evidence before restoring fixtures. The repository provides demo fixtures and a seed CLI. Their use and reset scope must be agreed before execution. [Demo data](../src/seed/demoData.js) · [Seed CLI](../scripts/seed.mjs)
- The repository has 23 declared Node tests across two files. Their assertions cover route wiring, selected HTTP and error behavior, simulated browser logic, and demo reset behavior. Plan to run them once at baseline where authorized. Real browser behavior and live MongoDB workflows require their own checks. [Frontend tests](../test/frontend.test.js) · [Operations tests](../test/operations.test.js)

## 7. Entry and exit criteria

**Entry.** Record the build under test, the approved local environment and database, roles and test accounts, fixture ownership, baseline availability, evidence destination, and triage owner. Agree which P0/P1 outcomes are known. Where a rule is unresolved, mark the corresponding acceptance check blocked and continue independent work or separately record characterization data.

**Exit.** The two-day pass ends when planned P0/P1 checks have results or explicit owner-approved dispositions, each module has a recorded coverage outcome, and outstanding risks and deferred cases are listed. Recommend acceptance only when executed P0/P1 acceptance checks meet their approved expectations, critical/high defects affecting core workflows are resolved or formally accepted by the owner, and blocked coverage is visible. Report the number of planned, executed, passed, failed, blocked and deferred cases in the later execution report.

### Requirements needing clarification

| Area | Decision needed before acceptance |
| --- | --- |
| Identity and privacy | Who provisions staff roles? What data can each role see for own, assigned, and other records? When must sessions be revoked? |
| Scheduling | What timezone, availability, adjacent slot, overlap, and status-transition rules apply? |
| Clinical and lab | Should prescriptions append or replace? Should embedded EMR lab entries create orders? When can results be entered, amended, completed, or cancelled? |
| Pharmacy and billing | How do expiry, reorder equality, duplicate items, and interrupted writes behave? What rules govern line quantity, rounding, discounts, partial payments, cancellation, and refunds? |
| Delivery and operations | What does simulated delivery mean to users? Which environment, browser, and evidence-retention rules apply? |

[Existing requirements questions](01-Project-Understanding.md#questions-to-answer-before-requirements-analysis-and-test-planning) · [Initial risk assessment](06-Initial-Risk-Assessment.md)

## 8. Execution, evidence, and defect reporting

1. Record case ID, module, test priority, evidence source, build, environment, tester, timestamp and timezone, role, and fixture IDs. Link reused case IDs directly.
2. Confirm fixture state. Execute the authorized steps and record separate observations for the browser, HTTP response, and persisted document. Capture relevant redacted screenshots, request/response excerpts, request ID, and before/after database fields.
3. Assign **Pass**, **Fail**, **Blocked**, **Deferred**, or **Characterization**. Use Fail only against an established expectation. Keep tokens, passwords, connection strings and reset material out of evidence.
4. Report a reproduced defect with a concise title, environment, role, test and fixture IDs, preconditions, steps, expected and actual outcomes, frequency, evidence, severity, and fix priority. Identify the expected rule's source. Retain unverified observations as hypotheses and ownership gaps as requirements questions.

**Severity** is impact. **Fix priority** is urgency. Test execution priorities above schedule the checks.

| Severity | Definition |
| --- | --- |
| Critical | Verified sensitive data exposure, unauthorized critical action, irreversible corruption, or complete loss of a core service. |
| High | Core workflow blocked or important clinical, inventory, or financial data incorrect with no reasonable workaround. |
| Medium | Limited workflow or data impact with a workable alternative. |
| Low | Minor display, wording, or usability impact without a material workflow or data effect. |

| Fix priority | Definition |
| --- | --- |
| P0 | Immediate triage and release decision before proceeding. |
| P1 | Address before the next intended release or explicitly accept the risk. |
| P2 | Schedule for a planned iteration. |
| P3 | Track for later improvement. |

## 9. Retesting and regression

Retest the original reproduction on the build containing the fix, using the same role, fixture rules, and evidence checks. Add a nearby negative or boundary check and verify the stored state. Run focused regression on the changed module and dependent workflows. Changes to auth or shared middleware trigger role and patient-access smoke. Model or workflow changes trigger the linked journey, especially chart, lab, stock, and financial checks where relevant. Keep prior evidence linked to the new attempt. If no fix build is available, use the planned retest window for high-risk regression and documenting blockers. [Shared middleware](../src/common/) · [Existing test analysis](05-Existing-Test-Analysis.md)

## 10. Two-day execution schedule

Times are proposed local working hours for one QA engineer. Groups below are representative selections from the matrix. Repeated role permutations, broad boundary variation, and controlled concurrency are follow-up coverage unless capacity and fixtures permit them.

| Day and time | Work | Planned evidence or decision |
| --- | --- | --- |
| Day 1 · 09:30–10:15 | Confirm entry criteria, identify build, verify health and fixtures, start the existing automated baseline if authorized. | Environment record and baseline status. Escalate environment blockers. |
| Day 1 · 10:15–11:45 | Prioritize sign-in, profile, token rejection, one role allow/deny pair, and scoped access where policy is approved. Start with representative AUTH-02, AUTH-05–09 and AUTH-10–11 checks. | P0 access outcomes and policy blockers. |
| Day 1 · 12:00–13:00 | Patient create, read, edit and deactivate with PAT-001, PAT-005–007. Set up one care-team profile and availability fixture. | Patient and care-team state comparisons. |
| Day 1 · 14:00–15:30 | Book and reschedule a visit, exercise one conflict, create an EMR, and read the patient chart. | Traceable patient, doctor, appointment and EMR IDs. |
| Day 1 · 15:45–17:00 | Run one authorization or validation follow-up, prepare linked fixtures for Day 2, and triage evidence. | First-day coverage and remaining blockers. |
| Day 2 · 09:30–11:00 | Run catalog/order/collection/result, restock and dispense. Compare chart and stock persistence. | Lab transitions, stock reconciliation and clinical-link evidence. |
| Day 2 · 11:15–12:30 | Create invoice, record partial and final payment with approved calculations. Check notification creation and recipient scope using AUTH-12–14 selectively. | Financial snapshots and simulated notification evidence. |
| Day 2 · 13:30–14:30 | Run one refresh/logout path, lab-mode smoke in its isolated environment, and secondary browser smoke if available. | Lifecycle, configuration and browser observations. |
| Day 2 · 14:45–15:45 | Execute highest remaining boundaries or targeted retests. Run relevant regression if a fix build is available. | Reproduction or retest evidence and deferred coverage list. |
| Day 2 · 16:00–17:00 | Triage, reconcile evidence, summarize coverage against exit criteria, and assign owners to blocked and deferred items. | Inputs for a separate execution report and go/no-go recommendation. |
