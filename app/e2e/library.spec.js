const { test, expect, seedUser, logIn, searchAndOpen, addToShelf, api } = require('./fixtures');

test.beforeEach(async ({ request }) => { await seedUser(request, 'token-ann', 'Ann'); });

test('added books appear on My books and Home, and survive a reload', async ({ page }) => {
  await logIn(page);
  await searchAndOpen(page, 'dune', 'dune1');
  await addToShelf(page, 'To read');

  await page.getByRole('tab', { name: 'Home' }).click();
  await expect(page.getByRole('img', { name: 'Dune' })).toBeVisible();

  await page.getByRole('tab', { name: 'My books' }).click();
  await page.getByRole('button', { name: 'To Read (1)' }).click();
  await expect(page.locator('main').getByRole('img', { name: 'Dune' })).toBeVisible();

  await page.reload();
  await logIn(page);
  await page.getByRole('tab', { name: 'My books' }).click();
  await expect(page.getByRole('button', { name: 'To Read (1)' })).toBeVisible();
});

test('start reading from a shelf, track pages and today\'s note', async ({ page, request }) => {
  await logIn(page);
  await searchAndOpen(page, 'dune', 'dune1');
  await addToShelf(page, 'To read');
  await page.getByRole('tab', { name: 'Home' }).click();
  await page.getByRole('img', { name: 'read now' }).first().click();

  await expect(page.getByRole('paragraph').filter({ hasText: /^Dune$/ })).toBeVisible();
  const pages = page.getByRole('spinbutton');
  await pages.fill('120');
  await pages.blur();
  await page.getByPlaceholder('Write something...').fill('Arrakis is harsh.');
  await expect(page.getByText('Saving...')).toBeVisible();
  await expect(page.getByText("It's saved")).toBeVisible({ timeout: 10000 });

  const ann = api(request, 'token-ann');
  await expect.poll(async () => (await ann.get('/db/me')).body.homebook).toBe('dune1');
  await expect.poll(async () => (await ann.get('/db/books/dune1')).body?.pagenow).toBe(120);
  await expect.poll(async () => (await ann.get('/db/books/dune1')).body?.notes.map((n) => n.content))
    .toEqual(['Arrakis is harsh.']);

  await page.reload();
  await logIn(page);
  await page.getByRole('tab', { name: 'Home' }).click();
  await expect(page.getByRole('spinbutton')).toHaveValue('120');
  await expect(page.getByPlaceholder('Write something...')).toHaveValue('Arrakis is harsh.');
});
