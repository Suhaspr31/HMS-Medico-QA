# Project structure and inspection inventory

Paths are relative to the inner project root. Module-level filenames and their route-to-controller dependencies appear in [03-Module-Analysis.md](03-Module-Analysis.md). The table lists implementation files inspected directly or through targeted source searches. Repository housekeeping files are listed separately.

| File | Purpose and consumers | QA relevance |
|---|---|---|
| `package.json` | Node version, dependencies and npm commands. npm and CI consume it. | Startup hooks and test discovery. |
| `package-lock.json` | npm dependency resolution snapshot. npm consumes it. | Reproducing the dependency set. Lockfile metadata inspected. |
| `README.md` | Architecture, setup, lab mode, demo tooling and API reference for people. | Compare setup and documentation with executable code, especially platform instructions. |
| `.env.example` | Example configuration. Inspected variable names only. Environment consumers include startup, DB, auth and HTTP error handling. | Identify settings that change the behavior under test. |
| `src/app.js` | Express configuration, assets, middleware, module mounts, training mode, service status, health/readiness and errors. Imported by server and both test files. | Request flow and operational behavior. |
| `src/server.js` | Loads environment, connects then listens. npm start/dev and CI syntax check point here. | Local startup and DB-failure behavior. |
| `src/config/db.js` | Mongoose connect/readiness, shared connection promise and optional demo seeding. Used by app, server and seed script. | Connectivity, startup data and reconnect behavior. |
| `src/common/index.js` | Re-exports middleware and helpers for the app and feature modules. | Common source for cross-module behavior. |
| `src/common/middleware/authMiddleware.js` | Verifies bearer tokens and checks allowed role claims. Used by protected routers and app status route via common index. | 401, 403, token lifecycle and role checks. |
| `src/common/middleware/validate.js` | Uses Joi to report body errors with field paths. Used by feature routers through the index. | Required fields, type coercion, unknown fields and error presentation. |
| `src/common/middleware/errorHandler.js` | Maps application, parser and database errors to responses, with request correlation and environment-specific detail. Mounted by app and called directly by operations tests. | Error codes, response consistency and log privacy. |
| `src/common/utils/asyncHandler.js` | Routes rejected controller promises into Express error handling. Used through common index by controllers. | Asynchronous failures. |
| `src/common/utils/appError.js` | Carries HTTP status and message. Used by middleware, app and controllers. | Expected business errors. |
| `src/modules/**` | Nine mounted feature folders. Routes call controllers and optional validators. Controllers call models. Seed fixtures also import the ten business models. | Feature APIs, allowed roles, stored fields, indexes and workflow rules. |
| `public/index.html` | Browser entry page served by Express. Loads stylesheet and scripts with workspace helpers first. | Shell, asset loading and baseline HTML. |
| `public/app.js` | Browser routing, session and fetch, dashboard, service views, entity lists and action bindings. Loaded by HTML, evaluated in frontend tests and calls the feature APIs. | Browser/API agreement and user-facing access cues. |
| `public/workspace.js` | Record pickers, patient chart, linked navigation, work queues and modal/form helpers used by the application script. | Connected workflow, input and UI state. |
| `public/styles.css`, `public/favicon.svg` | Static presentation and branding assets linked by the page. Asset presence was inventoried. | Visual layout, asset serving and responsive checks belong in later browser QA. |
| `test/frontend.test.js` | Loopback HTTP and stubbed browser checks, route mapping, form and demo-data tests. Invoked by npm and CI. | Existing regression intent. |
| `test/operations.test.js` | Error/readiness and fixture-reset checks. Invoked by npm and CI. | Operational behavior and fixture safety intent. |
| `scripts/start-local-db.mjs` | Checks a local port and attempts to start a MongoDB binary when needed. Called by db:start, prestart and predev. | Platform and environment dependency. Startup can create local DB files. |
| `scripts/seed.mjs` | CLI for loading, removing or resetting fixtures using db config and demoData. Called by npm seed. | Test data lifecycle. Mutates the configured database if run. |
| `src/seed/demoData.js` | Linked demo records, insertion, fixed-ID reset/removal and patient-count check. Used by db config, seed script and tests. | Repeatability, relationships and isolation. |
| `.github/workflows/ci.yml` | Node 20 on Ubuntu for main pushes and pull requests, dependency install, server syntax check and npm test. | Declared CI entry point. Run history unknown. |
| `vercel.json` | Selects the Express framework for Vercel. | Deployment context only. |

All explicitly requested paths exist. No Git metadata, AGENTS.md, real `.env`, installed dependency directory, separate test runner configuration, dedicated browser automation suite, or admin feature directory was found in the supplied project listing. Housekeeping entries inventoried by name include `.editorconfig`, `.gitignore`, `CONTRIBUTING.md`, `CODE_OF_CONDUCT.md`, `LICENSE` and GitHub issue/PR templates. No Git baseline was available for a diff. The assessment wrote only its documentation in the project.
