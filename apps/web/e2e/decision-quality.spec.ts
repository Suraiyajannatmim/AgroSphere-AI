import {openTestFarm, useSampleRain} from './farm-fixture';
import {expect, test} from '@playwright/test';

// These cases create isolated demo conversations. Never use a live API here.
const api = process.env.E2E_API_URL || 'http://127.0.0.1:8000/api/v1';
test('saved selling plan and hypothetical loss appear together in plot chat', async ({page,request,baseURL}) => {
  test.skip(!baseURL || ![api,baseURL].every(url=>['localhost','127.0.0.1'].includes(new URL(url).hostname)));
  const {token, plot_id} = await (await request.post(api+'/test/farm', {data:{}})).json();
  const headers = {Authorization:'Bearer '+token};
  const plan = await request.post(api+'/rescue/plans', {headers, data:{
    plot_id, scenario_mode:'DEMO', ready_to_sell:true, harvested_kg:'100', cold_storage:true,
    hold_price_bdt:'50', hold_loss_pct:'10', storage_cost_bdt:'400',
    options:[{label:'Local',price_bdt:'42',transport_bdt:'300'}],
  }});
  expect(plan.ok()).toBeTruthy();
  await page.route('**/api/v1/**', route=>route.request().url().startsWith(api+'/')?route.continue():route.abort());
  await page.addInitScript(t=>localStorage.setItem('agrosphere-token',t), token);
  await page.goto('/en/dashboard');
  await page.getByRole('button',{name:'Farmer chat',exact:true}).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('textbox').fill('Should I sell now or wait?');
  await dialog.getByRole('textbox').press('Enter');
  for (const term of ['Simulated sale plan','৳3900.00','৳4100.00','৳47.78/kg','hypothetical','14.00%','৳200.00']) {
    await expect(dialog).toContainText(term);
  }
  await expect(dialog.getByRole('link',{name:'Open sale planner'})).toHaveAttribute('href','/en/agrorescue');
});
for (const bn of [false, true]) {
  test(`rain and buyer decisions agree with the demo evidence (${bn ? 'bn' : 'en'})`, async ({page, baseURL}) => {
    const local = (url: string) => ['127.0.0.1', 'localhost'].includes(new URL(url).hostname);
    test.skip(!baseURL || !local(baseURL) || !local(api), 'Only run against the local QA stack');
    await page.route('**/api/v1/**', route => route.request().url().startsWith(api + '/') ? route.continue() : route.abort());
    await page.goto(bn ? '/bn' : '/en');
    await useSampleRain(page);
    await openTestFarm(page);
    await expect(page.getByText(bn ? '১১৪ মিমি' : '114 mm', {exact:true})).toBeVisible({timeout:12000});
    await page.getByRole('button', {name: bn ? 'কৃষি সহায়ক' : 'Farmer chat', exact:true}).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByRole('button', {name: bn ? 'বৃষ্টির আগে কী প্রস্তুতি নেব?' : 'How should I prepare for rain?'}).click();
    await expect(dialog).toContainText(bn ? '১১৪ মিমি' : '114 mm');
    await expect(dialog).toContainText(bn ? 'নমুনা' : 'simulated');
    const input = dialog.getByRole('textbox');
    await input.fill(bn
      ? '১০০ কেজি টমেটো। এক ক্রেতা কেজি ৪০ টাকা দেন, খরচ ১০০ টাকা। অন্যজন কেজি ৪৫ টাকা দেন, খরচ ৮০০ টাকা। আর কোনো খরচ নেই। কোনটিতে হাতে বেশি থাকবে?'
      : 'I have 100 kg of tomatoes. Buyer A offers 40 BDT/kg and costs me 100 BDT in transport. Buyer B offers 45 BDT/kg and costs me 800 BDT in transport. All other costs are zero. Which buyer leaves me more money?');
    await input.press('Enter');
    for (const term of bn ? ['৳২০০', '৳৩৯০০', '৳৩৭০০', '১৪০ কেজি'] : ['৳200', '৳3900', '৳3700', '140 kg']) {
      await expect(dialog).toContainText(term);
    }
    await input.fill(bn
      ? '১০০ কেজি টমেটো। দুই ক্ষেত্রেই ১০% ক্ষতি। ক্রেতা এ কেজি ৪০ টাকা দেন, খরচ ১০০ টাকা। ক্রেতা বি কেজি ৪৫ টাকা দেন, খরচ ৮০০ টাকা।'
      : '100 kg harvested, both lose 10%. Buyer A offers 40 BDT/kg, transport 100. Buyer B offers 45 BDT/kg, transport 800.');
    await input.press('Enter');
    for (const term of bn ? ['৯০ কেজি', '৳২৫০', '৳৩৫০০', '৳৩২৫০'] : ['90 kg', '৳250', '৳3500', '৳3250']) {
      await expect(dialog).toContainText(term);
    }
  });
}
