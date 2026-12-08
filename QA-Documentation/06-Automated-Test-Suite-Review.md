# Automated Test Suite Review

## Verified findings

- **Framework and command.** The suite uses Node.js's built-in `node:test` runner and `node:assert/strict`. `npm test` invokes `node --test test/*.test.js`. CI uses Node 20 on Ubuntu, checks `src/server.js` syntax, and runs the suite. No MongoDB service or numeric coverage gate is declared. [Manifest](../package.json) · [CI workflow](../.github/workflows/ci.yml)
- **Inventory.** There are two files, with **33 planned test cases by source count**. `frontend.test.js` defines 20 individually declared cases and generates 10 additional form/schema cases from a loop. `operations.test.js` defines three cases. The earlier test analysis remains useful for its coverage descriptions. A count of top-level `test()` calls misses the generated cases. [Frontend suite](../test/frontend.test.js) · [Generated cases](../test/frontend.test.js#L221-L263) · [Operations suite](../test/operations.test.js) · [Earlier analysis](05-Existing-Test-Analysis.md)

### Module coverage and gaps

| Module | Automated assertions present | Important gaps |
| --- | --- | --- |
| Authentication | Bearer rejection, a patient-route role denial, lab bootstrap, service-status protection, and signed-out navigation. Tests sign their own synthetic tokens. | Registration, login and password verification, refresh, logout, recovery, expiry and invalid signature fixtures, and comprehensive role and record-level checks. |
| Patients | HTTP request validation and role denial, directory and chart UI behavior, and create-form schema checks. | Successful CRUD with persistence, deactivation, pagination correctness, and approved record visibility. |
| Doctors | Form/schema, UI route wiring, and stubbed directory rendering. | Persisted profile edits and deactivation, availability rules, and directory filters. |
| Appointments | Form/schema, UI route wiring and rendering, and queue behavior. | Live booking and rescheduling, overlap rules, cancellation/state changes, and simultaneous bookings. |
| EMR | Form/schema, UI route wiring, and chart rendering and actions. | Persisted visit history and access scope, prescription changes, and lab-order linkage. |
| Laboratory | Catalog and order form/schema checks plus UI wiring and rendering. | Live order, collection, result and cancellation transitions, and result persistence. |
| Pharmacy | Drug and dispense form/schema checks plus UI wiring and rendering. | Stock and dispense reconciliation, insufficient stock, retries and partial writes. |
| Billing | Invoice form/schema checks plus UI wiring and rendering. | Invoice arithmetic, balances, payment state, cancellation, and concurrent updates. |
| Notifications | Send form/schema, UI wiring, and mock-backed data views. | Recipient authorization, mark-read persistence, and delivery failure/retry. |

The frontend route inventory checks **51 business-route bindings** by comparing route source with UI actions. It does not execute all 51 backend workflows. The operations suite checks disconnected readiness, request IDs, validation error shapes, error redaction, cast errors, and the shape of demo-reset writes. No real browser or live MongoDB workflow is provisioned by the suite. [Route mapping](../test/frontend.test.js#L282-L374) · [Operations assertions](../test/operations.test.js#L19-L76)

### Setup, data safety, and repeatability

- Both suites import `src/app.js` and start HTTP on loopback with dynamically assigned ports. They bypass the normal `src/server.js` startup. Frontend tests use fresh Node VM contexts with simulated DOM, storage, and fetch. Test JWTs and form records are synthetic. The lab scenario imports a separate app instance, and server teardown is registered or performed in `finally`. [Frontend setup](../test/frontend.test.js#L1-L27) · [VM harness](../test/frontend.test.js#L88-L139) · [Lab teardown](../test/frontend.test.js#L194-L219) · [Operations setup](../test/operations.test.js#L19-L43)
- Under a clean environment, the tests are designed to run without a real MongoDB connection or persistent data writes. Requests that POST patient data use invalid input or a denied role. Tests that call `seedDemoData()` and `resetDemoData()` replace model `bulkWrite` calls with in-memory capture and restore them in `finally`. Those assertions inspect the operations the code would issue. [Patient validation requests](../test/frontend.test.js#L62-L86) · [Seed stubs](../test/frontend.test.js#L429-L454) · [Reset stubs](../test/operations.test.js#L58-L76)
- **Environment caveat.** Operations explicitly clears `LAZY_DB` and `VERCEL` before importing the app. Frontend setup sets `JWT_SECRET` and `LAB_MODE` but does not clear the lazy-connect flags. With either lazy-connect condition enabled and a usable `MONGODB_URI`, frontend API requests can open a database connection before route checks. If demo seeding is enabled and the seed condition is met, connection startup can write demo records. The default local startup path is bypassed, but inherited environment variables still matter. [Frontend setup](../test/frontend.test.js#L18-L24) · [Lazy API connection](../src/app.js#L82-L93) · [Conditional seeding](../src/config/db.js#L8-L34)
- **Isolation limits.** Dynamic ports, fresh VMs, and restored model stubs help repeatability. The frontend HTTP cases share an app instance and its middleware state. Tests also change process environment variables. The direct error-redaction assertion depends on ambient `NODE_ENV` because development mode returns the original error message. These dependencies should be controlled before relying on repeat runs. [Frontend setup](../test/frontend.test.js#L9-L27) · [Rate limiter](../src/app.js#L49-L57) · [Redaction assertion](../test/operations.test.js#L45-L56) · [Error handler](../src/common/middleware/errorHandler.js#L12-L23)

## Recommendations

1. Run the baseline in a clean local process with `LAZY_DB` and `VERCEL` unset, `MONGODB_URI` absent, `SEED_DEMO=false`, and `NODE_ENV=test`. No database service is needed for that baseline. Keep the project's QA MongoDB separate for later integration checks.
2. Prioritize approved role and ownership checks, followed by a synthetic patient-to-billing journey with live persistence in an isolated database. Reuse the existing manual plans. [Authentication review](04-Authentication-and-Authorization-Review.md) · [Patient cases](03-Patient-API-Test-Cases.md) · [Master plan](05-Master-QA-Test-Plan.md)
3. Verify repeatability with two clean runs of the same build and compare test counts and outcomes. Record any environment-specific failures before depending on the suite as a release signal.

## Untested assumptions

This was a static inspection. No tests, requests, or database operations were executed. Pass/fail results, runtime test count, line coverage, Windows behavior of the npm glob, and repeat-run stability remain unverified. The expected data safety depends on the clean environment described above.
