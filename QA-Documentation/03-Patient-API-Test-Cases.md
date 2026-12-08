# Patient API Test Cases

## Scope and source

This plan reflects static source review. All cases are unexecuted. Results marked **characterization** describe behavior to observe or a policy to clarify, with no defect conclusion.

[Route definitions](../src/modules/patients/routes/patientRoutes.js) · [Controller](../src/modules/patients/controllers/patientController.js) · [Joi schemas](../src/modules/patients/validators/patientValidator.js) · [Mongoose model](../src/modules/patients/models/Patient.js) · [Authentication and role checks](../src/common/middleware/authMiddleware.js) · [Validation middleware](../src/common/middleware/validate.js) · [Error handler](../src/common/middleware/errorHandler.js) · [Express setup](../src/app.js)

## Endpoints and expected status codes

| Method and endpoint | Input | Required role | Success response | Route-specific errors |
| --- | --- | --- | --- | --- |
| `POST /api/patients` | Create JSON body | `admin`, `receptionist`, or `doctor` | **201**, `data.patient`, message `Patient created` | **400** invalid body or model validation, **403** role denied |
| `GET /api/patients` | Optional `search`, `page`, `limit` query parameters | Any authenticated role | **200**, `data.patients`, `results`, `total`, `page` | No dedicated query validation or query-specific 4xx contract |
| `GET /api/patients/:id` | Required patient ID in path | Any authenticated role | **200**, `data.patient` | **400** uncastable ID, **404** absent patient |
| `PUT /api/patients/:id` | Required patient ID and JSON object with fields to change | `admin`, `receptionist`, or `doctor` | **200**, updated `data.patient`, message `Patient updated` | **400** invalid body or uncastable ID, **403** role denied, **404** absent patient |
| `DELETE /api/patients/:id` | Required patient ID, no body needed | `admin` | **200**, message `Patient deleted` | **400** uncastable ID, **403** role denied, **404** absent patient |

All five endpoints use bearer authentication and can return **401**. The app-level limiter can return **429**. The JSON parser can return **400** before the router runs. The shared error handler maps duplicate-key errors to **409** if MongoDB reports one, and unexpected errors generally default to **500**. Lazy database connection failure has an explicit **503** path. The patient schema declares no unique email or phone index, so a repeated email or phone has no source-defined **409** expectation. Standard JSON errors carry `status: "error"` and `message`, with `fields` for Joi or model validation errors where supplied. The app assigns `X-Request-ID`, and the shared handler also includes its value in `requestId`. Rate-limit responses use their own body. [Express middleware](../src/app.js) · [Error handler](../src/common/middleware/errorHandler.js)

## Fields, validation, and boundaries

| Field | Create | Update | Rules and boundaries |
| --- | --- | --- | --- |
| `firstName`, `lastName` | Required | Optional | String, 2–50 characters inclusive. Model trims names. |
| `phone` | Required | Optional | Nonempty string. No phone format or length bound is declared. |
| `dateOfBirth` | Required | Optional | Joi date and Mongoose Date. No past-only or age bound is declared. |
| `gender` | Required | Optional | Exact values `male`, `female`, `other`. |
| `userId` | Optional | Optional | Nonempty string when supplied. The write handlers do not verify that the account exists. |
| `email` | Optional | Optional | Joi email format. Model trims and lowercases. |
| `bloodGroup` | Optional | Optional | Exact values `A+`, `A-`, `B+`, `B-`, `AB+`, `AB-`, `O+`, `O-`. |
| `address` | Optional | Optional | Object with optional string keys `street`, `city`, `state`, `zipCode`, `country`. Empty strings allowed. |
| `emergencyContact` | Optional | Optional | Object with optional string keys `name`, `relation`, `phone`. Empty strings allowed. |
| `allergies`, `chronicConditions` | Optional | Optional | Arrays of strings. No minimum or maximum item count is declared. |
| `insurance` | Optional | Optional | Object with optional `provider` and `policyNumber` strings that allow empty values, and optional date `validTill`. |
| `isActive`, `_id`, timestamps | Server-managed | Server-managed | Absent from Joi body schemas. Model defaults `isActive` to true and enables timestamps. |

List reads filter active patients and sort by descending `createdAt`. `search` is passed to MongoDB as a regular expression across first name, last name, email, and phone. The controller defaults page to 1 and limit to 10. It calculates the skip as `(page - 1) * (Number(limit) + 1)` and has no explicit page or limit bounds. Detail, update, and delete look up by ID without an active filter. Use a known existing 24-hex ID, a verified absent 24-hex ID, and an uncastable ID as separate fixtures. [List and ID queries](../src/modules/patients/controllers/patientController.js)

