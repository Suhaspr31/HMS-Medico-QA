# HMS-Medico QA and Bug Investigation

![JavaScript](https://img.shields.io/badge/JavaScript-F7DF1E?style=flat-square&logo=javascript&logoColor=black)

![Maintenance](https://img.shields.io/badge/Maintained%3F-yes-green.svg?style=flat-square)
![GitHub stars](https://img.shields.io/github/stars/vikasthakurr/HMS-Medico?style=flat-square)
![GitHub forks](https://img.shields.io/github/forks/vikasthakurr/HMS-Medico?style=flat-square)

## Overview

HMS-Medico QA is a Hospital Management System (HMS) web application with doctor scheduling, patient medical records, and appointment tracking. I investigated an unfamiliar hospital management application to understand how its workflows fit together and find functional defects I could reproduce and explain. The original application was developed by [Vikas Thakur](#original-application-author). My work focused on QA, test automation, and evidence-based reporting.

HMS-Medico brings patient records, scheduling, clinical documentation, laboratory work, pharmacy, billing, and notifications into a browser workspace. I traced the source, ran controllers and Mongoose models with synthetic records and mocked persistence, and used real Chromium with intercepted API responses to verify what users see and what the browser sends.

**Start here:** [Challenge report](report.md) · [Complete bug investigation](QA-Documentation/Complete-Bug-Investigation.md) · [Final regression](QA-Documentation/Phase-7-Final-Regression.md) · [Independent audit](QA-Documentation/Phase-9-Independent-Audit.md)

## Contents

- [Investigation journey](#investigation-journey)
- [Architecture and request flow](#architecture-and-request-flow)
- [QA techniques practiced](#qa-techniques-practiced)
- [Playwright and test results](#playwright-and-test-results)
- [Selected findings](#selected-findings)
- [Other findings and open questions](#other-findings-and-open-questions)
- [Using Codex for QA](#using-codex-for-qa)
- [GitHub Actions and contribution workflow](#github-actions-and-contribution-workflow)
- [Safety and how to run tests](#safety-and-how-to-run-tests)
- [Repository structure](#repository-structure)
- [Application setup](#getting-started) · [API reference](#api-reference) · [Original author](#original-application-author)

## Investigation journey

| Phase | Work completed and skills practiced |
|---|---|
| 1 · Reconnaissance | Mapped the architecture, nine modules, frontend routes, and existing tests. Turned source observations into testable hypotheses. [Project understanding](QA-Documentation/01-Project-Understanding.md) · [Module analysis](QA-Documentation/03-Module-Analysis.md) |
| 2 · Functional verification | Exercised actual controller and frontend logic with fixtures and stubs. Compared invoice arithmetic, pagination, billing rendering, and filters with independently defined expectations. |
| 3 · Browser verification | Used Chromium and intercepted responses to observe Billing cells and pagination controls and to capture Care Team query parameters. Kept browser observations separate from controller query behavior. |
| 4 · Candidate verification | Explored appointment overlap, EMR prescription updates, lab transitions, pharmacy write order, Joi coercion, and notification status. Used negative controls and retained unclear policies as open questions. |
| 5 · Edge cases | Explored appointment restoration, exact final payments, and repeated drug lines. Used controlled fixtures to isolate state transitions, floating-point behavior, and aggregate stock checks. |
| 6A–6C · Identity and sessions | Reviewed authentication and role gates, public registration and staff provisioning, and the JWT refresh, logout, and account lifecycle. Distinguished documented role permissions from unresolved ownership and revocation policy. |
| 6D–6H · Business workflows | Traced appointments, billing, lab orders and results, pharmacy inventory, and EMR. Practiced state-transition analysis, fault injection, and in-memory Mongoose validation and hydration. |
| 6I–6L · Records and final security review | Examined patient edits, notifications, linked workflows and cross-module consistency. Reviewed authentication boundaries, validation, response shaping, and training configuration without treating source observations as new vulnerabilities. |
| 7 · Final regression | Ran the full intercepted browser suite, two server-free Node cases, and targeted checks. Captured browser screenshots and classified the evidence for each finding. [Regression report](QA-Documentation/Phase-7-Final-Regression.md) |
| 8 · Submission | Compared candidate impact and evidence, selected five distinct findings, and programmatically verified the final report's 233-word count. [Submission audit](QA-Documentation/Phase-8-Submission-Audit.md) |
| 9 · Independent audit | Re-exercised the five report claims in isolation and checked the report against the recorded browser evidence. [Independent audit](QA-Documentation/Phase-9-Independent-Audit.md) |

Phases 2–5 are documented in the [comprehensive investigation](QA-Documentation/Complete-Bug-Investigation.md). The [initial risk assessment](QA-Documentation/06-Initial-Risk-Assessment.md), [role matrix](QA-Documentation/04-Role-Permission-Matrix.md), and final audits provide context for candidates that remained unresolved.

## Architecture and request flow

HMS-Medico is a modular monolith. A single Node.js and Express application serves plain HTML, CSS, and JavaScript from `public/` and mounts the API routers. Each feature groups its routes, controllers, and models under `src/modules/`. Selected routes validate input with Joi. Mongoose describes and validates documents and translates model operations into MongoDB queries and writes.

```text
Browser form or navigation → same-origin /api request → Express router
 → middleware for authentication, roles, or Joi validation where configured
 → controller → Mongoose model → MongoDB
 → JSON response or shared error handler → browser UI
```

- [src/server.js](src/server.js) connects to MongoDB before listening in the normal startup path. [src/app.js](src/app.js) serves assets, parses JSON, and mounts API routes and shared error handling.
- [public/app.js](public/app.js) handles hash navigation, sessions, API calls, and forms. [public/workspace.js](public/workspace.js) adds patient charts, selectors, and work queues.
- JWT verification identifies a signed-in caller. Role middleware restricts selected operations. Record-level access is a separate policy question. [Auth middleware](src/common/middleware/authMiddleware.js) · [Auth review](QA-Documentation/04-Authentication-and-Authorization-Review.md)
- In controller tests, model stubs replace reads or writes. A hydrated Mongoose document still exercises casting and change tracking in memory, while stubbed saves keep it disconnected from MongoDB.

## QA techniques practiced

| Technique | How I used it |
|---|---|
| Source tracing and REST analysis | Followed form input through serialization, HTTP method and payload, router, middleware, controller, model operation, and response. This located the layer where behavior diverged. |
| Positive and negative controls | Compared valid requests with rejected requests. For appointment restoration, the overlapping booking check provided a control for the status update path. |
| Boundaries and edge cases | Used exact remaining payments, page boundaries, overlap intervals, duplicate drug lines, and the last value in an editable list to test transitions normal examples can miss. |
| Synthetic fixtures | Built small records with known starting values, such as an invoice whose total differs from its balance. This kept observations repeatable and free of real patient data. |
| Mocked operations and injected failures | Replaced model lookups and saves, and made a mocked dispense-history operation fail after stock operations. This showed call order and partial-write risk without database access. |
| Mongoose hydration and validation | Hydrated synthetic documents to observe actual numeric casting and inspect pending stock assignments. Used document validation to examine negative stock without executing an update. |
| Joi coercion | Compared Joi's normalized value with the original request body and the value consumed by the controller. This exposed differences between validation and what the application used. |
| Playwright interactions | Used roles, labels, and other locators to navigate, edit records, and inspect visible results. Intercepted requests and returned synthetic JSON to isolate frontend behavior. |
| Regression and expected failure | Rechecked known discrepancies against the same conditions. HMS-12 retains its failing expectation to detect both the known behavior and an unexpected pass after a fix. |
| Evidence and technical writing | Recorded fixture, expected and actual results, source references, and evidence layer. Used screenshots, captured payloads, and controller output where applicable. Kept business-policy hypotheses separate from reproduced defects. |

This work developed practical skills in QA methodology, JavaScript and Node.js code reading, Express and REST analysis, MongoDB/Mongoose and Joi behavior, Playwright automation, regression design, Git and GitHub, CI fundamentals, and writing reproducible bug reports.

## Playwright and test results

[playwright.config.js](playwright.config.js) runs headless Chromium, blocks service workers, and configures failure screenshots and retained failure traces. The project pins Playwright **1.58.2**. Phase 7 used Windows, Node.js **22.20.0**, and Chromium Headless Shell **145.0.7632.6** (revision 1208).

The [fixture](browser-tests/fixtures.js) registers HTTP and WebSocket interception on each fresh test context before navigation. It fulfills local assets on a virtual origin and supplies synthetic JSON for declared API calls. It aborts undeclared requests and checks that no unexpected traffic occurred. A web server is unnecessary for this suite.

- [workspace.spec.js](browser-tests/workspace.spec.js) includes “expired session with rejected refresh clears storage and returns to sign-in” and “patient chart keeps working tabs available when the laboratory service fails.”
- [workflows.spec.js](browser-tests/workflows.spec.js) includes “patient edit refreshes one row after a successful intercepted save,” appointment and dispensing workflows, payment error handling, and “HMS-12: a discarded patient detail request should not toast over Care Team.” HMS-12 attaches a screenshot before its expected failing assertion.
- The [Phase 7 report](QA-Documentation/Phase-7-Final-Regression.md) records the supplemental browser probes and local evidence paths. Ignored local artifacts may be absent from a fresh checkout.

| Run | Recorded result |
|---|---|
| Phase 7 browser regression | **14 ordinary passes**, **one expected failure** (HMS-12), zero unexpected failures, zero skips. |
| Phase 7 local Node regression | Two server-free cases passed. The other 31 were not rerun because the complete suite starts local Express listeners and Phase 7 prohibited them. |
| Earlier Windows Node run | **33/33 passed**, as recorded in the [comprehensive investigation](QA-Documentation/Complete-Bug-Investigation.md). |

## Selected findings

The [233-word challenge report](report.md) presents these five findings. The evidence level identifies the boundary at which each discrepancy was reproduced.

| Finding | Module | Expected and observed behavior | Evidence level and functional impact |
|---|---|---|---|
| HMS-10 | Pharmacy | Stock 10 plus quantity `"2"` should yield 12. The controller used the original string, and the hydrated document held 102 at save. | Hydrated Mongoose document with mocked save. The proposed stock value overstates available inventory. |
| HMS-01 | Billing | Three units at ₹100 should yield ₹300 before adjustments. The create input and response used ₹100. | Actual controller with mocked invoice creation. Multi-unit charges can be understated. |
| HMS-07 | EMR | Adding B to a visit containing A should retain both. The save received only B. | Actual controller with mocked save. The proposed update drops prior prescription information. |
| HMS-13 | Appointments | Restoring a cancelled visit should apply the same overlap rule as booking. An overlapping booking returned 409, while restoration returned 200 and saved without a conflict lookup. | Isolated controller and mocked save. Both fixtures became scheduled, illustrating a scheduling conflict. |
| HMS-40 | Patients | Clearing the final allergy should submit an empty list. The patient edit request omitted the field. | Chromium with intercepted API traffic, corroborated by serializer execution. The edit does not request removal. |

## Other findings and open questions

- **Browser behavior:** HMS-02 displayed the balance in both Billing columns. HMS-03 labeled pages 0–2 while requesting 1–3. HMS-12 displayed a stale toast after navigation. HMS-19, HMS-23, and HMS-28 showed actions the backend restricts by state or role.
- **Controller, validator, and model behavior:** HMS-03 also omitted patient IDs in an isolated controller test. HMS-04 overwrote a Care Team filter, although the browser sent both parameters. HMS-09 reached a mock stock write before history creation failed. HMS-14 rejected an exact remaining payment because of rounding drift. HMS-15 produced separate pending stock assignments for two hydrated documents and mocked history creation. HMS-34 accepted negative stock in model validation, with no database update executed.
- **Clinical and notification workflows:** HMS-08 recorded a result without completing the order. HMS-44 accepted a malformed SMS recipient in Joi, and HMS-45 passed the untrimmed recipient ID to mocked creation. HMS-29 accepted a result before recorded sample collection, while possible external collection workflows and the required sequence remain unresolved.
- **Policy questions:** Patient-record ownership, staff provisioning, session invalidation, recovery handling, linked record integrity, and simulated notifications require policy or deployment context before drawing broader security conclusions.

See the [comprehensive investigation](QA-Documentation/Complete-Bug-Investigation.md), [regression evidence](QA-Documentation/Phase-7-Final-Regression.md), and [candidate selection audit](QA-Documentation/Phase-8-Submission-Audit.md).

## Using Codex for QA

I used Codex to divide a large, unfamiliar codebase into scoped investigations and to challenge conclusions against source and observed behavior. A typical sequence was:

1. Define the module, question, and safety limits. Ask Codex to inspect relevant files before concluding.
2. Trace the full execution path. State the expected behavior and define synthetic cases, including boundaries and negative controls.
3. Reproduce in isolation with mocked dependencies. Ask for exact outputs and source references.
4. Separate reproduced findings from policy questions and source-only observations.
5. Independently rerun key checks and review every claim before it enters the submission.

Representative prompt, paraphrased from the pharmacy consistency investigation:

> Trace the dispense controller from the stock check through inventory saves and history creation. Use synthetic stock and mock persistence. Simulate a history failure, compare expected and observed operations, and cite the relevant code. Keep database persistence outside the claim.

## GitHub Actions and contribution workflow

The [CI workflow](.github/workflows/ci.yml) runs on pushes and pull requests to `main`. Both jobs use Node.js 22 and cache the npm download cache using the lockfile. They install dependencies with `npm ci --ignore-scripts`.

| Job | Execution |
|---|---|
| Node regression | Uses `ubuntu-latest`, checks the server file's syntax, then runs `npm test`. CI disables lazy database connections and demo seeding and supplies no database URI. |
| Browser regression | Uses `ubuntu-22.04`, installs the pinned Playwright Chromium Headless Shell with platform dependencies, then runs `npm run test:browser` with list, HTML, and JSON reporters. |
| Evidence artifacts | The browser job uploads generated reports and available failure evidence even after a test failure, provided the job was not cancelled. |

The [contribution guide](CONTRIBUTING.md) describes branches from `main`, focused commits, and pull requests that document testing and API changes.

## Safety and how to run tests

The investigation used synthetic fixtures and did not intentionally use real patient information. Phase 7 did not start the application server or forward requests to `localhost:3000`. The browser fixture blocked unexpected traffic. Mocked saves do not establish committed MongoDB state, and no live Atlas persistence or notification delivery was verified. The candidate list does not establish comprehensive coverage or production security.

For a fresh QA checkout, use Node.js 22 to match CI. The package declares Node.js 18 or later. To prepare development dependencies and the locked Chromium browser, the first two commands below may download files from package and browser distribution services. The browser tests themselves require neither a database nor a running app.

```bash
npm ci --ignore-scripts
node node_modules/@playwright/test/cli.js install --only-shell chromium
npm run test:browser
```

For a **server-free Node check** in a test environment, run:

```bash
node --test --test-name-pattern="unexpected errors|demo reset" test/operations.test.js
```

Use `NODE_ENV=test` for the redaction check. The reset case stubs every model's bulk writes. The full `npm test` command also opens ephemeral loopback Express listeners. Run it only where those listeners are permitted and the process has `NODE_ENV=test`, `LAB_MODE=false`, `LAZY_DB=false`, and `SEED_DEMO=false`, with `VERCEL` and `MONGODB_URI` unset or empty. Follow the [CI configuration](.github/workflows/ci.yml) for the isolated environment. Normal application startup and seed scripts are separate workflows and can connect to or write to the configured database.

## Repository structure

```text
HMS-Medico/
├── .github/workflows/ci.yml        Node and browser CI jobs
├── public/                        Buildless frontend assets and workspace
├── src/
│   ├── app.js                     Express setup and API mounts
│   ├── server.js                  Normal startup and database connection
│   ├── common/                    Middleware, errors, and shared helpers
│   ├── config/db.js               MongoDB connection and readiness
│   ├── modules/                   Nine business modules
│   └── seed/demoData.js           Built-in demo fixtures
├── scripts/                       Local database and seed commands
├── test/                          Node frontend and operations tests
├── browser-tests/                 Playwright fixtures and two specs
├── QA-Documentation/             Test plans, investigations, and audits
├── .env.example                   Sample application settings
├── package.json                   Scripts and dependencies
├── package-lock.json               Resolved dependency versions
├── playwright.config.js           Chromium and evidence settings
├── vercel.json                     Express deployment configuration
└── report.md                      Challenge submission
```

## Getting Started

### Prerequisites

- [Node.js](https://nodejs.org/) (18 or later, with Node.js 22 used in CI)
- Modern Web Browser (Chrome, Firefox, Safari)
- Git installed on your system

### Installation

```bash
git clone https://github.com/vikasthakurr/HMS-Medico.git
cd HMS-Medico
npm install
cp .env.example .env   # then edit the values
```

### Local database (macOS)

The default `MONGODB_URI` uses a local MongoDB instance at `127.0.0.1:27017`
with a single `hms` database. A local binary, when provisioned, can live under the ignored `.local/mongodb` directory. Start the
database automatically whenever you run `npm start` or `npm run dev` (you can
also run `npm run db:start` yourself).

The database runs in the background, independently of the app, and stores data
persistently under `.local/mongo-data`. Logs are in `.local/mongo.log`. The
workspace's **Service status** page shows whether the database is connected.

The MongoDB binary and data are intentionally excluded from Git. For a fresh
checkout, install MongoDB using the [official macOS instructions](https://www.mongodb.com/docs/v8.0/tutorial/install-mongodb-on-os-x/)
and either start that installation normally or supply its executable with
`MONGOD_BINARY=/absolute/path/to/mongod npm run db:start`.

## Environment Variables

Copy `.env.example` to `.env` in the repository root.

| Variable      | Description                                                                              |
| ------------- | ---------------------------------------------------------------------------------------- |
| `PORT`        | Port the app runs on (default `3000`)                                                    |
| `NODE_ENV`    | `development` or `production`                                                            |
| `MONGODB_URI` | MongoDB connection string (local, or Atlas). Include a database name, e.g. `.../hms?...` |
| `JWT_SECRET`  | Secret for signing/verifying JWTs                                                        |
| `LAB_MODE`    | `true` skips login and gives everyone administrator access (see below)                   |
| `SEED_DEMO`   | `true` loads the demo data on startup if the database is empty                           |

> Never commit real secrets. `.env` files are gitignored.

## Running the Project

Use a disposable local database for application and demo-data workflows. The normal server connects to the configured URI. For QA commands that do not require a database, see [how to run tests](#safety-and-how-to-run-tests).

```bash
npm install                # first time only
cp .env.example .env       # first time only, then edit the values
npm start
```

`npm start` does everything: it starts the local MongoDB if `MONGODB_URI` points
at this machine (it does nothing for an Atlas URI), connects, loads the demo data
when `SEED_DEMO=true` and the database is empty, and starts the server. Express
serves both the API and the frontend, so open `http://localhost:3000`.

```bash
npm run dev     # same, with auto-restart on file changes
```

`GET /health` reports that the app is up.

### Browser workspace

Open `http://localhost:3000/` to use the Medico frontend. Express serves the
`public/` folder; there is no separate frontend server or build step.

For shared workspace access, set `LAB_MODE=true` in `.env` (also shown in the
example). The workspace automatically opens with shared administrator access:
no login, registration, or auth database account is needed. The app attaches a
signed administrator identity to every API request. Every visitor has the same
access, so do not use real patient data and do not expose it publicly.

Set `LAB_MODE=false` and restart to restore ordinary authentication. In that
mode, the homepage opens to a visitor dashboard, and you sign in to access live
records. Use the sidebar for patients, the care team, appointments, medical
records, laboratory, pharmacy, billing, and notifications. The laboratory
includes a test catalog, and pharmacy includes dispensing. Available buttons
follow the signed-in account's role. Records open in a detail dialog with the
corresponding actions, such as adding prescriptions, entering results,
restocking medications, and recording payments.

Patient names open a chart with contact information, allergies, emergency
contacts, insurance, visit history, lab results, dispensed medications, and
invoices. Related sections link directly to filtered workspace views. Booking
and visit-record forms can start from the chart with the patient already selected.
Searchable patient, doctor, medication, and test selectors keep record IDs out of
the selection flow. The header search opens the patient directory with a search
filter. The frontend remains buildless; `public/workspace.js` provides these
record-selection and chart components.

The overview includes today's scheduled visits, pending laboratory work, and
outstanding invoices. Patient charts offer role-appropriate shortcuts for test
orders, prescribing against a selected visit, invoicing, and dispensing. Forms
show field-level validation and ask before discarding unsaved edits.

The frontend calls `/api` on the same origin. Ordinary signed-in sessions are
kept in browser session storage and can refresh using the auth module. Hash
navigation allows reloading any workspace view without additional server routes.

The sidebar's **Service status** page lists all nine modules and shows them as
online when the database is connected. Admin/analytics remains unimplemented.
The frontend tests compare the available workflows with all 51 routes across the
eight business modules.

### Demo data

The repository includes hardcoded demo data: 8 patients, 7 staff (doctors, a
nurse, a lab technician and a pharmacist), 14 appointments, 8 medical records,
8 lab tests and 6 lab orders, 11 medications (two below reorder level),
2 dispenses, 7 invoices (paid, partial, unpaid and cancelled) and 5 notifications.
Appointment dates are relative to today, so there are always past, current and
upcoming visits. The data lives in `src/seed/demoData.js`.

```bash
npm run seed               # add any missing demo records (safe to re-run)
npm run seed -- --remove   # delete only the demo records
npm run seed -- --reset --confirm=DATABASE_NAME  # restore the fixed demo records
```

Every demo record has a fixed ID, so default seeding avoids duplicates and never
overwrites records you have edited. Set `SEED_DEMO=true` to load the data
automatically on startup when the database is empty. This is useful on Vercel,
where you can't run a script against the deployed database. Demo user accounts
are not created. Use `LAB_MODE=true`, or register an account.

The reset command replaces only the fixed demo IDs, including their edited or
deleted fields, and recreates missing demo records. It retains all user-created
records and accounts. Replace `DATABASE_NAME` with the database name from your
connection string. Run this command from your terminal; there is no reset API or
frontend control. Restoring the baseline is a series of per-collection writes;
if interrupted, rerun the same command to finish. It does not clear an entire
database or remove records created during a session.

### Operational checks

`/health` checks that the HTTP server responds. `/ready` returns HTTP 200 only
when the database is connected, otherwise HTTP 503. On Vercel, the readiness
check establishes the lazy database connection. Both can be used by deployment
monitoring. Responses include an `X-Request-ID` header for tracing a request in
server logs; validation errors also include field paths for inline feedback.
Indexes cover active patient lists, appointments by date and patient, clinical
history, patient invoices, and laboratory queues. MongoDB creates these declared
indexes on connection using the existing Mongoose configuration.

### Deploying to Vercel

Vercel's Express support runs `src/app.js` as a single serverless function and
serves everything in `public/` as static files (`vercel.json` only sets
`"framework": "express"`). The app connects to the database on the first request.

1. Provision a deployment database and configure its network access for the hosting environment.
2. Import the repository in Vercel. Leave **Root Directory** empty (the repo root), and leave **Output Directory**, **Build Command** and **Install Command** at their defaults.
3. Set the environment variables `MONGODB_URI` (with a database name, e.g. `.../hms?...`), `JWT_SECRET` and `LAB_MODE`. Add `SEED_DEMO=true` to start with demo data.
4. Deploy.

## API Reference

All requests go to the app at `http://localhost:3000`. Protected routes require an `Authorization: Bearer <token>` header.

### Auth (`/api/auth`)

| Method | Endpoint           | Auth   | Description               |
| ------ | ------------------ | ------ | ------------------------- |
| POST   | `/register`        | Public | Register a user           |
| POST   | `/login`           | Public | Login, returns tokens     |
| POST   | `/refresh-token`   | Public | Get a new access token    |
| POST   | `/forgot-password` | Public | Request password reset    |
| POST   | `/reset-password`  | Public | Reset password with token |
| GET    | `/profile`         | Yes    | Current user profile      |
| POST   | `/logout`          | Yes    | Invalidate refresh token  |
| POST   | `/change-password` | Yes    | Change password           |

### Patients (`/api/patients`)

| Method | Endpoint | Auth                        | Description    |
| ------ | -------- | --------------------------- | -------------- |
| POST   | `/`      | admin, receptionist, doctor | Create patient |
| GET    | `/`      | Any logged-in               | List / search  |
| GET    | `/:id`   | Any logged-in               | Get one        |
| PUT    | `/:id`   | admin, receptionist, doctor | Update         |
| DELETE | `/:id`   | admin                       | Soft delete    |

### Doctors (`/api/doctors`)

| Method | Endpoint            | Auth          | Description         |
| ------ | ------------------- | ------------- | ------------------- |
| POST   | `/`                 | admin         | Create doctor/staff |
| GET    | `/`                 | Any logged-in | List / filter       |
| GET    | `/:id`              | Any logged-in | Get one             |
| PUT    | `/:id`              | admin         | Update              |
| PUT    | `/:id/availability` | admin, doctor | Update schedule     |
| DELETE | `/:id`              | admin         | Soft delete         |

### Appointments (`/api/appointments`)

| Method | Endpoint          | Auth                        | Description                      |
| ------ | ----------------- | --------------------------- | -------------------------------- |
| POST   | `/`               | Any logged-in               | Book (rejects overlapping slots) |
| GET    | `/`               | Any logged-in               | List / filter                    |
| GET    | `/:id`            | Any logged-in               | Get one                          |
| PUT    | `/:id/reschedule` | Any logged-in               | Reschedule                       |
| PUT    | `/:id/cancel`     | Any logged-in               | Cancel                           |
| PUT    | `/:id/status`     | admin, doctor, receptionist | Set scheduled/completed/no_show           |

### EMR (`/api/emr`)

| Method | Endpoint              | Auth          | Description         |
| ------ | --------------------- | ------------- | ------------------- |
| POST   | `/`                   | admin, doctor | Create visit record |
| GET    | `/`                   | Any logged-in | List / filter       |
| GET    | `/patient/:patientId` | Any logged-in | Patient history     |
| GET    | `/:id`                | Any logged-in | Get one             |
| PUT    | `/:id`                | admin, doctor | Update              |
| POST   | `/:id/prescriptions`  | admin, doctor | Add prescription    |
| POST   | `/:id/lab-orders`     | admin, doctor | Add lab order       |

### Lab (`/api/lab`)

| Method | Endpoint              | Auth                          | Description           |
| ------ | --------------------- | ----------------------------- | --------------------- |
| POST   | `/tests`              | admin                         | Add test to catalog   |
| GET    | `/tests`              | Any logged-in                 | List catalog          |
| PUT    | `/tests/:id`          | admin                         | Update test           |
| POST   | `/orders`             | admin, doctor                 | Create lab order      |
| GET    | `/orders`             | Any logged-in                 | List orders           |
| GET    | `/orders/:id`         | Any logged-in                 | Get one               |
| PUT    | `/orders/:id/collect` | admin, lab_technician         | Mark sample collected |
| PUT    | `/orders/:id/result`  | admin, lab_technician         | Enter result          |
| PUT    | `/orders/:id/cancel`  | admin, doctor, lab_technician | Cancel order          |

### Pharmacy (`/api/pharmacy`)

| Method | Endpoint               | Auth              | Description     |
| ------ | ---------------------- | ----------------- | --------------- |
| POST   | `/drugs`               | admin, pharmacist | Add drug        |
| GET    | `/drugs`               | Any logged-in     | List / search   |
| GET    | `/drugs/low-stock`     | admin, pharmacist | Low-stock drugs |
| GET    | `/drugs/:id`           | Any logged-in     | Get one         |
| PUT    | `/drugs/:id`           | admin, pharmacist | Update          |
| PUT    | `/drugs/:id/add-stock` | admin, pharmacist | Restock         |
| POST   | `/dispense`            | admin, pharmacist | Dispense drugs  |
| GET    | `/dispense`            | Any logged-in     | List dispenses  |

### Billing (`/api/billing`)

| Method | Endpoint        | Auth                | Description                        |
| ------ | --------------- | ------------------- | ---------------------------------- |
| POST   | `/`             | admin, receptionist | Create invoice                     |
| GET    | `/`             | Any logged-in       | List / filter by patient or status |
| GET    | `/:id`          | Any logged-in       | Get one                            |
| POST   | `/:id/payments` | admin, receptionist | Record a payment                   |
| PUT    | `/:id/cancel`   | admin, receptionist | Cancel invoice                     |

### Notifications (`/api/notifications`)

| Method | Endpoint     | Auth                                                 | Description                                                        |
| ------ | ------------ | ---------------------------------------------------- | ------------------------------------------------------------------ |
| POST   | `/`          | admin, doctor, receptionist, lab_technician          | Send a notification (email/SMS)                                    |
| GET    | `/`          | Any logged-in (staff see all, others only their own) | List / filter by recipient, type, status. `limit` is capped at 100 |
| GET    | `/:id`       | Any logged-in (own only, unless staff)               | Get one                                                            |
| PUT    | `/:id/read`  | Any logged-in (own only, unless staff)               | Mark as read                                                       |
| PUT    | `/:id/retry` | admin, receptionist                                  | Retry a failed notification                                        |

> Staff means admin, doctor, receptionist and lab technician. The recipient must be an email address for `email` and a phone number for `sms`.
>
> The notifications module simulates sending by logging to the console. Swap in a real email/SMS provider (nodemailer, SendGrid, Twilio) in `src/modules/notifications/utils/sender.js`.

### Example: register and log in

Run these synthetic examples only against a disposable local instance with ordinary authentication enabled. Registration creates a record.

```bash
# register
curl -X POST http://localhost:3000/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{"firstName":"Jane","lastName":"Doe","email":"jane@example.com","password":"synthetic-password","role":"patient"}'

# login (returns accessToken)
curl -X POST http://localhost:3000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"jane@example.com","password":"synthetic-password"}'

# use the token on a protected route
curl http://localhost:3000/api/auth/profile \
  -H "Authorization: Bearer <accessToken>"
```

## Original application author

**Vikas Thakur**

- **LinkedIn:** [@vikasthakurr](https://www.linkedin.com/in/vikasthakurr)
- **Twitter / X:** [@vikasthaakurr](https://twitter.com/vikasthaakurr)
- **GitHub:** [@vikasthakurr](https://github.com/vikasthakurr)

[Original HMS-Medico repository](https://github.com/vikasthakurr/HMS-Medico)
