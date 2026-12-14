import {expect,test} from '@playwright/test';

const api=process.env.AGROSPHERE_API_URL||'http://127.0.0.1:8000/api/v1';

test('a potato plot without wholesale records can estimate using an entered price',async({page,request})=>{
  const demo=await request.post(api+'/test/farm',{data:{name:'Market test grower'}});
  expect(demo.ok()).toBeTruthy();
  const {token}=await demo.json();
  const headers={Authorization:'Bearer '+token};
  try{
    const [farm]=await (await request.get(api+'/farms',{headers})).json();
    const added=await request.post(api+'/plots',{headers,data:{
      farm_id:farm.id,name:'Potato plot',crop:'potato',area_acres:'0.5',
    }});
    expect(added.ok()).toBeTruthy();
    const plot=await added.json();
    await page.addInitScript(value=>localStorage.setItem('agrosphere-token',value),token);
    await page.goto('/en/market');
    await page.getByRole('combobox',{name:'Select plot'}).selectOption(plot.id);
    await expect(page.getByRole('heading',{name:'Recorded prices · Potato'})).toBeVisible();
    await expect(page.getByText('No saved quotes for this crop and price type.',{exact:false})).toBeVisible();
    await expect(page.getByRole('link',{name:'Open DAM daily price report'})).toHaveAttribute('href',/market\.dam\.gov\.bd\/market_daily_price_report/);
    const enteredPrice=page.getByLabel('Your quoted price (BDT/kg)');
    await enteredPrice.fill('40');
    await page.getByLabel('Harvested quantity (kg)').fill('100');
    await page.getByLabel('Expected loss (%)').fill('5');
    await page.getByLabel('Transport (BDT)').fill('400');
    await page.getByLabel('Handling (BDT)').fill('50');
    await page.getByLabel('Fees / storage (BDT)').fill('50');
    const estimate=page.getByRole('button',{name:'Estimate with this price'});
    await estimate.click();
    await expect(page.getByText('৳3300.00',{exact:true})).toBeVisible();
    await expect(page.getByText('Price you entered',{exact:true})).toBeVisible();
    await expect(page.getByRole('row',{name:/Your price estimate/})).toHaveCount(0);
    await page.getByLabel('Harvested quantity (kg)').fill('0.05');
    await expect(page.getByText('Inputs changed.',{exact:false})).toBeVisible();
    await estimate.click();
    await expect(page.getByText('৳-498.10',{exact:true})).toBeVisible();
    await page.getByRole('combobox',{name:'Price type'}).selectOption('retail');
    await expect(enteredPrice).toHaveValue('');
  }finally{
    await request.delete(api+'/me',{headers});
  }
});
