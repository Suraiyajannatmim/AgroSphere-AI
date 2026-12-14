import {openTestFarm} from './farm-fixture';
import {expect, test} from '@playwright/test';

test('appearance follows the browser across navigation, locale changes and reloads', async ({page}) => {
  await page.goto('/en');
  await openTestFarm(page);
  await expect(page).toHaveURL(/\/en\/dashboard$/);

  const html = page.locator('html');
  const workspace = page.locator('.farmer-shell');
  await page.getByRole('button', {name: 'Dark theme', exact: true}).click();
  await expect(html).toHaveClass(/\bdark\b/);
  await expect(workspace).toHaveCSS('background-color', 'rgb(21, 30, 24)');

  const nav = page.getByRole('navigation', {name: 'Main navigation', exact: true});
  await nav.getByRole('link', {name: 'Check crop', exact: true}).click();
  await expect(page).toHaveURL(/\/en\/agrodoctor$/);
  await expect(page.getByRole('button', {name: 'Light theme', exact: true})).toBeVisible();
  await nav.getByRole('link', {name: 'Home', exact: true}).click();
  await expect(page).toHaveURL(/\/en\/dashboard$/);
  await expect(workspace).toHaveCSS('background-color', 'rgb(21, 30, 24)');

  await page.locator('.farm-language').click();
  await expect(page).toHaveURL(/\/bn\/dashboard$/);
  await expect(html).toHaveAttribute('lang', 'bn');
  await page.reload();
  await expect(workspace).toHaveCSS('background-color', 'rgb(21, 30, 24)');

  await page.goto('/en/marketplace');
  await expect(page.locator('.mk-root')).toBeVisible();
  await expect(workspace).toHaveCSS('background-color', 'rgb(21, 30, 24)');
  await page.locator('.farm-top').getByRole('button', {name: 'Sign out', exact: true}).click();
  await expect(page).toHaveURL(/\/en$/);
  await expect(page.locator('.account-form')).toHaveCSS('background-color', 'rgb(32, 45, 35)');

  await openTestFarm(page);
  await expect(page).toHaveURL(/\/en\/dashboard$/);
  await page.getByRole('button', {name: 'Light theme', exact: true}).click();
  await page.reload();
  await expect(page.getByRole('button', {name: 'Dark theme', exact: true})).toBeVisible();
  await expect(html).not.toHaveClass(/\bdark\b/);
});
