import {expect, type Page} from '@playwright/test';

// The isolated API test harness seeds sample plots. The app has no guest login.
export async function openTestFarm(page: Page) {
  const api = process.env.E2E_API_URL || process.env.AGROSPHERE_API_URL || 'http://127.0.0.1:8000/api/v1';
  const local = (url: string) => ['localhost', '127.0.0.1'].includes(new URL(url).hostname);
  if (!local(api) || !local(page.url())) throw new Error('Use the isolated local test stack');
  const response = await page.request.post(api + '/test/farm', {data: {}});
  expect(response.ok()).toBe(true);
  const {token} = await response.json();
  const locale = new URL(page.url()).pathname.startsWith('/en') ? 'en' : 'bn';
  await page.evaluate(value => localStorage.setItem('agrosphere-token', value), token);
  await page.goto('/' + locale + '/dashboard');
}

// Exercise the same simulated rainfall in the UI and chat without live provider calls.
export async function useSampleRain(page: Page) {
  await page.route('**/weather/plots/*/district?*', async route => {
    const url = new URL(route.request().url());
    url.pathname = url.pathname.replace('/weather/plots/', '/flood/plots/').replace('/district', '/outlook');
    url.searchParams.set('mode', 'DEMO');
    const response = await route.fetch({url: url.href});
    await route.fulfill({response});
  });
}
