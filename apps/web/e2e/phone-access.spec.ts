import {test,expect} from '@playwright/test';

test('public button phone demo explains its limits and switches channels', async ({page})=>{
  await page.goto('/en/phone-access');
  await expect(page.getByRole('heading',{name:'Farming intelligence for every phone.'})).toBeVisible();
  await expect(page.getByText('No telecom number, SMS gateway or live voice service is connected.',{exact:false})).toBeVisible();
  await page.getByRole('button',{name:'Show simulated reply'}).click();
  await expect(page.getByText('A: ৳3,900. B: ৳3,700.',{exact:false})).toBeVisible();
  await page.getByRole('button',{name:'Bangla voice / IVR',exact:false}).click();
  await expect(page.getByText('Example call transcript')).toBeVisible();
  await expect(page.getByText('Choose a topic and preview the reply.')).toBeVisible();
  await page.getByRole('button',{name:'Weather guidance'}).click();
  await page.getByRole('button',{name:'Show simulated reply'}).click();
  await expect(page.getByText('No live weather reading is available',{exact:false})).toBeVisible();
  await page.getByRole('link',{name:'বাংলা'}).click();
  await expect(page.getByRole('heading',{name:'সব ফোনে কৃষির তথ্য।'})).toBeVisible();
  await expect(page.getByText('পরিকল্পিত সেবা · ইন্টার‍্যাক্টিভ ডেমো')).toBeVisible();
});

test('button phone preview fits small screens',async({page})=>{
  await page.setViewportSize({width:360,height:800});
  await page.goto('/bn/phone-access');
  await expect(page.getByRole('heading',{name:'সব ফোনে কৃষির তথ্য।'})).toBeVisible();
  await page.getByRole('button',{name:'ইউএসএসডি মেনু',exact:false}).click();
  await page.getByRole('button',{name:'নমুনা উত্তর দেখুন'}).click();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
});
