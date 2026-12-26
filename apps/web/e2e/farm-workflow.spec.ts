import {expect,test} from '@playwright/test';
import {openTestFarm,useSampleRain} from './farm-fixture';

test('original dashboard opens farm workflow and retains per-plot review progress',async({page})=>{
  await page.goto('/en');
  await useSampleRain(page);
  await openTestFarm(page);
  await expect(page.locator('.field-cover')).toBeVisible();
  await expect(page.getByRole('heading',{name:'Your farm toolkit'})).toBeVisible();
  await expect(page.locator('.field-desk')).toHaveCount(0);
  await page.locator('.toolkit-heading').getByRole('link',{name:'Farm workflow'}).click();
  await expect(page).toHaveURL(/\/en\/workflow$/);
  await expect(page.getByRole('heading',{name:'Farm workflow'})).toBeVisible();
  const panel=page.getByRole('region',{name:'Farm decision workflow'});
  await expect(panel.getByText('0/5 reviewed')).toBeVisible();
  await panel.getByRole('checkbox').first().check();
  await expect(panel.getByText('1/5 reviewed')).toBeVisible();
  await expect(panel.getByRole('link',{name:'Open Field Watch'})).toHaveAttribute('href',/\/en\/farms\/.+\/field-watch\/.+/);
  await panel.getByRole('link',{name:'Compare selling prices'}).click();
  await expect(page).toHaveURL(/\/en\/market$/);
  await page.goto('/en/workflow');
  await expect(panel.getByText('1/5 reviewed')).toBeVisible();
  await panel.getByRole('button',{name:'Reset progress'}).click();
  await expect(panel.getByText('0/5 reviewed')).toBeVisible();
});
