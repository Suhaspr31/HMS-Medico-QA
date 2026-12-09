import { expect, patient, session, test } from './fixtures.js';

const list = (key, rows) => ({ json: { total: rows.length, data: { [key]: rows } } });
const error = (status, message, fields) => ({
  status,
  json: { status: 'error', message, ...(fields && { fields }) },
});

function deferred() {
  let resolve;
  const promise = new Promise(done => { resolve = done; });
  return { promise, resolve };
}

test('signed-out protected navigation prompts for sign-in without loading patient data', async ({ page, mockApi }) => {
  await mockApi.open(page, 'patients');

  await expect(page.getByRole('heading', { name: 'Patients', exact: true })).toBeVisible();
  await expect(page.getByText('Sign in to view and manage patients.')).toBeVisible();
  await page.locator('#content').getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Welcome back', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Back to homepage' }).click();
  await expect(page.getByText('Sign in to view live data').first()).toBeVisible();
  expect(mockApi.requests).toEqual(['GET /api/workspace']);
});

test('expired session with rejected refresh clears storage and returns to sign-in', async ({ page, mockApi }) => {
  mockApi.respond('GET', '/api/patients', request => {
    expect(request.headers().authorization).toBe('Bearer synthetic-access');
    return error(401, 'Expired fixture access token');
  });
  mockApi.respond('POST', '/api/auth/refresh-token', request => {
    expect(request.postDataJSON()).toEqual({ refreshToken: 'synthetic-refresh' });
    return error(401, 'Expired fixture refresh token');
  });

  await mockApi.open(page, 'patients', session);

  await expect(page.getByRole('heading', { name: 'Welcome back', exact: true })).toBeVisible();
  expect(await page.evaluate(() => sessionStorage.getItem('medico.session'))).toBeNull();
  expect(mockApi.requests.filter(request => request.includes('/api/patients'))).toEqual([
    'GET /api/patients?page=1&limit=10',
  ]);
  expect(mockApi.requests.filter(request => request.includes('/api/auth/refresh-token'))).toEqual([
    'POST /api/auth/refresh-token',
  ]);
});

test('API validation shows a field error, preserves form values, and restores submit', async ({ page, mockApi }) => {
  mockApi.respond('GET', '/api/patients', () => list('patients', [patient]));
  mockApi.respond('POST', '/api/patients', request => {
    expect(request.postDataJSON()).toEqual({
      firstName: 'Q', lastName: 'Fixture', phone: '5550100', dateOfBirth: '1990-01-01', gender: 'other',
    });
    return error(400, 'The first name is too short.', [
      { path: ['firstName'], message: 'Use at least two characters.' },
    ]);
  });

  await mockApi.open(page, 'patients', session);
  await page.getByRole('button', { name: 'Add patient', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Add patient' });
  const firstName = dialog.locator('[name="firstName"]');
  const phone = dialog.getByRole('textbox', { name: 'Phone *', exact: true });
  await firstName.fill('Q');
  await dialog.locator('[name="lastName"]').fill('Fixture');
  await phone.fill('5550100');
  await dialog.locator('[name="dateOfBirth"]').fill('1990-01-01');
  await dialog.locator('[name="gender"]').selectOption('other');
  const save = dialog.getByRole('button', { name: 'Save changes' });
  await save.click();

  await expect(dialog.getByText('The first name is too short.', { exact: true })).toBeVisible();
  await expect(dialog.getByText('Use at least two characters.', { exact: true })).toBeVisible();
  await expect(firstName).toBeFocused();
  await expect(firstName).toHaveValue('Q');
  await expect(phone).toHaveValue('5550100');
  await expect(save).toBeEnabled();
  await expect(page.getByText('Changes saved.', { exact: true })).toBeHidden();
});

test('patient chart keeps working tabs available when the laboratory service fails', async ({ page, mockApi }) => {
  const id = patient._id;
  mockApi.respond('GET', '/api/patients', () => list('patients', [patient]));
  mockApi.respond('GET', `/api/patients/${id}`, () => ({ json: { data: { patient } } }));
  mockApi.respond('GET', '/api/lab/orders', request => {
    expect(new URL(request.url()).searchParams.get('patientId')).toBe(id);
    return error(503, 'Laboratory service unavailable.');
  });
  mockApi.respond('GET', '/api/billing', request => {
    expect(new URL(request.url()).searchParams.get('patientId')).toBe(id);
    return list('invoices', [{ _id: 'invoice-fixture', items: [], totalAmount: 300, balance: 100, status: 'partial' }]);
  });

  await mockApi.open(page, 'patients', session);
  await page.getByRole('button', { name: 'Avery Fixture' }).click();
  const chart = page.getByRole('dialog', { name: 'Avery Fixture' });
  const content = chart.getByRole('tabpanel');
  const billing = chart.getByRole('tab', { name: 'Billing' });
  await billing.click();
  await expect(content.getByText('Balance ₹100.00')).toBeVisible();
  await chart.getByRole('tab', { name: 'Lab results' }).click();
  await expect(content.getByRole('alert')).toHaveText('Laboratory service unavailable.');
  await expect(content.getByRole('button', { name: 'Try again' })).toBeVisible();
  await billing.click();
  await expect(content.getByText('Balance ₹100.00')).toBeVisible();
  await expect(chart.getByRole('heading', { name: 'Avery Fixture' })).toBeVisible();
});

test('a delayed patient response cannot overwrite the Care Team after navigation', async ({ page, mockApi }) => {
  const delayed = deferred();
  const requested = deferred();
  mockApi.respond('GET', '/api/patients', () => {
    requested.resolve();
    return delayed.promise;
  });
  mockApi.respond('GET', '/api/doctors', () => list('doctors', [
    { _id: 'doctor-fixture', firstName: 'Casey', lastName: 'Clinician', staffType: 'doctor' },
  ]));
  // Wait for the app to consume the delayed JSON and finish its pending render.
  await page.addInitScript(() => {
    const parse = Response.prototype.json;
    Response.prototype.json = async function () {
      const result = await parse.call(this);
      if (result.fixture === 'delayed-patients') {
        setTimeout(() => { document.documentElement.dataset.delayedResponseHandled = 'true'; }, 0);
      }
      return result;
    };
  });

  try {
    await mockApi.open(page, 'patients', session);
    await requested.promise;
    await page.getByRole('link', { name: 'Care team' }).click();
    await expect(page.getByText('Casey Clinician')).toBeVisible();
  } finally {
    delayed.resolve({ json: { ...list('patients', [patient]).json, fixture: 'delayed-patients' } });
  }
  await expect(page.locator('html')).toHaveAttribute('data-delayed-response-handled', 'true');
  await expect(page.getByRole('heading', { name: 'Care team', exact: true })).toBeVisible();
  await expect(page.getByText('Casey Clinician')).toBeVisible();
  await expect(page.getByText('Avery Fixture')).toHaveCount(0);
});
