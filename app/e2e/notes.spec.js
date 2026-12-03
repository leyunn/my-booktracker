const { test, expect, seedUser, logIn, searchAndOpen, addToShelf, api } = require('./fixtures');

test.beforeEach(async ({ request }) => { await seedUser(request, 'token-ann', 'Ann'); });

const openFromShelf = async (page, shelfButton, title) => {
  await page.getByRole('tab', { name: 'My books' }).click();
  await page.getByRole('button', { name: shelfButton }).click();
  await page.locator('main').getByRole('img', { name: title }).click({ position: { x: 64, y: 160 } });
  return page.getByRole('dialog').last();
};

const setup = async (page) => {
  await logIn(page);
  await searchAndOpen(page, 'dune', 'dune1');
  await addToShelf(page, 'To read');
  return openFromShelf(page, 'To Read (1)', 'Dune');
};

test('rate a book and write a review', async ({ page, request }) => {
  const box = await setup(page);
  const stars = box.locator('p').first().locator(':scope > span > span > span');
  await expect(stars).toHaveCount(5);
  await stars.nth(3).click();

  await box.getByRole('button', { name: 'Write your Review' }).click();
  const reviewDialog = page.getByRole('dialog').filter({ hasText: 'Review Editor' });
  const editor = reviewDialog.getByLabel('Review');
  await editor.click();
  await reviewDialog.getByRole('button', { name: 'Bold' }).click();
  await page.keyboard.type('Epic');
  await reviewDialog.getByRole('button', { name: 'Bold' }).click();
  await page.keyboard.type(' desert planet.');
  await expect(reviewDialog.getByText('19 / 2000')).toBeVisible();
  await reviewDialog.getByRole('button', { name: 'Save' }).click();
  await reviewDialog.getByRole('button', { name: 'close' }).click();

  await expect(box.locator('#review_view strong')).toHaveText('Epic');
  const ann = api(request, 'token-ann');
  await expect.poll(async () => (await ann.get('/db/books/dune1')).body?.rating).toBe(4);
  await expect.poll(async () => (await ann.get('/db/books/dune1')).body?.review)
    .toBe('<p><strong>Epic</strong> desert planet.</p>');
});

test('reviews saved by the old editor still display and can be edited', async ({ page, request }) => {
  const legacy = JSON.stringify({
    blocks: [{ key: 'a', text: 'Old draft review', type: 'unstyled', depth: 0, inlineStyleRanges: [], entityRanges: [], data: {} }],
    entityMap: {},
  });
  await request.put('/db/books/dune1/review', { headers: { Authorization: 'Bearer token-ann' }, data: { review: legacy } });
  const box = await setup(page);
  await expect(box.locator('#review_view > div').first()).toHaveText('Old draft review');

  await box.getByRole('button', { name: 'Edit' }).click();
  const reviewDialog = page.getByRole('dialog').filter({ hasText: 'Review Editor' });
  await expect(reviewDialog.getByLabel('Review')).toHaveText('Old draft review');
  await reviewDialog.getByLabel('Review').click();
  await page.keyboard.press('End');
  await page.keyboard.type(', updated');
  await reviewDialog.getByRole('button', { name: 'Save' }).click();

  const ann = api(request, 'token-ann');
  await expect.poll(async () => (await ann.get('/db/books/dune1')).body?.review)
    .toBe('<p>Old draft review, updated</p>');
});

test('add a note from the notes dialog', async ({ page, request }) => {
  const box = await setup(page);
  await box.getByRole('button', { name: 'add note' }).click();
  const editor = page.getByRole('dialog').last();
  await editor.locator('textarea').first().fill('Chapter one notes');
  await editor.getByRole('button', { name: 'save' }).click();
  await expect(box.getByText('Chapter one notes')).toBeVisible();

  const ann = api(request, 'token-ann');
  await expect.poll(async () => (await ann.get('/db/books/dune1')).body?.notes.map((n) => n.content))
    .toEqual(['Chapter one notes']);
});

test('move a book to another shelf', async ({ page }) => {
  const box = await setup(page);
  await box.locator('button[aria-haspopup="true"]').click();
  await page.getByText('Move this to other shelf').click();
  const picker = page.getByRole('dialog').filter({ hasText: 'Choose a bookshelf:' });
  await picker.getByRole('combobox').click();
  await page.getByRole('option', { name: 'Have read' }).click();
  await picker.getByRole('button', { name: 'Move', exact: true }).click();
  await expect(page.getByText('The book have been moved.')).toBeVisible();

  await expect(page.getByRole('button', { name: 'To Read (0)' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Have Read (1)' })).toBeVisible();
  await page.reload();
  await logIn(page);
  await page.getByRole('tab', { name: 'My books' }).click();
  await expect(page.getByRole('button', { name: 'Have Read (1)' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'To Read (0)' })).toBeVisible();
});

test('delete a book from a shelf', async ({ page }) => {
  const box = await setup(page);
  await box.getByRole('button', { name: 'delete from shelf' }).click();
  await page.getByRole('dialog').last().getByRole('button', { name: 'Yes' }).click();
  await expect(page.getByText('The book have been deleted')).toBeVisible();
  await expect(page.getByRole('button', { name: 'To Read (0)' })).toBeVisible();
});
