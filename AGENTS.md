# Repository Guidelines

## Project Structure & Module Organization

HMS Medico is an Express and MongoDB hospital management app. `src/server.js` starts the server, and `src/app.js` configures middleware, mounts API routes, and serves browser assets from `public/`. Feature modules under `src/modules/` organize Express routes, controllers, Mongoose models, and Joi validators. Put shared middleware and utilities in `src/common/`. Demo fixtures live in `src/seed/demoData.js`, database scripts in `scripts/`, automated tests in `test/`, and QA reference material in `QA-Documentation/`.

## Build, Test, and Development Commands

Use Node.js 18 or later. CI uses Node.js 20. Run `npm install`, copy `.env.example` to `.env`, and configure `MONGODB_URI` and `JWT_SECRET` for local development.

- `npm run dev` starts the app with Nodemon auto-reload. Open `http://localhost:3000` by default.
- `npm start` runs the server. Express serves the frontend directly, so no frontend build is needed.
- `npm run db:start` starts a configured local MongoDB instance. `npm run seed` adds missing demo records to the configured database.
- `node --check src/server.js` runs the CI syntax check. `npm test` runs the automated suite.

## Coding Style & Naming Conventions

Follow `.editorconfig` for two-space indentation, LF line endings, and a final newline. Use JavaScript ES modules with explicit `.js` extensions in relative imports. Follow names such as `Patient.js` and `patientController.js`. Use shared `AppError`, `verifyToken`, and `authorize` helpers where appropriate. Use synthetic data for fixtures and keep `.env` and credentials out of commits.

## Testing Guidelines

Use `node:test` and `node:assert/strict`. Name files `test/<area>.test.js` and describe expected behavior in each test name. Run a focused file with `node --test test/frontend.test.js`. CI runs the full suite without a MongoDB service or a numeric coverage gate. Smoke-test affected endpoints or browser workflows locally.

## Commit & Pull Request Guidelines

Follow `CONTRIBUTING.md` and use focused commits with area prefixes such as `docs:`, `auth:`, or `billing:`. Open PRs against `main` using the repository template. Explain the change and why it matters, link the related issue when applicable, and record the checks you ran. Document new endpoints in `README.md`.

## QA and Testing Instructions

The primary goal of this work is to understand, analyze, and test
HMS-Medico systematically.

### Working Rules

- First understand the complete application before testing individual modules.
- Read the relevant source code, routes, controllers, models, validators,
  middleware, and existing tests before suggesting test cases.
- Follow the SDLC and STLC process.
- Do not modify application source code while investigating potential bugs.
- Do not change database schemas, authentication logic, or business logic
  during QA investigation.
- Use only synthetic test data.
- Do not test production systems or external deployments without authorization.

### Bug Investigation

For every potential bug:

1. Identify the affected module.
2. Understand the expected business behavior.
3. Trace the relevant code.
4. Identify preconditions.
5. Reproduce the issue.
6. Record actual and expected results.
7. Collect relevant logs or screenshots.
8. Classify the finding as confirmed, suspected, or not reproducible.

Never report a suspected issue as a confirmed bug without evidence.

### QA Documentation

Store QA documents in `QA-Documentation/`.

Maintain the following documents:

- Project Understanding
- Software Requirements and Assumptions
- QA Test Plan
- Test Scenarios
- Detailed Test Cases
- Requirement Traceability Matrix
- Bug Reports
- Test Execution Report

Keep documentation accurate and distinguish verified facts from assumptions.

