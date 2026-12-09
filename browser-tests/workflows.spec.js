import { expect, patient, session, test } from './fixtures.js';

const list = (key, rows) => ({ json: { total: rows.length, data: { [key]: rows } } });
const detail = (key, row) => ({ json: { data: { [key]: row } } });
const error = (status, message) => ({ status, json: { status: 'error', message } });
const role = name => ({ ...session, user: { ...session.user, role: name } });
const doctor = { _id: 'doctor-fixture', firstName: 'Casey', lastName: 'Clinician', department: 'Cardiology', specialization: 'Echo', staffType: 'doctor' };
const references = mock => {
  mock.respond('GET', '/api/patients', () => list('patients', [patient]));
  mock.respond('GET', '/api/doctors', () => list('doctors', [doctor]));
};
const dialog = page => page.getByRole('dialog');
const view = page => page.getByRole('button', { name: 'View', exact: true }).click();
const save = page => dialog(page).getByRole('button', { name: 'Save changes' }).click();
const field = (page, name) => dialog(page).locator(`[name="${name}"]`);
const selectRecord = async (page, label, name) => {
  await dialog(page).getByRole('combobox', { name: label, exact: true }).fill(name);
  await dialog(page).getByRole('option', { name: new RegExp(name) }).click();
};

test('patient edit refreshes one row after a successful intercepted save', async ({ page, mockApi }) => {
  let row = patient;
  mockApi.respond('GET', '/api/patients', () => list('patients', [row]));
  mockApi.respond('GET', '/api/patients/synthetic-patient', () => detail('patient', row));
  mockApi.respond('PUT', '/api/patients/synthetic-patient', request => {
    expect(request.postDataJSON().firstName).toBe('Updated');
    row = { ...row, firstName: 'Updated' };
    return detail('patient', row);
  });
  await mockApi.open(page, 'patients', session);
  await view(page);
  await dialog(page).getByRole('button', { name: 'Edit details' }).click();
  await expect(field(page, 'firstName')).toHaveValue('Avery');
  await field(page, 'firstName').fill('Updated');
  await save(page);
  await expect(dialog(page)).toBeHidden();
  await expect(page.getByRole('button', { name: 'Updated Fixture' })).toBeVisible();
  await expect(page.locator('tbody tr')).toHaveCount(1);
});

test('Care Team distinguishes filtered empty results and clears the active filter', async ({ page, mockApi }) => {
  mockApi.respond('GET', '/api/doctors', request => {
    const search = new URL(request.url()).searchParams.get('search');
    return list('doctors', search ? [] : [doctor]);
  });
  await mockApi.open(page, 'doctors', session);
  await expect(page.getByText('Casey Clinician')).toBeVisible();
  const search = page.locator('#filters').getByRole('searchbox');
  await search.fill('No fixture match');
  await page.getByRole('button', { name: 'Apply filters' }).click();
  await expect(page.getByText('No records match these filters. Clear them to see more.')).toBeVisible();
  await expect(page.locator('tbody tr')).toHaveCount(0);
  await page.locator('#filters').getByRole('button', { name: 'Clear', exact: true }).click();
  await expect(search).toHaveValue('');
  await expect(page.getByText('Casey Clinician')).toBeVisible();
  await expect(page.locator('tbody tr')).toHaveCount(1);
  expect(mockApi.requests).toContain('GET /api/doctors?search=No+fixture+match&page=1&limit=10');
});

test('booking sends selected record IDs and rescheduling prefills the saved slot', async ({ page, mockApi }) => {
  references(mockApi);
  const slot = { date: '2026-12-10', startTime: '10:00', endTime: '10:30' };
  let row;
  mockApi.respond('GET', '/api/appointments', () => list('appointments', row ? [row] : []));
  mockApi.respond('POST', '/api/appointments', request => {
    expect(request.postDataJSON()).toMatchObject({ ...slot, patientId: patient._id, doctorId: doctor._id });
    row = { ...request.postDataJSON(), _id: 'appointment-fixture', status: 'scheduled' };
    return detail('appointment', row);
  });
  mockApi.respond('GET', '/api/appointments/appointment-fixture', () => detail('appointment', row));
  mockApi.respond('PUT', '/api/appointments/appointment-fixture/reschedule', request => {
    expect(request.postDataJSON()).toEqual({ ...slot, startTime: '10:15' });
    row = { ...row, ...request.postDataJSON() };
    return detail('appointment', row);
  });
  await mockApi.open(page, 'appointments', session);
  await page.locator('#content .page-heading').getByRole('button', { name: 'Book appointment' }).click();
  await selectRecord(page, 'Patient', 'Avery Fixture');
  await selectRecord(page, 'Doctor', 'Casey Clinician');
  for (const [name, value] of Object.entries(slot)) await field(page, name).fill(value);
  await save(page);
  await expect(page.getByText('10:00 – 10:30')).toBeVisible();
  await view(page);
  await dialog(page).getByRole('button', { name: 'Reschedule' }).click();
  for (const [name, value] of Object.entries(slot)) await expect(field(page, name)).toHaveValue(value);
  await field(page, 'startTime').fill('10:15');
  await save(page);
  await expect(page.getByText('10:15 – 10:30')).toBeVisible();
  await expect(page.locator('tbody tr')).toHaveCount(1);
});

