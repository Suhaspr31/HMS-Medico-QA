# HMS-Medico Bug Bounty Report

**Application:** HMS-Medico

**Environment:** Windows, Node.js, and headless Chromium.

**Evidence:** Synthetic fixtures, intercepted browser responses, and isolated controller execution with mocked saves. Live MongoDB, Atlas, and production behavior were outside the verification scope.

## HMS-10 — Pharmacy restock inflates stock

Starting stock of 10 plus quantity `"2"` should yield 12. Validation accepted the numeric string, but the controller used the original value. The hydrated model held 102 at the mocked save boundary, overstating inventory.

## HMS-01 — Billing ignores invoice quantity

Three units at ₹100 should produce ₹300 before adjustments. The controller used ₹100 in the mocked invoice creation and the response, understating multi-unit charges.

## HMS-07 — Adding a prescription replaces the list

Adding prescription B to a visit containing A should retain both. The controller passed only B to the mocked save, discarding A from the list submitted for storage.

## HMS-13 — Appointment restoration bypasses conflict checking

For the same doctor, restoring a cancelled 10:00–10:30 visit should reject an overlap with a scheduled 10:15–10:45 visit. Booking returned 409 in the isolated control. Restoration returned 200 and called the mocked save without a conflict lookup, leaving both scheduled.

## HMS-40 — Patient edit omits allergy clearing

Clear Peanuts, the only allergy, and save. The form should submit an empty allergy list. Chromium captured an intercepted update that omitted the field, so the edit did not request removal.
