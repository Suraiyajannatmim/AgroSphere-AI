import {test,expect} from '@playwright/test';

test('judge demo completes flow and shares dynamic calculation with phone',async({page})=>{
  await page.goto('/en/judge-demo');
  await expect(page.getByText('Rahim’s vegetable farm')).toBeVisible();
  await page.getByRole('button',{name:'Review crop health'}).click();
  await page.getByRole('button',{name:'Open example screening'}).click();
  await page.getByRole('button',{name:'Save follow-up task'}).click();
  await expect(page.getByRole('button',{name:'Follow-up saved in demo'})).toBeDisabled();
  await page.getByRole('button',{name:'Continue to direct market'}).click();
  await page.getByRole('button',{name:'Publish sample listing'}).click();
  await expect(page.getByText('Sample listing published')).toBeVisible();
  await page.getByRole('button',{name:'Compare the two offers'}).click();
  await expect(page.getByText('Extra proceeds: ৳208')).toBeVisible();
  await page.getByRole('spinbutton',{name:'Saleable quantity (kg)'}).fill('500');
  await expect(page.getByText('Extra proceeds: ৳200')).toBeVisible();
  await page.getByRole('button',{name:'Save selling plan'}).click();
  await page.getByRole('button',{name:'See the same answer on a button phone'}).click();
  await page.getByRole('button',{name:'Run phone simulation'}).click();
  await expect(page.getByText('B: ৳20,600.',{exact:false})).toBeVisible();
  await page.getByRole('button',{name:'Reset demo'}).click();
  await expect(page.getByText('Rahim’s vegetable farm')).toBeVisible();
});
