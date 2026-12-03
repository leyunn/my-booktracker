const { test, expect, seedUser, logIn, signInAs, api } = require('./fixtures');

test('new user signs up, then logs in', async ({ page, request }) => {
  await page.goto('/');
  await signInAs(page, 'token-ann');
  await page.getByRole('button', { name: 'Log In' }).click();
  await page.getByText('Login with your Google Account').click();
  await expect(page.getByText("You haven't signed up yet.")).toBeVisible();

  await page.getByRole('dialog').getByRole('button', { name: 'Sign Up' }).click();
  await page.getByText('Sign up with a Google account').click();
  await page.getByPlaceholder('name').fill('Ann Reader');
  await page.getByRole('button', { name: 'Sign Up' }).click();
  await expect(page.getByText('You have signed up an account.')).toBeVisible();
  expect((await api(request, 'token-ann').get('/db/me')).body).toMatchObject({ name: 'Ann Reader', mail: 'ann@example.com' });

  await page.reload();
  await logIn(page, 'token-ann');
  await expect(page.getByRole('button', { name: 'Ann Reader' })).toBeVisible();
});

test('log out returns to the anonymous view', async ({ page, request }) => {
  await seedUser(request, 'token-ann', 'Ann');
  await logIn(page, 'token-ann');
  await page.getByRole('button', { name: 'Ann' }).click();
  await page.getByRole('menuitem', { name: 'Log out' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Log out' }).click();
  await expect(page.getByText('You have logged out.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Log In' })).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem('user'))).toBeNull();
});

test('a second user on the same browser does not see the first user\'s shelves', async ({ page, request }) => {
  await seedUser(request, 'token-ann', 'Ann');
  await seedUser(request, 'token-bob', 'Bob');
  await logIn(page, 'token-ann');
  const { searchAndOpen, addToShelf } = require('./fixtures');
  await searchAndOpen(page, 'dune', 'dune1');
  await addToShelf(page, 'To read');
  await page.getByRole('tab', { name: 'My books' }).click();
  await expect(page.getByRole('button', { name: 'To Read (1)' })).toBeVisible();

  await page.getByRole('button', { name: 'Ann' }).click();
  await page.getByRole('menuitem', { name: 'Log out' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Log out' }).click();

  await signInAs(page, 'token-bob');
  await page.getByRole('button', { name: 'Log In' }).click();
  await page.getByText('Login with your Google Account').click();
  await expect(page.getByText('You have logged in.')).toBeVisible();
  await page.getByRole('tab', { name: 'My books' }).click();
  await expect(page.getByRole('button', { name: 'To Read (0)' })).toBeVisible();
});

test('the API rejects requests without a valid token', async ({ request }) => {
  await seedUser(request, 'token-ann', 'Ann');
  expect((await request.get('/db/me')).status()).toBe(401);
  expect((await request.get('/db/me', { headers: { Authorization: 'Bearer forged' } })).status()).toBe(401);
  expect((await request.delete('/db/me/books', { headers: { Authorization: 'Bearer token-bob' } })).status()).toBe(404);
  expect((await api(request, 'token-ann').get('/db/me')).status).toBe(200);
});
