import {expect, test} from '@playwright/test';

const api = process.env.E2E_API_URL || 'http://127.0.0.1:8333/api/v1';

test('a farm without a plot shows setup and makes no weather request', async ({page, request}) => {
  const {token} = await (await request.post(api+'/test/farm', {data:{name:'Weather grower'}})).json();
  const headers = {Authorization:'Bearer '+token};
  try {
    const [farm] = await (await request.get(api+'/farms',{headers})).json();
    expect((await request.delete(api+'/farms/'+farm.id,{headers})).ok()).toBeTruthy();
    await page.addInitScript(value => localStorage.setItem('agrosphere-token', value), token);
    const weatherCalls: string[] = [];
    page.on('request', r => {if (r.url().includes('/flood/plots/')) weatherCalls.push(r.url());});
    await page.goto('/en/floodcrop');
    await expect(page).toHaveURL(/\/en\/dashboard#plot-weather$/);
    await page.getByRole('link',{name:'Set up a farm and plot',exact:true}).click();
    await expect(page.getByRole('heading',{name:'Create a farm',exact:true})).toBeVisible();
    expect(weatherCalls).toEqual([]);
  } finally { await request.delete(api+'/me',{headers}); }
});

test('a new plot opens its weather with recent rain, retry and the correct saved location', async ({page, request}) => {
  const session = await (await request.post(api+'/test/farm',{data:{}})).json();
  const headers = {Authorization:'Bearer '+session.token};
  try {
    const located = await (await request.post(api+'/farms',{headers,data:{
      name:'Sylhet field', district:'Sylhet', latitude:24.8, longitude:91.8,
      location_name:'Sylhet location', country:'Bangladesh', location_consent:true,
    }})).json();
    await page.addInitScript(value => localStorage.setItem('agrosphere-token', value), session.token);
    let fail = true;
    const requests: URL[] = [];
    await page.route('**/flood/plots/*/outlook?*', route => {
      const url = new URL(route.request().url());
      requests.push(url);
      if (fail && url.searchParams.get('mode') === 'LIVE') return route.fulfill({status:503,json:{message:'Weather unavailable'}});
      const horizon = Number(url.searchParams.get('horizon_hours'));
      const live = url.searchParams.get('mode') === 'LIVE';
      const time = new Date().toISOString();
      const rain = horizon === 24 ? 0 : 12;
      return route.fulfill({json:{
        hourly:[{time, rain_mm:rain}], total_mm:rain, horizon_hours:horizon, threshold_mm:75,
        level:'monitor', recent_rain:{as_of:time, last_24h_mm:5, last_7d_mm:23},
        conditions:{time, temperature_c:29, humidity_pct:80, wind_kmh:11},
        meta:{mode:live?'LIVE':'DEMO', source_name:live?'Open-Meteo':'QA sample', is_simulated:!live,retrieved_at:time},
      }});
    });
    await page.goto('/en/farms');
    const farm = page.getByRole('combobox',{name:'Farm',exact:true});
    await farm.selectOption(located.id,{timeout:7000});
    await expect(farm).toHaveValue(located.id);
    const name = page.getByRole('textbox',{name:'Plot name',exact:true});
    await name.fill('New tomato plot',{timeout:7000});
    await expect(name).toHaveValue('New tomato plot');
    const created = page.waitForResponse(r => r.url().endsWith('/api/v1/plots') && r.request().method() === 'POST');
    await page.getByRole('button',{name:'Add plot',exact:true}).click({timeout:7000});
    const newPlot = await (await created).json();
    await page.getByRole('dialog').getByText('Done').click();
    await expect(page).toHaveURL(/\/en\/dashboard#plot-weather$/);
    const weather = page.getByRole('region',{name:'Weather for your plot'});
    await expect(page.getByLabel('Select plot',{exact:true})).toHaveValue(newPlot.id);
    await expect(weather.getByText('Sylhet location · New tomato plot')).toBeVisible();
    await expect(weather.getByRole('alert')).toContainText('Forecast unavailable for this window');
    expect(requests.every(url => url.pathname.includes(newPlot.id) && url.searchParams.get('mode') === 'LIVE')).toBeTruthy();
    fail = false;
    await weather.getByRole('button',{name:'Retry forecast'}).click();
    await expect(weather.getByText('Past 7 days',{exact:true})).toBeVisible();
    await expect(weather.getByText('23 mm',{exact:true})).toBeVisible();
    await expect(weather.getByText('29 °C',{exact:true})).toBeVisible();
    await expect(weather.getByRole('link',{name:/Weather data source and licence/})).toHaveAttribute('href','https://open-meteo.com/en/licence');
    await expect(weather.getByText('Open-Meteo',{exact:true})).toHaveCount(0);
    await weather.getByText('Hourly rain and preparedness',{exact:true}).click();
    const dryWindow = weather.getByRole('button',{name:'24 hours',exact:true});
    await dryWindow.click();
    await expect(dryWindow).toHaveAttribute('aria-pressed','true');
    await expect(dryWindow).toHaveCSS('font-weight','700');
    await expect(weather.getByText('No rain expected in the next 24 hours.',{exact:true})).toBeVisible();
    await expect(weather.locator('.chart')).toHaveCount(0);
    await weather.getByRole('button',{name:'72 hours',exact:true}).click();
    await expect(weather.getByText('Next 72 hours',{exact:true})).toBeVisible();
    await expect(weather.locator('.chart')).toBeVisible();
    await expect(weather.getByText('Rain readiness threshold for this plot is 75 mm in the selected window.')).toBeVisible();
    await page.route('**/weather/plots/*/district?*', route => {
      requests.push(new URL(route.request().url()));
      return route.fulfill({json:{scope:'district', hourly:[], total_mm:12,
        meta:{source_name:'QA district sample', is_simulated:true, freshness:'fresh'}}});
    });
    await page.getByLabel('Select plot',{exact:true}).selectOption(session.plot_id);
    await expect(weather.getByText('Sample weather',{exact:true})).toBeVisible();
    await expect(weather.getByText('Sylhet location · New tomato plot')).toHaveCount(0);
    expect(requests.some(url => url.pathname.endsWith('/' + session.plot_id + '/district'))).toBeTruthy();
  } finally { await request.delete(api+'/me',{headers}); }
});
