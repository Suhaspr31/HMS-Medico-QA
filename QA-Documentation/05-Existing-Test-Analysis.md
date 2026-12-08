# Existing test analysis

The test suite was read statically. Test results and coverage percentages are unknown.

## Execution and setup

`npm test` resolves to `node --test test/*.test.js`. The two files use Node's built-in test runner and strict assertions. The CI definition selects Node 20 on Ubuntu, installs dependencies, runs a syntax check of `src/server.js`, then runs the npm test script. There is no separate runner or coverage configuration in the supplied inventory. Shell and Node compatibility for the npm glob on the supplied Windows environment remains unverified.

Tests import the Express app and use loopback HTTP on dynamically allocated ports. They avoid the normal `src/server.js` startup and assert behavior with a disconnected database. Some requests use test-signed tokens and one isolated app import turns on training mode. Browser checks use a Node VM with a stubbed DOM/storage/request behavior rather than a real browser. Fixture checks replace Mongoose model `bulkWrite` functions temporarily and restore them afterward. No live test MongoDB provisioning is declared.

## What assertions exist

| File | Assertions and boundaries |
|---|---|
| `frontend.test.js` | Static shell, asset types, script load order and no rate-limit headers for static assets. Protected API denial, JSON not-found and health. Body validation plus an authorization denial. Guest dashboard/nav and no protected fetch when signed out. Escaping returned markup and chart content. Training bootstrap, injected administrator identity and contrast with normal mode. Ten create forms serialize payloads accepted by their real Joi schemas. Service status requires authentication, has nine entries, reports offline with disconnected DB and omits an admin module. Route mapping asserts 51 business-route bindings in the UI. Ten data views render stubbed rows/actions. Record picker submits linked ID with display name, patient links preserve supported filters, chart renders sections and next-step controls, field errors focus the first invalid input, dirty dialog protects unsaved edits and queues distinguish empty from unavailable. Mocked seed writes assert unique fixture IDs and relationships. |
| `operations.test.js` | Disconnected readiness returns 503, invalid payload reports field paths and request ID, malformed JSON maps to 400, distinct requests get distinct IDs. Direct error-handler test checks hidden connection details on unexpected errors and cast-error status. Mocked demo reset checks ten model writes, stable fixture IDs, replacement/upsert behavior and restoration of baseline fields. |

## Coverage gaps

The route-binding test shows that the interface references operations. The forms test covers sample inputs. Neither establishes successful persistence or complete business workflows. Missing or unverified areas include a full role and ownership matrix, account lifecycle, real DB CRUD and indexes, appointment race behavior, result transitions, dispensing and partial failures, invoice arithmetic and payment concurrency, notification retries with a failing sender, real browser layout/accessibility, and rate-limit or DB outage behavior across a full session. No execution or coverage measurement was performed.
