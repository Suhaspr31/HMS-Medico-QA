# Investigation of 11 Automated Test Failures

## Failure summary

The supplied Windows `npm test` run reported **33 tests, 22 passed, and 11 failed**. Static inspection explains the reported failures as two test defects. The homepage test expects uppercase copy while the current HTML uses sentence case. The ten generated form tests share a Windows-incompatible dynamic import. No application defect is established by these failures. The suite was not rerun, and no database operations were performed for this investigation.

| Reported failures | Classification | Evidence |
| --- | --- | --- |
| 1 signed-out homepage assertion | Test assertion mismatch, independent of OS | The case-sensitive regex expects `HOSPITAL WORKSPACE`. Both the current brand and heading render `Hospital workspace`. [Assertion](../test/frontend.test.js#L141-L151) · [Brand](../public/app.js#L88) · [Heading](../public/app.js#L101) |
| 10 generated form-validator cases | Test infrastructure defect triggered by Windows path syntax | The shared test converts a valid file URL to a native path immediately before passing it to ESM `import()`. The reported loader error identifies the drive letter as scheme `c:`. [Shared test](../test/frontend.test.js#L221-L263) |

## Signed-out homepage assertion

The harness loads `workspace.js` and `app.js` as source, evaluates them in a Node VM with stubbed DOM and browser services, and returns the HTML assigned to the root element. At line 143 the test matches raw `innerHTML` using `/HOSPITAL WORKSPACE/` without the case-insensitive flag. It throws before the later assertions for absence of a login form, the greeting, the sign-in hint, and null session state. The test checks raw markup, so CSS rendering and operating system locale cannot make the case-sensitive assertion match. [Harness](../test/frontend.test.js#L88-L139) · [Test](../test/frontend.test.js#L141-L151) · [Signed-out dashboard](../public/app.js#L124-L131)

**Conclusion.** The assertion is out of sync with the current copy. The source provides no basis for requiring uppercase text. The smallest proposed fix is to update the assertion in the test to `/Hospital workspace/`. If capitalization is intentionally outside the test contract, use `/Hospital workspace/i`. Keep the other signed-out assertions. A separate coverage limitation is that the stubbed fetch does not record calls, so the test title's “without requesting protected data” claim is not directly asserted by a call log. [Fetch stub](../test/frontend.test.js#L121-L130) · [Homepage assertions](../test/frontend.test.js#L141-L151)

## Generated form cases and Windows path handling

The frontend scripts are read with file URLs and evaluated together in the VM. The loop at lines 233–263 constructs synthetic control values for each form, invokes `serialize(configs[viewUnderTest].fields, parent(...))` in the VM, then dynamically imports the corresponding **backend Joi validator** in the surrounding Node test process. After import it selects the named export, normalizes the VM payload through JSON serialization, and checks that validation returns no error. The reported exception occurs at the import, before the schema validation assertion. It does not establish whether the payload is valid. [Frontend loading](../test/frontend.test.js#L88-L89) · [VM evaluation](../test/frontend.test.js#L132-L137) · [Generated test body](../test/frontend.test.js#L233-L263)

Each row shows one failure produced by the same body. Paths are relative to the repository root. [Schema map](../test/frontend.test.js#L221-L232)

| Form | Imported file | Export |
| --- | --- | --- |
| Patients | `src/modules/patients/validators/patientValidator.js` | `createPatientSchema` |
| Doctors | `src/modules/doctors/validators/doctorValidator.js` | `createDoctorSchema` |
| Appointments | `src/modules/appointments/validators/appointmentValidator.js` | `bookAppointmentSchema` |
| EMR | `src/modules/emr/validators/emrValidator.js` | `createRecordSchema` |
| Lab | `src/modules/lab/validators/labValidator.js` | `createOrderSchema` |
| Tests | `src/modules/lab/validators/labValidator.js` | `createTestSchema` |
| Pharmacy | `src/modules/pharmacy/validators/pharmacyValidator.js` | `createDrugSchema` |
| Dispenses | `src/modules/pharmacy/validators/pharmacyValidator.js` | `dispenseSchema` |
| Billing | `src/modules/billing/validators/billingValidator.js` | `createInvoiceSchema` |
| Notifications | `src/modules/notifications/validators/notificationValidator.js` | `sendNotificationSchema` |

**Root cause.** `new URL(relativeValidatorPath, import.meta.url)` correctly resolves the module as a `file:///C:/…/patientValidator.js` URL on Windows. `fileURLToPath()` then changes it into a Windows filesystem string such as `C:\…\patientValidator.js`. The dynamic ESM import treats that drive-letter prefix as the URL scheme `c:` and rejects it, matching the supplied `ERR_UNSUPPORTED_ESM_URL_SCHEME` error. Resolving the correct file and importing it using the correct specifier are separate steps. [Conversion and import](../test/frontend.test.js#L250-L257)

**Smallest proposed fix.** Pass the resolved file URL as a string and remove the now-unused `fileURLToPath` import. One change in the loop addresses all ten cases. No validator, browser code, or business logic needs to change. [Unused import after the proposed change](../test/frontend.test.js#L5) · [Import site](../test/frontend.test.js#L250-L257)

```js
const validators = await import(
  new URL(
    `../src/modules/${service}/validators/${validator}Validator.js`,
    import.meta.url,
  ).href
);
```

## Linux expectations

On Linux, `fileURLToPath()` produces a POSIX absolute path such as `/home/qa/repo/src/modules/…`. Node can resolve that as an absolute ESM path and there is no drive letter masquerading as a URL scheme. The ten generated cases should therefore reach their validation assertions on Linux, assuming dependencies and the source files are intact. The homepage assertion uses the same literal HTML and case-sensitive regex on Linux, so the mismatch remains. CI is configured for Ubuntu with Node 20. This is a source-based expectation, with no Linux run or CI result inspected. [Import site](../test/frontend.test.js#L250-L260) · [CI workflow](../.github/workflows/ci.yml)

## Environment and repeatability

| Setting | Impact and follow-up |
| --- | --- |
| Node, npm, OS and shell | Record exact versions, OS and invocation when comparing runs. The manifest accepts Node 18 or newer and uses a glob in the test command. The reported count shows discovery succeeded in this run. Glob handling across other Node and shell combinations is unverified. [Manifest](../package.json#L5-L18) |
| `LAZY_DB`, `VERCEL`, `MONGODB_URI`, `SEED_DEMO` | Operations clears the lazy-connect flags. Frontend setup leaves them inherited. Lazy mode can attempt a connection during API requests, and the seeding flag can allow writes if connected and eligible. For a later baseline, unset lazy-connect flags and the URI and keep seeding off. [Operations setup](../test/operations.test.js#L19-L25) · [Frontend setup](../test/frontend.test.js#L18-L24) · [Lazy connection](../src/app.js#L82-L93) · [Seeding](../src/config/db.js#L8-L34) |
| `NODE_ENV` | Development mode exposes the original server error and stack. The operations redaction assertion expects the non-development response. Use `NODE_ENV=test` for a controlled baseline. [Redaction test](../test/operations.test.js#L45-L56) · [Error handler](../src/common/middleware/errorHandler.js#L12-L23) |
| Auth settings and shared test state | The frontend suite sets its own `JWT_SECRET` and `LAB_MODE` before app import and imports a separate lab app. Its regular HTTP cases share a loopback listener and app middleware state. Preserve fresh process isolation when comparing runs. [Setup and teardown](../test/frontend.test.js#L9-L27) · [Lab test](../test/frontend.test.js#L194-L219) |

## Remaining uncertainties

- The exact Node and npm versions, shell, and inherited settings used in the supplied run are unknown.
- The ten schema assertions were not reached in the reported failure pattern. Their outcomes after the proposed fix need verification on Windows and Linux.
- Later assertions in the homepage case were not evaluated after the first failure. Confirm their results on rerun and clarify whether any formal UI requirement governs capitalization.
- No fixes were applied. No application behavior or repository file was changed apart from creating this requested report.