## Test setup and request notation

- Use an authorized isolated environment with synthetic data, a connected database, and `LAB_MODE=false` for role checks. Prepare a valid token for each role. Keep ordinary tests below the app rate limit.
- **Headers:** `R(role)` means `Accept: application/json` and `Authorization: Bearer <valid token for role>`. `J(role)` adds `Content-Type: application/json`. `R(any)` can be repeated with every account role. A stated replacement or omission applies only to that header.
- **Body:** “None” means no request body. `MIN` is the JSON below. “Override” means replace the named field while retaining the other fields. Generate separate fixture values when independently verifying persistence.
- **Fixtures:** `{activeId}` is an existing active synthetic patient. `{inactiveId}` is an inactive synthetic patient. `{absentId}` is a valid-format ID verified absent before the case. Use read-only database inspection for persistence assertions. Snapshot affected fields and counts before writes. Use direct API clients for auth cases so browser token refresh cannot mask responses.
- **Response checks:** Verify the status and JSON shape in each case. For errors from the shared handler, compare the body request ID with `X-Request-ID`. Verify rejected writes leave the relevant records and counts unchanged.

```json
{
  "firstName": "Avery",
  "lastName": "Sample",
  "phone": "5550100",
  "dateOfBirth": "1995-06-15",
  "gender": "other"
}
```

## Test cases

