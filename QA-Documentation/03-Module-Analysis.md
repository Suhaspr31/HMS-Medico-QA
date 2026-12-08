# Module analysis

Each path in the tables is relative to the section's API prefix. The tables map routes to exported controller functions and explicit backend checks. “Signed in” means the route uses authentication without an explicit role list. See the role matrix for record-level scope. Cross-module links below are data relationships unless an actual lookup or write is described.

## auth (`/api/auth`)

| Component | File |
|---|---|
| Routes | `src/modules/auth/routes/authRoutes.js` |
| Controller | `src/modules/auth/controllers/authController.js` |
| Models | `src/modules/auth/models/User.js` |
| Validation | Controller checks and User schema. No separate validator file. |

Register/login, refresh and rotate session token, profile, logout, password change and recovery. User stores account roles and hashes passwords. Shared auth middleware consumes claims signed here. Patient and Doctor profiles can carry account IDs. Recovery currently returns a reset token in the response.

| Method and path | Handler | Route access |
|---|---|---|
| `POST /register` | `register` | Public |
| `POST /login` | `login` | Public |
| `POST /forgot-password` | `forgotPassword` | Public |
| `POST /reset-password` | `resetPassword` | Public |
| `POST /refresh-token` | `refreshToken` | Public |
| `GET /profile` | `getProfile` | Signed in |
| `POST /logout` | `logout` | Signed in |
| `POST /change-password` | `changePassword` | Signed in |

## patients (`/api/patients`)

| Component | File |
|---|---|
| Routes | `src/modules/patients/routes/patientRoutes.js` |
| Controller | `src/modules/patients/controllers/patientController.js` |
| Models | `src/modules/patients/models/Patient.js` |
| Validation | `src/modules/patients/validators/patientValidator.js`. createPatientSchema, updatePatientSchema |

Register/search/filter patient demographics, contact and clinical context. DELETE marks inactive. The patient chart links to visits, EMR, lab, pharmacy and billing by patient ID. List filters active rows. Detail loads by ID.

| Method and path | Handler | Route access |
|---|---|---|
| `POST /` | `createPatient` | admin, receptionist, doctor |
| `GET /` | `getPatients` | Signed in |
| `GET /:id` | `getPatient` | Signed in |
| `PUT /:id` | `updatePatient` | admin, receptionist, doctor |
| `DELETE /:id` | `deletePatient` | admin |

## doctors (`/api/doctors`)

| Component | File |
|---|---|
| Routes | `src/modules/doctors/routes/doctorRoutes.js` |
| Controller | `src/modules/doctors/controllers/doctorController.js` |
| Models | `src/modules/doctors/models/Doctor.js` |
| Validation | `src/modules/doctors/validators/doctorValidator.js`. createDoctorSchema, updateDoctorSchema, availabilitySchema |

Manage the care-team directory, specialization and weekly availability. DELETE marks inactive. The Doctor model covers several staff types and can link to a User. Appointments and EMR store doctor IDs. Appointment booking uses its own conflict check.

| Method and path | Handler | Route access |
|---|---|---|
| `POST /` | `createDoctor` | admin |
| `GET /` | `getDoctors` | Signed in |
| `GET /:id` | `getDoctor` | Signed in |
| `PUT /:id` | `updateDoctor` | admin |
| `PUT /:id/availability` | `updateAvailability` | admin, doctor |
| `DELETE /:id` | `deleteDoctor` | admin |

## appointments (`/api/appointments`)

| Component | File |
|---|---|
| Routes | `src/modules/appointments/routes/appointmentRoutes.js` |
| Controller | `src/modules/appointments/controllers/appointmentController.js` |
| Models | `src/modules/appointments/models/Appointment.js` |
| Validation | `src/modules/appointments/validators/appointmentValidator.js`. bookAppointmentSchema, rescheduleSchema, statusSchema |

Book and filter visits, check overlapping scheduled slots, reschedule scheduled visits, cancel and update status. Links patient, doctor and booking user by ID. EMR can link a visit. A partial unique index protects the exact scheduled doctor/date/start key.

| Method and path | Handler | Route access |
|---|---|---|
| `POST /` | `bookAppointment` | Signed in |
| `GET /` | `getAppointments` | Signed in |
| `GET /:id` | `getAppointment` | Signed in |
| `PUT /:id/reschedule` | `rescheduleAppointment` | Signed in |
| `PUT /:id/cancel` | `cancelAppointment` | Signed in |
| `PUT /:id/status` | `updateStatus` | admin, doctor, receptionist |

## emr (`/api/emr`)

| Component | File |
|---|---|
| Routes | `src/modules/emr/routes/emrRoutes.js` |
| Controller | `src/modules/emr/controllers/emrController.js` |
| Models | `src/modules/emr/models/MedicalRecord.js` |
| Validation | `src/modules/emr/validators/emrValidator.js`. createRecordSchema, prescriptionSchema, labOrderSchema. Update uses Mongoose validators. |

Store encounters, vitals, diagnoses, notes, prescriptions and embedded lab entries. List by patient or clinician and view patient history. Uses patient, doctor and optional appointment IDs. Separate lab, dispensing and invoice documents may link back by record ID.

| Method and path | Handler | Route access |
|---|---|---|
| `POST /` | `createRecord` | admin, doctor |
| `GET /` | `getRecords` | Signed in |
| `GET /patient/:patientId` | `getPatientHistory` | Signed in |
| `GET /:id` | `getRecord` | Signed in |
| `PUT /:id` | `updateRecord` | admin, doctor |
| `POST /:id/prescriptions` | `addPrescription` | admin, doctor |
| `POST /:id/lab-orders` | `addLabOrder` | admin, doctor |

