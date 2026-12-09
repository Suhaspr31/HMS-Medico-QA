# HMS-Medico Complete Bug Investigation

## 1. Executive summary

The five investigation phases produced **13 distinct confirmed functional findings**. Confirmation applies to the layer exercised. The strongest evidence consists of real Chromium rendering with intercepted responses and isolated execution of actual controllers with synthetic model stubs. Scheduling, medication inventory, clinical history, and payment accuracy carry the greatest demonstrated workflow impact. HMS-05 and HMS-11 remain open and are excluded from the confirmed count.

## 2. Project and test environment

HMS-Medico is a Node.js and Express workspace backed by MongoDB through Mongoose. It uses Joi for selected request schemas and native browser JavaScript for the UI. Nine modules cover Authentication, Patients, Care Team, Appointments, EMR, Laboratory, Pharmacy, Billing, and Notifications. Local verification used Windows, Node.js, and headless Chromium where applicable. The Playwright project pins `@playwright/test` 1.58.2. [Project understanding](01-Project-Understanding.md) · [Module inventory](03-Module-Analysis.md) · [Package manifest](../package.json) · [Playwright configuration](../playwright.config.js)

## 3. Scope and objectives

The investigation examined request validation, calculation, rendering, navigation, state transitions, linked records, and persistence arguments. Authorization review compared router and controller responsibilities with documented or approved policy. The objective was to establish reproducible behavior using synthetic fixtures and report its effect at the tested layer. Production impact, external delivery, and Atlas persistence were outside the test scope. [Master QA plan](05-Master-QA-Test-Plan.md) · [Initial risk assessment](06-Initial-Risk-Assessment.md)

## 4. Methodology and safety controls

- Source inspection traced frontend callers, routes, middleware, validators, controllers, models, and response handling. Source observations were tested in isolation where possible.
- Isolated execution used actual JavaScript functions, installed Joi schemas, synthetic inputs, response captures, and mocked model operations. Recorded controller status codes describe stubbed responses. Values supplied to a save stub establish write intent.
- Browser sessions served assets from disk and intercepted API calls before navigation. The Playwright harness fulfills recognized requests in memory and aborts unexpected requests. Browser output establishes rendering and interactions with the supplied fixtures.
- No real patient data, accounts, credentials, Atlas records, or external application endpoints were used for the defect reproductions. No live state-changing requests or database operations were performed. The Node regression suite separately used its own loopback test servers with database connectivity and seeding disabled. [Browser fixture](../browser-tests/fixtures.js) · [Automated suite review](06-Automated-Test-Suite-Review.md)

## 5. Investigation timeline

| Phase | Work and evidence |
| --- | --- |
| 1 · Reconnaissance | Mapped the stack, modules, startup, roles, and request path. Identified initial candidate behavior and ran small in-memory source probes. |
| 2 · Isolated verification | Reproduced HMS-01 through HMS-04 with controller, model, and browser-function stubs. |
| 3 · Browser verification | Intercepted real Chromium navigation and API traffic. Reproduced HMS-02 and HMS-03 page labels. Confirmed the frontend sends both Care Team query parameters for HMS-04. Correct synthetic page slices in this browser run left the controller skip defect to the Phase 2 evidence. |
| 4 · Additional verification | Reproduced HMS-06 through HMS-10 through validation, the actual controllers, and synthetic model or failure stubs. Retained HMS-05 and HMS-11 for policy clarification. |
| 5 · Deep edge cases | Reproduced HMS-13 through HMS-15 with synthetic appointments, an in-memory invoice, and an independent-document stock ledger stub. |
| Expanded Playwright work | Reproduced HMS-12 with a delayed synthetic 503 after closing a patient detail dialog and navigating away. The suite records it as an expected failing assertion. |

## 6. Confirmed findings inventory

**13 confirmed:** HMS-01, HMS-02, HMS-03, HMS-04, HMS-06, HMS-07, HMS-08, HMS-09, HMS-10, HMS-12, HMS-13, HMS-14, and HMS-15. HMS-03 is counted once for the patient pagination workflow, with both the controller offset and UI label verified. HMS-05 and HMS-11 are considered separately in section 8.

