import { readFile } from 'node:fs/promises';
import { expect, test as base } from '@playwright/test';

const origin = 'http://hms-medico.test';
const assets = new Map([
  ['/', ['index.html', 'text/html']],
  ['/styles.css', ['styles.css', 'text/css']],
  ['/app.js', ['app.js', 'text/javascript']],
  ['/workspace.js', ['workspace.js', 'text/javascript']],
  ['/favicon.svg', ['favicon.svg', 'image/svg+xml']],
]);

export const patient = {
  _id: 'synthetic-patient',
  firstName: 'Avery',
  lastName: 'Fixture',
  phone: '5550100',
  dateOfBirth: '1990-01-01',
  gender: 'other',
  isActive: true,
};

export const session = {
  accessToken: 'synthetic-access',
  refreshToken: 'synthetic-refresh',
  user: { firstName: 'QA', lastName: 'Fixture', role: 'admin' },
};

export const test = base.extend({
  mockApi: [async ({ context }, use) => {
    const handlers = new Map();
    const requests = [];
    const unexpected = [];
    const respond = (method, path, handler) => handlers.set(`${method} ${path}`, handler);
    respond('GET', '/api/workspace', () => ({ json: { data: { labMode: false } } }));

    await context.routeWebSocket('**/*', socket => {
      unexpected.push('WebSocket ' + socket.url());
      return socket.close();
    });
    // The entire origin is virtual. Every request is fulfilled in-process or aborted.
    await context.route('**/*', async route => {
      const request = route.request();
      const url = new URL(request.url());
      const method = request.method();
      const key = `${method} ${url.pathname}`;
      if (url.origin === origin) {
        if (url.pathname.startsWith('/api/')) {
          requests.push(`${key}${url.search}`);
          const handler = handlers.get(key);
          if (handler) {
            const { status = 200, json } = await handler(request);
            return route.fulfill({ status, json });
          }
        } else if (method === 'GET' && assets.has(url.pathname)) {
          const [file, contentType] = assets.get(url.pathname);
          const body = await readFile(new URL(`../public/${file}`, import.meta.url));
          return route.fulfill({ contentType, body });
        }
      }

      unexpected.push(`${method} ${url.href}`);
      return route.abort('blockedbyclient');
    });

    await use({
      respond,
      requests,
      async open(page, view, initialSession) {
        if (initialSession) {
          await page.addInitScript(value => {
            sessionStorage.setItem('medico.session', JSON.stringify(value));
          }, initialSession);
        }
        await page.goto(`${origin}/#${view}`);
      },
    });
    expect(unexpected, 'Unexpected browser traffic was blocked').toEqual([]);
  }, { auto: true }],
});

export { expect };
