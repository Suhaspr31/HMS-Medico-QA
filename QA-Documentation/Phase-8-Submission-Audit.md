# HMS-Medico Phase 8 — Submission Audit

## Selected findings

| Finding | Evidence level and claim check | Selection rationale |
|---|---|---|
| HMS-10 | Joi accepts the numeric string, shared middleware leaves the original body in place, and the isolated controller produced 102 on a hydrated document from stock 10 and input "2". Save was mocked. [Middleware](../src/common/middleware/validate.js#L4) · [Controller](../src/modules/pharmacy/controllers/pharmacyController.js#L57) | Exact, repeatable inventory arithmetic with an unambiguous expected value of 12. |
| HMS-01 | Quantity 3 at ₹100 yielded a ₹100 subtotal in isolated controller execution. The same value reached mocked invoice creation and was returned in the response. The model documents multiplication. [Controller](../src/modules/billing/controllers/billingController.js#L5) · [Invoice model](../src/modules/billing/models/Invoice.js) | Clear financial consequence and a simple reproduction with no rounding or policy dependency. |
| HMS-07 | The additive action assigned a new one-element array. With A present and B added, the mocked save saw only B. [Controller](../src/modules/emr/controllers/emrController.js#L81) | Existing prescription data is removed from the proposed saved list during an explicitly additive operation. |
| HMS-13 | Earlier isolated overlapping-slot control returned 409 on booking. Restoration returned 200 and called a mocked save without a conflict lookup. Phase 7 independently confirmed that the status path made zero conflict lookups. [Fixture and controls](Complete-Bug-Investigation.md#hms-13--restoring-an-appointment-reintroduces-a-conflict--appointments) · [Booking guard](../src/modules/appointments/controllers/appointmentController.js#L26) · [Status handler](../src/modules/appointments/controllers/appointmentController.js#L184) | Existing conflict rules establish the expected behavior, and the bypass affects scheduling independently of invalid-interval acceptance. |
| HMS-40 | Chromium captured an intercepted patient update after clearing Peanuts. The payload omitted allergies. The serializer skips blank controls, the schema accepts an empty allergy array, and the update passes the body to Mongoose. The mocked response and screenshot do not establish database state. [Serializer](../public/app.js#L220) · [Schema](../src/modules/patients/validators/patientValidator.js#L24) · [Update](../src/modules/patients/controllers/patientController.js#L56) · [Screenshot](../.tmp/phase7-targeted/HMS-40-cleared.png) | Direct evidence from the normal editing workflow, with a distinct patient-data impact. Replaces HMS-09 in the short submission. |

Each report claim was checked against the linked source and the recorded reproduction. The report describes observable fixture results and their immediate impact. Severity labels were omitted because clinical outcomes, deployment exposure, and real persistence were outside the verification scope.

## Other candidates and evidence

| Candidates | Evidence and reason for exclusion |
|---|---|
| HMS-02, HMS-12 | Browser-confirmed with synthetic data. Misleading display and stale feedback are narrower than the selected findings. HMS-12 remains an expected failing assertion. |
| HMS-03 | Browser-confirmed mislabeling plus isolated controller offsets that omit IDs. Strong patient-directory alternate. HMS-40 shows a direct failure in a patient-record edit. |
| HMS-04 | Controller reproduction of filter replacement. Browser evidence shows both parameters are sent, so it does not establish backend filtering on its own. Narrower impact. |
| HMS-06 | Isolated reversed-interval acceptance. HMS-13 had a stronger positive/negative comparison and was selected for scheduling. |
| HMS-08 | Isolated result entry leaves an otherwise eligible order incomplete. Distinct from HMS-29, with less direct evidence of user-visible impact than the selected workflows. |
| HMS-09 | Strong isolated partial-write reproduction. A pending stock assignment precedes a forced history error. Its persisted impact depends on failure after stock writes. HMS-40 adds independent browser evidence and breadth. |
| HMS-14 | Isolated exact-payment rejection after floating-point drift. Clear arithmetic defect with a narrower trigger than HMS-01. |
| HMS-15 | Two hydrated Mongoose documents for the same drug generated separate pending stock assignments, and history creation was mocked. This demonstrates the aggregate-check problem and generated write shape. Final database stock was unverified. |
| HMS-19, HMS-23, HMS-28 | Browser-confirmed controls offered for operations restricted by source guards. These are UI affordance defects. No bypass or forbidden mutation was verified. |
| HMS-29 | Controller accepted a result while the order was still ordered. Required collection sequence and whether an external collection workflow may legitimately precede entry remain unresolved. |
| HMS-34 | Negative stock passed in-memory Mongoose document validation. No database update was executed. |
| HMS-44, HMS-45 | Joi accepted a malformed SMS recipient. Separately, a mocked create received the original recipient ID after Joi trimmed it. No provider delivery or database visibility outcome was verified. |
| HMS-05, HMS-11, HMS-16–18, HMS-20–21, HMS-38, HMS-42 | Source observations or policy-dependent candidates covering ownership, simulated delivery, sessions, provisioning, recovery, or association integrity. The available evidence does not establish the applicable policy and resulting defect together. |
| HMS-22, HMS-24–27, HMS-30–33, HMS-35–37, HMS-39, HMS-41, HMS-43, HMS-46–49 | No independently traceable ID-to-result record for these numbers was available in the repository evidence or visible investigation results reviewed for this audit. Excluded without assigning titles, outcomes, or severity. |

The [comprehensive investigation](Complete-Bug-Investigation.md), [Phase 7 regression](Phase-7-Final-Regression.md), [initial risk assessment](06-Initial-Risk-Assessment.md), and [role matrix](04-Role-Permission-Matrix.md) supply the evidence and policy context. An unverified ID is not evidence of a clean workflow.

## Submission checks and limits

- **233 words.** Counted nonempty whitespace-separated tokens in the entire UTF-8 Markdown file, including heading markers, labels, and the standalone heading dashes. Reproduce with `node -e "console.log(require('node:fs').readFileSync('report.md','utf8').trim().split(/\s+/u).length)"`.
- Phase 7 ran 14 ordinary browser passes and one expected failure. Two server-free Node tests passed. The remaining 31 Node tests were not rerun locally in Phase 7 because the complete suite starts loopback Express listeners.
- Evidence is limited to synthetic browser, controller, schema, and model checks. No real database writes, provider delivery, live API calls, Atlas access, or production verification are claimed.
- This audit and the submission report are the only Phase 8 file changes. The submission screenshot remains to be captured from the Codex output.
