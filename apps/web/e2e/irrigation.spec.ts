import {expect,test} from '@playwright/test';

const api = process.env.E2E_API_URL || 'http://127.0.0.1:8333/api/v1';

test('the selected plot shows an automatic weather-based irrigation outlook', async ({page,request}) => {
  const demo = await request.post(api + '/test/farm', {data: {name: 'Irrigation test farmer'}});
  expect(demo.ok()).toBeTruthy();
  const {token, plot_id: plotId} = await demo.json();
  await page.addInitScript(value => localStorage.setItem('agrosphere-token', value), token);
  try {
    await page.setViewportSize({width:390,height:844});
    await page.goto('/en/dashboard');
    await page.getByRole('link', {name:/Plan irrigation/}).click();
    await expect(page).toHaveURL(/farm-tools#irrigation$/);
    const planner = page.getByRole('region', {name:'Irrigation planner'});
    await expect(planner.getByRole('link', {name:'Set farm location'})).toHaveAttribute('href', /farms\/[^/]+#farm-location$/);

    let rainScenario = 'dry';
    await page.route('**/farm-tools/plots/' + plotId + '/irrigation', route => {
      expect(route.request().method()).toBe('GET');
      const today = rainScenario === 'dry' ? 17000 : rainScenario === 'light' ? 10000 : 0;
      return route.fulfill({json: {
        area_acres:1.2, kc:0.875, location:'Cumilla, Bangladesh', rain_credit_pct:70,
        checked_at:'2026-12-01T05:00:00Z', recent_rain_mm:rainScenario === 'light' ? 2 : 0,
        total_net_liters:today + 18000,
        days:[today,0,6000,0,7000,3000,2000].map((net_liters, index) => ({
          date:'2026-12-0' + (index + 1), rain_mm:index === 0 && rainScenario === 'heavy' ? 15 : 0,
          net_liters, rain_credit_liters:index === 0 ? 17000 - today : 0,
        })),
      }});
    });
    await page.clock.install();
    await page.reload();
    await expect(planner).toContainText('Cumilla, Bangladesh');
    await expect(planner).toContainText('1.2 acres');
    await expect(planner.getByRole('region', {name:'Water needed today'})).toContainText('17,000 liters');
    await expect(planner.getByRole('region', {name:'7-day water outlook'})).toContainText('35,000 liters total');
    await expect(planner.getByRole('list', {name:'Estimated daily water needs'}).getByRole('listitem')).toHaveCount(7);
    await expect(planner.getByRole('region', {name:'Water needed today'}).getByRole('spinbutton')).toHaveCount(0);
    await expect(planner.getByRole('spinbutton', {name:'Target net water depth (mm)'})).toHaveCount(1);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBeTruthy();

    rainScenario = 'light';
    await page.clock.fastForward(10 * 60 * 1000);
    const daily = planner.getByRole('region', {name:'Water needed today'});
    await expect(daily).toContainText('10,000 liters');
    await expect(daily).toContainText('Rain reduces today’s estimate by 7,000 liters.');
    await expect(daily).toContainText('Recent rain in the weather model');

    rainScenario = 'heavy';
    await planner.getByRole('button', {name:'Update weather'}).click();
    await expect(daily.locator('.irrigation-amount')).toHaveText('0 liters');
    await expect(daily).toContainText('Rain reduces today’s estimate by 17,000 liters.');
    await expect(planner.getByRole('region', {name:'7-day water outlook'})).toContainText('18,000 liters total');

    rainScenario = 'dry';
    await page.goto('/bn/farm-tools#irrigation');
    const bangla = page.getByRole('region', {name:'সেচের পরিকল্পনা'});
    await expect(bangla).toContainText('১৭,০০০ লিটার');
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBeTruthy();
  } finally {
    await request.delete(api + '/me', {headers: {Authorization:'Bearer ' + token}});
  }
});