## 7. Detailed evidence

Severity is included where previously assessed. Confidence describes the strength of the evidence at the named layer.

### HMS-01 — Invoice line amounts ignore quantity · Billing

- **Reproduction:** Call `createInvoice()` with a single line at ₹100, tax ₹20, and discount ₹10. Repeat with quantities 1, 2, and 3. Capture `Invoice.create()` arguments and the controller response.
- **Expected:** Line amount and subtotal of ₹100, ₹200, and ₹300 respectively, with totals and initial balances of ₹110, ₹210, and ₹310.
- **Actual:** All three returned 201 with line amount and subtotal ₹100, and total and balance ₹110. A ₹40 payment on the quantity-3 fixture left ₹70 instead of ₹270.
- **Impact and verification:** Multi-unit charges and balances are understated. High impact and high controller-level confidence. Live persistence and HTTP were not exercised. [`buildItems()`, `createInvoice()`, `recalcInvoice()`](../src/modules/billing/controllers/billingController.js#L5-L68) · [Invoice line contract](../src/modules/billing/models/Invoice.js#L10)

### HMS-02 — Billing list shows balance in the Total column · Billing UI

- **Reproduction:** Render a synthetic partial invoice with `totalAmount: 300` and `balance: 100`.
- **Expected:** Total ₹300.00 and Balance ₹100.00.
- **Actual:** Both list columns displayed ₹100.00 in Chromium. The isolated patient-chart renderer showed ₹300.00 and Balance ₹100.00 for the same fixture.
- **Impact and verification:** Users can misread the original charge. Medium impact and high browser confidence with an intercepted response. The chart comparison was isolated rendering. [Billing columns](../public/app.js#L45) · [Chart output](../public/workspace.js#L103)

### HMS-03 — Pagination skips active patients and mislabels pages · Patients

- **Reproduction:** Use 25 active synthetic patients, P01–P25 in descending timestamp order, with a page size of 10. Exercise pages 1–3.
- **Expected:** P01–P10, P11–P20, and P21–P25, labeled Page 1, 2, and 3.
- **Actual:** The isolated controller produced offsets 0, 11, and 22. It returned P01–P10, P12–P21, and P23–P25, omitting P11 and P22 with zero duplicates. Chromium requested pages 1–3 and labeled them Page 0, 1, and 2. With correct contiguous mocked slices, Chromium rendered all 25 supplied IDs.
- **Impact and verification:** Directory browsing can hide active patients and misstate the current page. High impact and high confidence at the controller and browser layers tested. Live integration was not exercised. [`getPatients()`](../src/modules/patients/controllers/patientController.js#L15-L45) · [`renderList()`](../public/app.js#L165-L187)

### HMS-04 — Department filtering overwrites specialization · Care Team

- **Reproduction:** Use D1 Cardiology/Echo, D2 Cardiology/General, D3 Outpatient/Echo, and D4 Outpatient/Cardiology. Apply department Cardiology and specialization Echo.
- **Expected:** Both filters are retained and the combined query returns D1. Department alone returns D1 and D2.
- **Actual:** The real controller constructed `specialization: "Cardiology"` with no department predicate for both department-containing cases, yielding D4 in the stub. Specialization-only Echo returned D1 and D3. Chromium captured both expected parameters for the combined filter.
- **Impact and verification:** Searches can omit intended staff or include unrelated staff. Medium impact and high controller-level confidence. The browser establishes query serialization. Live results remain unverified. [`getDoctors()`](../src/modules/doctors/controllers/doctorController.js#L15-L47) · [Frontend query construction](../public/app.js#L165-L181)

### HMS-06 — Reversed appointment intervals are accepted · Appointments

- **Reproduction:** Validate a synthetic slot with start `12:00` and end `11:00` using both schemas. Call the booking handler with no competing slot.
- **Expected:** Reject an end time earlier than its start.
- **Actual:** Both schemas accepted the input, and the booking handler returned 201.
- **Impact and verification:** An invalid interval can enter the schedule. High confidence for the schemas and stubbed booking. The rescheduling handler and actual persistence were not executed for this input. Adjacent and zero-duration slot policy remain open. [Booking and rescheduling schemas](../src/modules/appointments/validators/appointmentValidator.js#L3-L20) · [`bookAppointment()`](../src/modules/appointments/controllers/appointmentController.js#L13-L68)

### HMS-07 — Adding a prescription replaces the list · EMR

- **Reproduction:** Start with synthetic prescription A on a visit and call `addPrescription()` with B.
- **Expected:** The Add prescription operation retains A and adds B.
- **Actual:** The mock save received only B.
- **Impact and verification:** Adding medication can remove prior visit prescription history. High controller-level confidence. A real document update was not performed. [`addPrescription()`](../src/modules/emr/controllers/emrController.js#L81-L96) · [Add action](../public/app.js#L254)

### HMS-08 — Result entry leaves an eligible order incomplete · Laboratory

- **Reproduction:** Submit a synthetic result for a `sample_collected` order and then invoke the cancellation handler against the same stub.
- **Expected:** Result entry completes the order, as described by the handler comment, and the completed-order cancellation guard applies.
- **Actual:** Result entry returned 200 and saved the result and date while leaving `sample_collected`. Subsequent cancellation returned 200 and retained the result on the cancelled fixture.
- **Impact and verification:** Result-bearing orders can retain a pre-completion label and be cancelled. High controller-level confidence. Live queue behavior and amendment policy were not verified. [`enterResult()` and `cancelOrder()`](../src/modules/lab/controllers/labController.js#L114-L147)

### HMS-09 — Failed dispensing leaves deductions without history · Pharmacy

- **Reproduction:** Start stock at 10 and 8, request 2 and 3, and inject a failure on the second stock save or on dispense history creation.
- **Expected:** Failed operations leave inventory and dispense history consistent.
- **Actual:** Failure on the second save left mock stock 8 and 8. Failure creating history left 8 and 5. Neither path created a history row. The all-success control ended at 8 and 5 with one history row.
- **Impact and verification:** Stock can be reduced without a reconciliable dispense record. High confidence for the tested controller and injected failures. Real driver failure and recovery behavior remain unverified. [`dispenseDrugs()`](../src/modules/pharmacy/controllers/pharmacyController.js#L93-L145)

### HMS-10 — A string restock quantity inflates inventory · Pharmacy

- **Reproduction:** Start with stock 10. Apply quantity `"2"` through the installed Joi schema and middleware, then call `addStock()` with an in-memory Mongoose Drug and stubbed save.
- **Expected:** Accepted input should add 2 and produce 12. A strict numeric policy could instead reject the string.
- **Actual:** Joi converted the string to number 2, but the middleware passed the original string. The handler returned 200 and the save stub saw 102. Numeric quantity 2 returned 200 and produced 12.
- **Impact and verification:** Accepted input can substantially overstate stock. High confidence across schema, middleware, controller, and model casting. No database write was performed. [`addStockSchema`](../src/modules/pharmacy/validators/pharmacyValidator.js#L14-L16) · [`validate()`](../src/common/middleware/validate.js#L4-L13) · [`addStock()`](../src/modules/pharmacy/controllers/pharmacyController.js#L57-L74)

### HMS-12 — Stale patient detail error appears on the next page · Shared record-details UI

- **Reproduction:** In Chromium, hold the synthetic patient-detail response, close the dialog, navigate to Care Team, and release a 503 containing `Fixture patient details unavailable.`.
- **Expected:** The Care Team page remains visible without an error from the closed patient dialog.
- **Actual:** Care Team remained visible, and the stale toast appeared after the delayed response was processed. The test expected hidden and observed visible.
- **Impact and verification:** A working page appears to have failed. Low severity and browser-confirmed with a synthetic response. The stale error path remains an intentional expected failure in Playwright. [`viewRecord()`](../public/app.js#L261-L276) · [HMS-12 scenario](../browser-tests/workflows.spec.js#L210-L241)

### HMS-13 — Restoring an appointment reintroduces a conflict · Appointments

- **Reproduction:** Stub a cancelled D appointment A at 10:00–10:30 and a scheduled D appointment B at 10:15–10:45 on the same date. Set A to `scheduled` through `updateStatus()`.
- **Expected:** Preserve the same-doctor non-overlap rule used by booking and rescheduling.
- **Actual:** The booking control returned 409. The status handler returned 200, made zero conflict queries, called the mock save once, and left both records scheduled. The unique index uses exact start keys, which differ in this fixture.
- **Impact and verification:** A doctor can have overlapping scheduled visits. Previously assessed High severity and high controller-level confidence. Runtime index and live persistence behavior were not exercised. [Booking conflict check](../src/modules/appointments/controllers/appointmentController.js#L26-L38) · [`updateStatus()`](../src/modules/appointments/controllers/appointmentController.js#L184-L202) · [Index](../src/modules/appointments/models/Appointment.js#L38-L41)

### HMS-14 — Exact final payment is rejected after rounding drift · Billing

- **Reproduction:** Start with an in-memory invoice for ₹0.30. Submit ₹0.10 then ₹0.20 through the actual payment handler with saves stubbed. Both amounts passed Joi.
- **Expected:** Both payments succeed and the balance reaches zero with status `paid`.
- **Actual:** The first returned 200 and left `0.19999999999999998`. The second returned 400 with `Payment exceeds balance. Balance due: 0.19999999999999998`. The invoice stayed `partial` with one recorded payment.
- **Impact and verification:** An exact remaining payment can be blocked. Previously assessed Medium severity and high confidence at controller and in-memory model levels. The test supplied the initial total independently of HMS-01. [`recalcInvoice()`](../src/modules/billing/controllers/billingController.js#L23-L35) · [`recordPayment()`](../src/modules/billing/controllers/billingController.js#L104-L137)

### HMS-15 — Duplicate drug lines bypass aggregate stock checks · Pharmacy

- **Reproduction:** Start one synthetic drug at stock 5. Submit two lines for that same drug, each quantity 3. Joi accepted both lines. Each model lookup returned an independent snapshot, and each successful save copied that snapshot’s stock to the in-memory ledger.
- **Expected:** The aggregate request for 6 exceeds stock 5. Reject with stock and history unchanged.
- **Actual:** The handler returned 201, and dispense history represented 6 units. The simulated ledger ended at 2. Every mocked operation succeeded.
- **Impact and verification:** Recorded dispensing can exceed available stock while the ledger understates the deduction. Previously assessed High severity and high confidence in the tested controller and stub behavior. The final value **2** depends on independent mocked document snapshots and last-write behavior in the ledger. Actual Mongoose/MongoDB persistence is unverified. This is distinct from HMS-09’s failed-write path. [`dispenseSchema`](../src/modules/pharmacy/validators/pharmacyValidator.js#L18-L25) · [`dispenseDrugs()`](../src/modules/pharmacy/controllers/pharmacyController.js#L93-L145)

## 8. Unconfirmed candidates and policy questions

| Topic | Evidence and remaining decision |
| --- | --- |
| **HMS-05 · Clinical record scope** | Authenticated EMR reads use request criteria. The intended ownership and care-team policy is unconfirmed, and no cross-user access was executed. This remains a defensive access-policy review item. [Routes](../src/modules/emr/routes/emrRoutes.js#L9-L20) · [Controller](../src/modules/emr/controllers/emrController.js#L21-L63) |
| **HMS-11 · Notification simulation** | The sender intentionally simulates delivery. The UI displays the returned sent/failed state. Clarify whether training and production need distinct wording and delivery states. No real provider was exercised. [Sender](../src/modules/notifications/utils/sender.js) · [Notification list](../public/app.js#L46) |
| Scheduling and concurrency | Confirm clinic timezone, adjacent appointments, minimum duration, permitted restoration, and overlap rules for simultaneous operations. |
| Billing and retries | Clarify payment reference semantics, allowed precision, discounts above charges, credits, and approved cancellation transitions. Two synthetic payments with the same reference were accepted, and a discount above the subtotal produced a negative total. Neither establishes a policy defect by itself. |
| Clinical links and lab amendments | Confirm which links must refer to active matching records, whether an embedded EMR lab entry should create a separate lab order, and how result amendments and whitespace-only results should be handled. |
| Inventory and notification retries | Separate-request idempotency, concurrency, and partial-failure recovery remain unverified. The isolated duplicate-line case in HMS-15 establishes a single-request defect. |

## 9. Negative tests and working controls

- Ordinary overlapping booking returned 409. Rescheduling a cancelled fixture returned 400.
- Zero and negative payments, and payments above a ₹20 balance including ₹25, were rejected with 400.
- For stock 5, a single dispense quantity 5 succeeded and left zero in the stub. Quantity 6 returned 400 without changing stock or history. Joi rejected zero, negative, and fractional quantities.
- Cancellation of a completed lab order and result entry for a cancelled order returned 400. Joi rejected a missing result and an empty string.
- Missing, invalid, and expired synthetic bearer tokens returned 401. The valid synthetic token reached the next middleware. Repeated mark-read calls left `isRead: true`. A retry on an already sent notification returned 400 without invoking the sender stub.

## 10. Playwright automation coverage

The expanded suite covers signed-out navigation, refresh rejection, form validation feedback, partial chart availability, and late responses after navigation. It also checks patient edit refresh, Care Team empty filters, booking and rescheduling inputs, prescription routing, lab role controls, dispensing and inventory views, rejected payments, and notification read-state controls. All browser data is synthetic. A successful browser assertion establishes UI behavior against the supplied fixture.

The reported local results were **14 passing assertions and one expected failure (HMS-12)**, with zero unexpected failures or skips. HMS-12’s assertion actually failed and remains recorded as such. The original Node suite separately reported **33/33 passing**. [Base browser cases](../browser-tests/workspace.spec.js) · [Expanded browser cases](../browser-tests/workflows.spec.js) · [Expected failure](../browser-tests/workflows.spec.js#L239-L240) · [Node test inventory](06-Automated-Test-Suite-Review.md)

## 11. GitHub Actions configuration and outcome

The workflow runs separate Node and browser jobs for pushes and PRs to `main`. Both install lockfile dependencies, and neither provisions a database. The browser job uses the locked Playwright CLI, runs the intercepted browser suite, and uploads HTML, JSON, and available evidence. The browser runner was pinned to `ubuntu-22.04` after an earlier browser installation failure on the default runner. The subsequent GitHub Actions run **was reported by the requester as passing both jobs and uploading one artifact**. This consolidation relied on that reported outcome and did not fetch the remote run. CI validates test execution and artifact handling within its synthetic test environment. [Workflow](../.github/workflows/ci.yml)

## 12. Testing limitations

No live application API, external delivery provider, or MongoDB persistence was verified for the defect cases. Browser evidence uses intercepted responses. Stubbed writes and returned payloads show application behavior at the boundary of persistence, with HMS-15 requiring particular care when interpreting the simulated ledger. Test results are tied to the fixtures, layers, and runs described. A reproduced functional defect does not establish exploitation, production occurrence, or patient impact.

## 13. Overall summary and remediation priorities

| Priority | Recommended work |
| --- | --- |
| First · Inventory and clinical integrity | Preserve the controlled regressions for HMS-15, HMS-09, HMS-10, HMS-13, HMS-07, HMS-08, and HMS-06. Enforce aggregate inventory rules, consistent stock/history writes, schedule conflict checks, and agreed clinical transitions. |
| Next · Financial accuracy | Correct HMS-01 and HMS-14 independently. Assert line totals and exact final payments using the approved currency precision. Keep HMS-02 as a separate browser display regression. |
| Next · Directory and navigation | Verify contiguous patient page IDs and labels for HMS-03, combined Care Team filters for HMS-04, and absence of a stale toast for HMS-12. Review the expected-failure annotation once the defect is fixed and verified. |
| Follow-up · Policy and integration | Resolve the open authorization, notification, and lifecycle policies. Run persistence and recovery checks only after a disposable database and synthetic fixtures are explicitly isolated from existing data. |