| ID | Preconditions | Method | Endpoint | Headers | Request body | Steps | Expected result |
| --- | --- | --- | --- | --- | --- | --- | --- |
| PAT-001 | Admin token, fresh fixture | POST | /api/patients | J(admin) | MIN | Submit and read back by returned ID. Inspect the stored document. | 201, matching patient, one inserted document, active true, timestamps present, and response omits __v. |
| PAT-002 | Fresh fixture for each allowed role | POST | /api/patients | J(doctor), then J(receptionist) | MIN plus email `AVERY@EXAMPLE.INVALID`, bloodGroup `O+`, allergies `["Synthetic"]`, chronicConditions `[]`, address `{"city":"Sample City"}`, emergencyContact `{"name":"Sample Contact","phone":"5550121"}`, insurance `{"provider":"Synthetic","policyNumber":"QA-001","validTill":"2030-01-01"}`, and `userId` set to the synthetic account ID | Submit per role and inspect the saved fields. | 201 each. Optional values persist, email is lowercase, and date fields persist as dates. |
| PAT-003 | Seed 12 active and 1 inactive patient with distinct timestamps in an isolated fixture set | GET | /api/patients | R(any) | None | Read without query parameters. | 200, page 1, results 10, total 12, active records only, newest first. |
| PAT-004 | Active fixtures with one record per matching field plus an inactive match | GET | /api/patients?search=SampleMarker | R(any) | None | Repeat with a literal synthetic term in first name, last name, email, or phone. | 200, matching active records only. Use case-matched fixture text. |
| PAT-005 | Active patient exists | GET | /api/patients/{activeId} | R(any) | None | Read by ID and compare with stored data. | 200, exact patient ID and expected fields. No record changes. |
| PAT-006 | Active patient exists, snapshot other fields | PUT | /api/patients/{activeId} | J(admin), J(doctor), J(receptionist) | `{"phone":"5550199"}` | Run independently per role, read back and compare the document. | 200, updated patient returned and persisted, other business fields retained, no new document. |
| PAT-007 | Active patient exists | DELETE | /api/patients/{activeId} | R(admin) | None | Delete, inspect the same document, then check list and detail. | 200, original document retained with isActive false, omitted from list. Detail still returns 200 for that ID under current code. |
| PAT-008 | Valid allowed role | POST | /api/patients | J(admin) | `{}` | Submit the empty object and check fields and document count. | 400 with all five missing required field paths. No insert. |
| PAT-009 | Active patient exists | PUT | /api/patients/{activeId} | J(admin) | `{"email":"invalid","gender":"unknown","bloodGroup":"X","allergies":[null]}` | Submit and compare the stored document with its snapshot. | 400 with paths for the invalid fields. No mutation. |
| PAT-010 | Valid allowed role | POST | /api/patients | J(admin) | Malformed raw JSON `{"firstName":` | Send raw bytes and inspect the response. | 400, malformed JSON message, no insert. |
| PAT-011 | Active patient exists | PUT | /api/patients/{activeId} | J(admin) | `{"isActive":false}` | Send a field outside the body schema. | 400 under Joi unknown-field handling. Patient stays active. |
| PAT-012 | Absent valid-format ID | GET, PUT, DELETE | /api/patients/{absentId} | R(admin) for GET and DELETE, J(admin) for PUT | None for GET and DELETE. `{"phone":"5550199"}` for PUT. | Run each request separately. | 404 Patient not found, no insert or update. |
| PAT-013 | Valid allowed role | GET, PUT, DELETE | /api/patients/not-an-object-id | R(admin) for GET and DELETE, J(admin) for PUT | None for GET and DELETE. `{"phone":"5550199"}` for PUT. | Run each request separately. | 400 from the cast-error mapping, no mutation. |
| PAT-014 | Fresh fixture for each length and field | POST | /api/patients | J(admin) | MIN with firstName or lastName independently replaced by repeated `A` of length 1, 2, 50, or 51 | Run all boundaries separately. | 1 and 51 return 400, while 2 and 50 return 201. Only accepted cases insert. |
| PAT-015 | Active patient exists | PUT | /api/patients/{activeId} | J(admin) | `{"firstName":"  "}` | Submit two spaces and inspect the validation response and stored value. | Expected 400 from model validation after trimming. The previous name remains. |
| PAT-016 | Fresh synthetic fixtures | POST | /api/patients | J(admin) | MIN with birth date overridden by `not-a-date`, then separately by `2099-01-01` | Submit separately and inspect stored state. | Invalid date returns 400. Future-date acceptance is characterization because no past-only rule is declared. |
| PAT-017 | At least six active records with distinct timestamps | GET | /api/patients?page=2&limit=2 | R(admin) | None | Compare returned IDs with a known newest-first ordering. Repeat with page 1 for reference. | Characterization. Page 2 uses skip 3, so in a stable dataset it starts with the fourth record. Confirm intended page continuity before classifying. |
| PAT-018 | Active data available | GET | /api/patients?page=0&limit=2, then /api/patients?page=1&limit=0 | R(admin) | None | Send separately and record status, body, and count. | Characterization. There is no validated lower bound. Capture actual driver behavior and agree the expected contract for zero values. |
| PAT-019 | Lab mode off, active patient exists | GET, POST, PUT, DELETE | /api/patients for GET list and POST, /api/patients/{activeId} for GET detail, PUT, and DELETE | R(admin) or J(admin) as appropriate, with Authorization omitted | MIN for POST, `{"phone":"5550199"}` for PUT, none otherwise | Call all five endpoints individually. | 401 on each. No mutation. |
| PAT-020 | Lab mode off | GET | /api/patients | R(admin) with an expired bearer token, then an invalid bearer token | None | Send each directly and capture the raw response. | 401 Invalid token for each. No patient data returned. |
| PAT-021 | Valid patient, nurse, lab technician, or pharmacist token and active fixture | POST, PUT | /api/patients for POST, /api/patients/{activeId} for PUT | J(each listed role) | MIN for POST, `{"phone":"5550199"}` for PUT | Run both endpoints for each listed role and compare database snapshots. | 403 for all runs. No insert or update. |
| PAT-022 | Valid non-admin tokens and active fixture | DELETE | /api/patients/{activeId} | R(each of doctor, receptionist, patient, nurse, lab_technician, pharmacist) | None | Run independently for every non-admin role. | 403 for each, patient remains active. |
| PAT-023 | Two distinct synthetic patient accounts or profiles, lab mode off | GET | /api/patients/{activeId} | R(patient) | None | Read a separate synthetic profile and compare returned fields with approved privacy policy. | Characterization. Source lookup uses the path ID and has no patient ownership filter. Confirm intended visibility before classifying any result. |
| PAT-024 | Inactive patient exists | PUT | /api/patients/{inactiveId} | J(admin) | `{"phone":"5550198"}` | Update and inspect the stored record and list behavior. | Characterization. Source permits updating by ID without an active filter. Expect 200 with new phone, isActive still false, and exclusion from the list. Confirm intended policy. |
| PAT-025 | Existing synthetic patient with matching email and phone | POST | /api/patients | J(admin) | MIN with email and phone matching that fixture | Submit once and inspect patient counts and any index error. | Characterization. Patient source does not enforce email or phone uniqueness. Record actual behavior and confirm duplicate policy. |
