import {expect,test} from '@playwright/test';

test('button phone demo dials sample code, reads every menu, and ends without a network request',async({page})=>{
  await page.goto('/en/demo');
  await page.getByRole('link',{name:'Button phone demo'}).click();
  await expect(page.getByRole('heading',{name:'Farming on a button phone'})).toBeVisible();
  const api:string[]=[];page.on('request',r=>{if(r.url().includes('/api/v1/'))api.push(r.url());});
  const press=async(k:string)=>page.getByRole('button',{name:'Key '+k,exact:true}).click();
  const send=()=>page.getByRole('button',{name:'Send or call'}).click();
  await send();await expect(page.getByRole('alert')).toBeVisible();
  for(const k of '*123#')await press(k);
  await send();await expect(page.getByText('Gazipur sample farm',{exact:true})).toBeVisible();
  for(const [i,expected] of ['Tomato: sample assessment uncertain','East zone: sample NDVI','Sample rain: 12 mm','Sample tomato prices','Inspect leaves, check the east zone'].entries()){
    await press(String(i+1));await send();await expect(page.getByText(expected,{exact:false})).toBeVisible();
    await press('0');await send();
  }
  await expect(page.getByText('5/5 services explored')).toBeVisible();
  await page.getByRole('button',{name:'End session'}).click();await expect(page.getByText('Session ended',{exact:true})).toBeVisible();
  await page.getByRole('button',{name:'Restart demo'}).click();await expect(page.getByText('0/5 services explored')).toBeVisible();
  expect(api).toEqual([]);
});
test('Bangla phone demo fits mobile and supports keypad',async({page})=>{
  await page.setViewportSize({width:360,height:800});
  await page.goto('/bn/phone-demo');
  for(const k of '*123#')await page.getByRole('button',{name:'Key '+k,exact:true}).click();
  await page.getByRole('button',{name:'পাঠান বা কল'}).click();
  await expect(page.getByText('গাজীপুর নমুনা খামার',{exact:true})).toBeVisible();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  await page.screenshot({path:'/tmp/agro-phone-mobile.png',fullPage:true});
});
