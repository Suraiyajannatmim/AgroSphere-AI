import {expect,test} from '@playwright/test';

const api = process.env.E2E_API_URL || 'http://127.0.0.1:8333/api/v1';

test('a farmer saves a private boundary and enables satellite monitoring',async ({page,request}) => {
  const demo = await request.post(api+'/test/farm',{data:{name:'Field Watch browser QA'}});
  expect(demo.ok()).toBeTruthy();
  const {token,plot_id:plotId} = await demo.json();
  const headers = {Authorization:'Bearer '+token};
  const [farm] = await (await request.get(api+'/farms',{headers})).json();
  await page.addInitScript(value=>localStorage.setItem('agrosphere-token',value),token);

  try {
    await page.setViewportSize({width:390,height:844});
    await page.goto('/en/farms/'+farm.id);
    await page.getByRole('link',{name:'Field Watch'}).click();
    await expect(page).toHaveURL(new RegExp('field-watch/'+plotId+'$'));
    const map = page.getByRole('region',{name:'Plot boundary map'});
    await expect(map.getByRole('button',{name:'Zoom in'})).toBeVisible();
    const canvas = map.locator('canvas');
    for (const [x,y] of [[90,100],[150,100],[135,155]]) {
      await canvas.click({position:{x,y}});
    }
    await expect(page.getByText('3 corners added')).toBeVisible();
    await page.getByRole('button',{name:'Start over'}).click();
    await page.getByText('Enter a corner by coordinates',{exact:true}).click();
    for (const [lat,lon] of [[25.8013,89.6223],[25.8013,89.6239],[25.80265,89.6239],[25.80265,89.6223]]) {
      await page.getByLabel('Latitude',{exact:true}).fill(String(lat));
      await page.getByLabel('Longitude',{exact:true}).fill(String(lon));
      await page.getByRole('button',{name:'Add corner'}).click();
    }
    await expect(page.getByText('4 corners added')).toBeVisible();
    await page.getByRole('button',{name:'Save boundary'}).click();
    await expect(page.getByText('Monitoring is paused')).toBeVisible();
    await page.getByRole('button',{name:'Enable monitoring'}).click();
    await expect(page.getByRole('button',{name:'Pause monitoring'})).toBeVisible();
    await expect(page.getByText('Satellite check queued',{exact:true})).toBeVisible();
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBeTruthy();
    const state = await (await request.get(api+'/plots/'+plotId+'/field-watch',{headers})).json();
    expect(state.boundary.vertices).toHaveLength(4);
    expect(state.boundary.enabled).toBeTruthy();
    expect(state.boundary.next_report_at).toBeTruthy();
  } finally {
    await request.delete(api+'/me',{headers});
  }
});
