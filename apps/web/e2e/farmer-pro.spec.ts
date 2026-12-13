import {expect, test} from '@playwright/test';

const api = process.env.E2E_API_URL || 'http://127.0.0.1:8000/api/v1';
for (const bn of [true,false]) {
  const locale = bn ? 'bn' : 'en';
  test.describe('Free Farmer Pro · '+locale, () => {
    test.use({timezoneId:bn?'Asia/Dhaka':'America/Los_Angeles',
      viewport:bn?{width:360,height:780}:{width:1366,height:800}});
    test('demo farmer can join, see saved cash, leave and keep records', async ({page,request,baseURL}) => {
      test.skip(!baseURL || ![api,baseURL].every(url=>['localhost','127.0.0.1'].includes(new URL(url).hostname)));
      await page.route('**/api/v1/**',route=>route.request().url().startsWith(api+'/')?route.continue():route.abort());
      await page.goto('/'+locale);
      await page.getByRole('button',{name:bn?'ডেমো খামার দেখুন':'Explore a demo farm'}).click();
      await expect(page.getByRole('heading',{name:bn?'আমার খামার':'My farm',exact:true})).toBeVisible();
      const token = await page.evaluate(()=>localStorage.getItem('agrosphere-token'));
      const headers = {Authorization:'Bearer '+token};
      const [plot] = await (await request.get(api+'/plots',{headers})).json();
      const ledger = api+'/farm-tools/plots/'+plot.id;
      const {today} = await (await request.get(ledger,{headers})).json();
      await page.goto('/'+locale+'/settings');
      await page.getByRole('link',{name:bn?'ফার্মার প্রো · বিনামূল্যে':'Farmer Pro · Free'}).click();
      await expect(page).toHaveURL(new RegExp('/'+locale+'/settings/subscription$'));
      const join = page.getByRole('button',{name:bn?'বিনামূল্যে যোগ দিন':'Join for free'});
      await join.click();
      await expect(page.getByText(bn?/এই সময়ে কোনো হিসাব নেই/:/No entries in this period/)).toBeVisible();
      const result = await request.post(ledger+'/ledger',{headers,data:{
        kind:'receipt',category:'sale',label:'Test harvest',amount_bdt:'123.45',date:today,
      }});
      expect(result.status()).toBe(201);
      await page.reload();
      await expect(page.locator('dd').last()).toHaveText(bn?'৳১২৩.৪৫':'৳123.45');
      await expect(page.locator('.farm-tool-list')).toContainText(plot.name);
      expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBe(true);
      await page.getByRole('link',{name:bn?'আয়-ব্যয়ের খাতা খুলুন':'Open cash ledger'}).click();
      await expect(page.getByRole('heading',{name:bn?'জমির আয়-ব্যয়ের খাতা':'Plot cash ledger'})).toBeVisible();
      await page.goto('/'+locale+'/settings/subscription');
      await page.getByRole('button',{name:bn?'সদস্যপদ ছাড়ুন':'Leave Farmer Pro'}).click();
      await expect(join).toBeEnabled();
      await expect(page.locator('.farm-tool-list')).toHaveCount(0);
      expect((await (await request.get(ledger,{headers})).json()).ledger).toHaveLength(1);
    });
  });
}