## lab (`/api/lab`)

| Component | File |
|---|---|
| Routes | `src/modules/lab/routes/labRoutes.js` |
| Controller | `src/modules/lab/controllers/labController.js` |
| Models | `src/modules/lab/models/LabTest.js`, `src/modules/lab/models/LabOrder.js` |
| Validation | `src/modules/lab/validators/labValidator.js`. createTestSchema, createOrderSchema, resultSchema. Catalog update uses Mongoose validators. |

Manage the test catalog and order queue. Collect only from ordered status, save result and date, and cancel orders unless completed. Linked IDs refer to patients, doctors, catalog tests and optionally EMR. Result entry saves fields without a completed status assignment.

| Method and path | Handler | Route access |
|---|---|---|
| `POST /tests` | `createTest` | admin |
| `GET /tests` | `getTests` | Signed in |
| `PUT /tests/:id` | `updateTest` | admin |
| `POST /orders` | `createOrder` | admin, doctor |
| `GET /orders` | `getOrders` | Signed in |
| `GET /orders/:id` | `getOrder` | Signed in |
| `PUT /orders/:id/collect` | `collectSample` | admin, lab_technician |
| `PUT /orders/:id/result` | `enterResult` | admin, lab_technician |
| `PUT /orders/:id/cancel` | `cancelOrder` | admin, doctor, lab_technician |

## pharmacy (`/api/pharmacy`)

| Component | File |
|---|---|
| Routes | `src/modules/pharmacy/routes/pharmacyRoutes.js` |
| Controller | `src/modules/pharmacy/controllers/pharmacyController.js` |
| Models | `src/modules/pharmacy/models/Drug.js`, `src/modules/pharmacy/models/Dispense.js` |
| Validation | `src/modules/pharmacy/validators/pharmacyValidator.js`. createDrugSchema, addStockSchema, dispenseSchema. Drug update uses Mongoose validators. |

Maintain medicine inventory and reorder view, add stock and dispense. Dispensing looks up Drug documents, prices and decrements stock, then creates a Dispense record with patient, optional EMR and actor IDs.

| Method and path | Handler | Route access |
|---|---|---|
| `POST /drugs` | `createDrug` | admin, pharmacist |
| `GET /drugs` | `getDrugs` | Signed in |
| `GET /drugs/low-stock` | `getLowStock` | admin, pharmacist |
| `GET /drugs/:id` | `getDrug` | Signed in |
| `PUT /drugs/:id` | `updateDrug` | admin, pharmacist |
| `PUT /drugs/:id/add-stock` | `addStock` | admin, pharmacist |
| `POST /dispense` | `dispenseDrugs` | admin, pharmacist |
| `GET /dispense` | `getDispenses` | Signed in |

## billing (`/api/billing`)

| Component | File |
|---|---|
| Routes | `src/modules/billing/routes/billingRoutes.js` |
| Controller | `src/modules/billing/controllers/billingController.js` |
| Models | `src/modules/billing/models/Invoice.js` |
| Validation | `src/modules/billing/validators/billingValidator.js`. createInvoiceSchema, paymentSchema |

Create invoices with embedded line items and payments, calculate balance, record payments and cancel eligible invoices. Links patients, optional EMR and the creating account by ID. Payment entry stores a record locally.

| Method and path | Handler | Route access |
|---|---|---|
| `POST /` | `createInvoice` | admin, receptionist |
| `GET /` | `getInvoices` | Signed in |
| `GET /:id` | `getInvoice` | Signed in |
| `POST /:id/payments` | `recordPayment` | admin, receptionist |
| `PUT /:id/cancel` | `cancelInvoice` | admin, receptionist |

## notifications (`/api/notifications`)

| Component | File |
|---|---|
| Routes | `src/modules/notifications/routes/notificationRoutes.js` |
| Controller | `src/modules/notifications/controllers/notificationController.js` |
| Models | `src/modules/notifications/models/Notification.js` |
| Validation | `src/modules/notifications/validators/notificationValidator.js`. sendNotificationSchema. Route checks ID format and controller checks filter values. |

Create messages, simulate delivery, list and read visible items, and retry eligible records. The controller uses recipient account ID and caller role for visibility. The sender helper writes email/SMS content to the console. No automatic booking/lab/billing trigger was found in the reviewed controllers.

| Method and path | Handler | Route access |
|---|---|---|
| `POST /` | `sendNotification` | admin, doctor, receptionist, lab_technician |
| `GET /` | `getNotifications` | Signed in |
| `GET /:id` | `getNotification` | Signed in |
| `PUT /:id/read` | `markRead` | Signed in |
| `PUT /:id/retry` | `retryNotification` | admin, receptionist |

## Other app routes and incomplete workflows

- `GET /health` and `GET /ready` are public operational checks. `GET /api/workspace` is public bootstrap metadata. `GET /api/services` requires sign-in and reports database-derived status for the nine modules. The app serves public assets and returns JSON for unmatched routes.
- The administrator is a role. No dedicated admin router or staff provisioning workflow appears in the mount list.
- EMR's embedded lab-order action does not create a lab queue document in its controller. The Laboratory module has a separate order route. Confirm whether the intended workflow requires both paths to produce the same order.
- External email, SMS, password-reset delivery, payment processing and refunds have no implementation in the reviewed application paths. Existing notification and payment features simulate delivery or record status and money locally.
- The lab result handler stores a result without marking completion. Prescription addition replaces the existing prescriptions array. Both are source observations with workflow expectations to confirm.
