const { test, expect } = require('./fixtures');

test('anonymous user can search and open a book @mobile', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByText('Find the book you like.')).toBeVisible();
  const box = page.getByRole('combobox', { name: 'search books' });
  await box.fill('dune');
  await box.press('Enter');

  await expect(page.getByText('Results for "dune"')).toBeVisible();
  await expect(page.locator('#dune1')).toContainText('Dune');
  await expect(page.locator('#dune2')).toContainText('Dune Messiah');
  await expect(page.locator('#found1')).toHaveCount(0);

  await page.locator('#dune1').click();
  const detail = page.getByRole('dialog').last();
  await expect(detail.getByText('412 pages')).toBeVisible();
  await expect(detail.getByText('Add to bookshelf')).toHaveCount(0);
});

test('shows an empty state when nothing matches', async ({ page }) => {
  await page.goto('/');
  const box = page.getByRole('combobox', { name: 'search books' });
  await box.fill('zzzz-no-such-book');
  await box.press('Enter');
  await expect(page.locator('.ant-empty')).toBeVisible();
});

test('page loads without console errors @mobile', async ({ page }) => {
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await page.goto('/');
  await page.getByRole('combobox', { name: 'search books' }).fill('dune');
  await page.keyboard.press('Enter');
  await expect(page.locator('#dune1')).toBeVisible();
  expect(errors).toEqual([]);
});
