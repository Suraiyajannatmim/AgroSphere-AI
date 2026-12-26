import {expect, test} from '@playwright/test';
import {openTestFarm, useSampleRain} from './farm-fixture';

test('farm workspace lenses, evidence, and tool filters use the selected plot', async({page})=>{
  await page.goto('/en');
  await useSampleRain(page);
  await openTestFarm(page);
  const workspace=page.getByRole('region',{name:'Interactive farm workspace'});
  const inspector=page.locator('#fd-lens-panel');
  await expect(workspace.getByRole('heading',{name:'Tomato plot · A'})).toBeVisible();
  await expect(workspace.getByRole('button',{name:'Crop care'})).toHaveAttribute('aria-pressed','true');
  await expect(inspector.getByRole('link',{name:'Check a photo'})).toHaveAttribute('href','/en/agrodoctor');
  await expect(workspace.getByText('Illustrative field scene · not satellite imagery')).toBeVisible();
  await expect(page.locator('.fd-stage-line li[aria-current=step]')).toHaveText('Vegetative');
  await expect(page.getByText('Start your first crop screening')).toBeVisible();
  await workspace.getByRole('button',{name:'Soil & water'}).click();
  await expect(inspector.getByRole('link',{name:'Open Field Watch'})).toHaveAttribute('href',/\/en\/farms\/[^/]+\/field-watch\/[^/]+$/);
  await inspector.getByRole('link',{name:'View plot weather'}).click();
  await expect(page).toHaveURL(/#plot-weather$/);
  await expect(page.getByRole('region',{name:'Weather for your plot'})).toBeVisible();
  await workspace.getByRole('button',{name:'Harvest & sell'}).click();
  await expect(inspector.getByRole('link',{name:'Open price comparison'})).toHaveAttribute('href','/en/market');
  await expect(inspector.getByText('Market price estimates are not guaranteed earnings.')).toBeVisible();
  const tools=page.getByRole('region',{name:'Farm tools',exact:true});
  await tools.getByRole('button',{name:'Records',exact:true}).click();
  await expect(tools.getByRole('link',{name:/Farm report/})).toBeVisible();
  await expect(tools.getByRole('link',{name:/Crop doctor/})).toHaveCount(0);
  await tools.getByRole('textbox',{name:'Find a tool'}).fill('offline');
  await expect(tools.getByRole('link',{name:/Offline notebook/})).toBeVisible();
  await expect(tools.getByRole('link',{name:/Farm report/})).toHaveCount(0);
  await tools.getByRole('textbox',{name:'Find a tool'}).fill('no matches here');
  await expect(tools.getByText(/No matching tools/)).toBeVisible();
  await tools.getByRole('button',{name:'Clear search'}).click();
  await expect(tools.getByRole('link',{name:/Farm report/})).toBeVisible();
  await workspace.getByRole('button',{name:'Ask AI about this plot'}).click();
  // The existing FarmerChat dialog remains the destination of the contextual action.
  await expect(page.getByRole('dialog')).toBeVisible();
});

test('Bangla phone workspace is responsive with reduced motion and dark mode', async({page})=>{
  await page.setViewportSize({width:360,height:800});
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.goto('/bn');
  await openTestFarm(page);
  await expect(page.getByRole('heading',{name:'আমার খামার',exact:true})).toBeVisible();
  await page.getByRole('button',{name:'মাটি ও পানি',exact:true}).click();
  await expect(page.getByRole('link',{name:'জমির নজরদারি খুলুন'})).toBeVisible();
  await expect(page.locator('.fd-inspector-content')).toHaveCSS('animation-name','none');
  await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBe(true);
  await page.getByRole('button',{name:'আরও',exact:true}).click();
  await page.getByRole('dialog',{name:'আরও কাজ'}).getByRole('button',{name:'গাঢ় থিম',exact:true}).click();
  await page.getByRole('button',{name:'মেনু বন্ধ করুন'}).click();
  await expect(page.locator('html')).toHaveClass(/\bdark\b/);
  await expect(page.getByRole('link',{name:'জমির নজরদারি খুলুন'})).toBeVisible();
  await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBe(true);
});
