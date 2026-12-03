const base = require('@playwright/test');
const { USERS } = require('./fakeGoogle');

// Replaces Google Identity Services: requestAccessToken() hands back the token chosen by the test.
const GIS_STUB = `
window.google = { accounts: {
  id: { initialize() {}, prompt() {}, renderButton() {}, disableAutoSelect() {}, cancel() {} },
  oauth2: {
    initTokenClient(cfg) {
      return { requestAccessToken() {
        const token = window.localStorage.getItem('__e2eToken') || 'token-ann';
        setTimeout(() => cfg.callback({ access_token: token, expires_in: 3600, scope: cfg.scope }), 0);
      } };
    },
    revoke() {},
  },
} };`;

const test = base.test.extend({
  // Auto fixture so the reset runs before beforeEach hooks seed data, even in tests without a page.
  resetState: [async ({ request }, use) => {
    await request.post('/__e2e/reset');
    await use();
  }, { auto: true }],
  page: async ({ page }, use) => {
    // Any uncaught exception in the app fails the test, even if the assertions still pass.
    const crashes = [];
    page.on('pageerror', (err) => crashes.push(err.message));
    await page.route('https://accounts.google.com/gsi/client', (route) =>
      route.fulfill({ contentType: 'text/javascript', body: GIS_STUB }));
    await page.route('https://www.googleapis.com/oauth2/v3/userinfo', (route) => {
      const token = (route.request().headers().authorization || '').replace('Bearer ', '');
      const user = USERS[token];
      return user
        ? route.fulfill({ json: { email: user.email, name: user.name, picture: 'data:image/gif;base64,R0lGODlhAQABAIAAAP///wAAACH5BAEAAAAALAAAAAABAAEAAAICRAEAOw==' } })
        : route.fulfill({ status: 401, json: {} });
    });
    await use(page);
    base.expect(crashes, 'uncaught errors in the page').toEqual([]);
  },
});

const signInAs = async (page, token) => {
  await page.evaluate((t) => window.localStorage.setItem('__e2eToken', t), token);
};

module.exports = { test, expect: base.expect, signInAs };

const seedUser = (request, token, name) =>
  request.post('/db/signup', { headers: { Authorization: `Bearer ${token}` }, data: { name } });

const api = (request, token) => ({
  get: async (url) => {
    const res = await request.get(url, { headers: { Authorization: `Bearer ${token}` } });
    return { status: res.status(), body: res.status() === 200 ? await res.json() : null };
  },
});

const logIn = async (page, token = 'token-ann') => {
  await page.goto('/');
  await signInAs(page, token);
  await page.getByRole('button', { name: 'Log In' }).click();
  await page.getByText('Login with your Google Account').click();
  await base.expect(page.getByText('You have logged in.')).toBeVisible();
};

const searchAndOpen = async (page, keyword, bookId) => {
  const box = page.getByRole('combobox', { name: 'search books' }).or(page.getByRole('textbox', { name: 'search books' })).first();
  await box.fill(keyword);
  await box.press('Enter');
  await page.locator(`#${bookId}`).click();
};

const addToShelf = async (page, shelfName) => {
  await page.getByText('Add to bookshelf').click();
  const dialog = page.getByRole('dialog').filter({ hasText: 'Choose a bookshelf:' });
  await dialog.getByRole('button').first().click();
  await page.getByRole('option', { name: shelfName }).click();
  await dialog.getByRole('button', { name: 'Add', exact: true }).click();
  await base.expect(page.getByText('The book have been added.')).toBeVisible();
};

module.exports.seedUser = seedUser;
module.exports.api = api;
module.exports.logIn = logIn;
module.exports.searchAndOpen = searchAndOpen;
module.exports.addToShelf = addToShelf;