test('doctor prescription form targets the selected EMR record and submits its fields', async ({ page, mockApi }) => {
  references(mockApi);
  const record = { _id: 'emr-fixture', patientId: patient._id, patientName: 'Avery Fixture', diagnosis: 'Synthetic diagnosis', prescriptions: [] };
  mockApi.respond('GET', '/api/emr', () => list('records', [record]));
  mockApi.respond('GET', '/api/emr/emr-fixture', () => detail('record', record));
  mockApi.respond('POST', '/api/emr/emr-fixture/prescriptions', request => {
    expect(request.postDataJSON()).toEqual({ medicine: 'Fixture medication', dosage: 'Fixture dosage' });
    return { json: { status: 'success' } };
  });
  await mockApi.open(page, 'emr', role('doctor'));
  await view(page);
  await dialog(page).getByRole('button', { name: 'Add prescription' }).click();
  await field(page, 'medicine').fill('Fixture medication');
  await field(page, 'dosage').fill('Fixture dosage');
  await save(page);
  await expect(dialog(page)).toBeHidden();
  await expect(page.getByText('Changes saved.', { exact: true })).toBeVisible();
});

test('lab technician can submit a result but has no create-order action', async ({ page, mockApi }) => {
  references(mockApi);
  let order = { _id: 'lab-fixture', testName: 'Fixture screening', status: 'sample_collected' };
  mockApi.respond('GET', '/api/lab/orders', () => list('orders', [order]));
  mockApi.respond('GET', '/api/lab/orders/lab-fixture', () => detail('order', order));
  mockApi.respond('PUT', '/api/lab/orders/lab-fixture/result', request => {
    expect(request.postDataJSON()).toEqual({ result: 'Fixture result' });
    order = { ...order, result: 'Fixture result' };
    return detail('order', order);
  });
  await mockApi.open(page, 'lab', role('lab_technician'));
  await expect(page.getByText('Fixture screening')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Order test' })).toHaveCount(0);
  await view(page);
  await dialog(page).getByRole('button', { name: 'Enter result' }).click();
  await field(page, 'result').fill('Fixture result');
  await save(page);
  await expect(page.getByText('Fixture result')).toBeVisible();
});

test('dispensing validates quantity before sending and serializes a selected item as a number', async ({ page, mockApi }) => {
  references(mockApi);
  mockApi.respond('GET', '/api/pharmacy/drugs', () => list('drugs', [{ _id: 'drug-fixture', name: 'Fixture tablet', stock: 10 }]));
  mockApi.respond('GET', '/api/pharmacy/dispense', () => list('dispenses', []));
  mockApi.respond('POST', '/api/pharmacy/dispense', request => {
    expect(request.postDataJSON()).toMatchObject({ patientId: patient._id, items: [{ drugId: 'drug-fixture', quantity: 2 }] });
    return { json: { status: 'success' } };
  });
  await mockApi.open(page, 'dispenses', role('pharmacist'));
  await page.locator('#content .page-heading').getByRole('button', { name: 'Dispense medication' }).click();
  await selectRecord(page, 'Patient', 'Avery Fixture');
  await selectRecord(page, 'Medication', 'Fixture tablet');
  await field(page, 'quantity').fill('0');
  await save(page);
  await expect(field(page, 'quantity')).toHaveAttribute('aria-invalid', 'true');
  expect(mockApi.requests).not.toContain('POST /api/pharmacy/dispense');
  await field(page, 'quantity').fill('2');
  await save(page);
  await expect(dialog(page)).toBeHidden();
  await expect(page.getByText('Changes saved.', { exact: true })).toBeVisible();
});

test('pharmacy inventory switches between the full catalog and low-stock view', async ({ page, mockApi }) => {
  const low = { _id: 'low-fixture', name: 'Fixture low stock', stock: 2, reorderLevel: 5 };
  const normal = { _id: 'normal-fixture', name: 'Fixture normal stock', stock: 10, reorderLevel: 5 };
  mockApi.respond('GET', '/api/pharmacy/drugs', () => list('drugs', [low, normal]));
  mockApi.respond('GET', '/api/pharmacy/drugs/low-stock', () => list('drugs', [low]));
  await mockApi.open(page, 'pharmacy', role('pharmacist'));
  await expect(page.locator('tbody tr')).toHaveCount(2);
  await page.locator('#filters [name="lowStock"]').selectOption('yes');
  await page.getByRole('button', { name: 'Apply filters' }).click();
  await expect(page.getByText('Fixture normal stock')).toHaveCount(0);
  await expect(page.getByText('Fixture low stock')).toBeVisible();
  expect(mockApi.requests).toContain('GET /api/pharmacy/drugs/low-stock');
  await page.locator('#filters').getByRole('button', { name: 'Clear', exact: true }).click();
  await expect(page.locator('tbody tr')).toHaveCount(2);
});

test('a rejected payment preserves the input and keeps the invoice balance visible', async ({ page, mockApi }) => {
  references(mockApi);
  const invoice = { _id: 'invoice-fixture', patientName: 'Fixture invoice patient', balance: 40, status: 'partial' };
  mockApi.respond('GET', '/api/billing', () => list('invoices', [invoice]));
  mockApi.respond('GET', '/api/billing/invoice-fixture', () => detail('invoice', invoice));
  mockApi.respond('POST', '/api/billing/invoice-fixture/payments', request => {
    expect(request.postDataJSON()).toEqual({ amount: 50, method: 'cash' });
    return error(400, 'Payment exceeds balance. Balance due: 40');
  });
  await mockApi.open(page, 'billing', role('receptionist'));
  await view(page);
  await dialog(page).getByRole('button', { name: 'Record payment' }).click();
  await field(page, 'amount').fill('50');
  await save(page);
  await expect(dialog(page).getByRole('alert')).toContainText('Payment exceeds balance');
  await expect(field(page, 'amount')).toHaveValue('50');
  await expect(dialog(page).getByRole('button', { name: 'Save changes' })).toBeEnabled();
  await expect(page.getByText('Changes saved.', { exact: true })).toBeHidden();
  await expect(page.locator('tbody tr td').nth(4)).toHaveText('₹40.00');
});

test('patient can mark a notification read but sees no send or retry controls', async ({ page, mockApi }) => {
  let row = { _id: 'notification-fixture', recipient: 'qa@example.invalid', subject: 'Fixture reminder', status: 'sent', isRead: false };
  mockApi.respond('GET', '/api/notifications', () => list('notifications', [row]));
  mockApi.respond('GET', '/api/notifications/notification-fixture', () => detail('notification', row));
  mockApi.respond('PUT', '/api/notifications/notification-fixture/read', request => {
    expect(request.postDataJSON()).toEqual({});
    row = { ...row, isRead: true };
    return detail('notification', row);
  });
  await mockApi.open(page, 'notifications', role('patient'));
  await expect(page.getByText('Unread', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Send notification' })).toHaveCount(0);
  await view(page);
  await expect(dialog(page).getByRole('button', { name: 'Retry delivery' })).toHaveCount(0);
  await dialog(page).getByRole('button', { name: 'Mark as read' }).click();
  await dialog(page).getByRole('button', { name: 'Confirm', exact: true }).click();
  await expect(page.getByText('Read', { exact: true }).and(page.locator('tbody td'))).toBeVisible();
  await expect(page.locator('tbody tr')).toHaveCount(1);
});

test('HMS-12: a discarded patient detail request should not toast over Care Team', async ({ page, mockApi }, testInfo) => {
  references(mockApi);
  let release;
  const delayed = new Promise(resolve => { release = resolve; });
  mockApi.respond('GET', '/api/patients/synthetic-patient', () => delayed);
  await page.addInitScript(() => {
    const parse = Response.prototype.json;
    Response.prototype.json = async function () {
      const result = await parse.call(this);
      if (result.message === 'Fixture patient details unavailable.') {
        setTimeout(() => { document.documentElement.dataset.detailResponseHandled = 'true'; }, 0);
      }
      return result;
    };
  });
  try {
    await mockApi.open(page, 'patients', session);
    const pending = page.waitForRequest(request => new URL(request.url()).pathname === '/api/patients/synthetic-patient');
    await view(page);
    await pending;
    await dialog(page).getByRole('button', { name: 'Close dialog' }).click();
    await page.getByRole('link', { name: 'Care team' }).click();
    await expect(page.getByText('Casey Clinician')).toBeVisible();
  } finally {
    release(error(503, 'Fixture patient details unavailable.'));
  }
  await expect(page.locator('html')).toHaveAttribute('data-detail-response-handled', 'true');
  await expect(page.getByRole('heading', { name: 'Care team', exact: true })).toBeVisible();
  await testInfo.attach('after-stale-detail-response', { body: await page.screenshot(), contentType: 'image/png' });
  test.fail(true, 'HMS-12: a stale detail failure displays a toast on the next page');
  expect(await page.getByRole('status').filter({ hasText: 'Fixture patient details unavailable.' }).isVisible()).toBe(false);
});
