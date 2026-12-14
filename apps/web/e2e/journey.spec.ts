import {openTestFarm, useSampleRain} from './farm-fixture';
import {test,expect} from '@playwright/test';
test('farmer completes the connected software-first journey',async({page,request})=>{
 await page.goto('/en');
 await useSampleRain(page);
 await openTestFarm(page);
 await expect(page.getByRole('heading',{name:'My farm',exact:true})).toBeVisible();
 await expect(page.locator('.farm-rail')).toHaveCSS('background-color','rgb(21, 36, 55)');
 await expect(page.locator('.field-photo')).toHaveCSS('background-image',/bangladesh-fieldscape\.webp/);
 await expect(page.getByRole('region',{name:'Weather for your plot'})).toBeVisible();
 await page.getByRole('link',{name:'Check crop',exact:true}).click();
 // An intentionally flat, generated image exercises uncertainty without a licensed leaf photograph.
 const token=await page.evaluate(()=>localStorage.getItem('agrosphere-token'));
 const fixture=await request.get((process.env.AGROSPHERE_API_URL||'http://127.0.0.1:8000/api/v1')+'/health');expect(fixture.ok()).toBeTruthy();
 await expect(page.getByRole('button',{name:'Choose a photo'})).toBeEnabled();
 const capabilities=await (await request.get((process.env.AGROSPHERE_API_URL||'http://127.0.0.1:8000/api/v1')+'/doctor/capabilities')).json();
 if(capabilities.provider==='groq')await page.route('**/api/v1/doctor/cases', route=>{
   const request=route.request();
   if(request.method()==='POST'&&!request.postDataBuffer()?.includes(Buffer.from('name="screening_mode"'))) {
     return route.fulfill({status:503,json:{code:'VISION_UNAVAILABLE',message:'Vision is temporarily unavailable.'}});
   }
   return route.continue();
 });
 await page.locator('input[aria-label="Upload leaf photo"], input[aria-label="Upload crop photo"]').setInputFiles({name:'quality-fixture.png',mimeType:'image/png',buffer:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=','base64')});
 await page.getByRole('button',{name:'Screen & save observation'}).click();
 if(capabilities.provider==='groq')await page.getByRole('button',{name:'This is a leaf · use local screening'}).click();
 await expect(page.getByRole('heading',{name:'Unable to classify reliably'})).toBeVisible();
 await expect(page.getByRole('link',{name:'Open',exact:true})).toBeVisible();
 await page.getByRole('link',{name:'Home',exact:true}).click();
 const weather=page.getByRole('region',{name:'Weather for your plot'});
 await expect(weather.getByText('Sample weather',{exact:true})).toBeVisible();
 await weather.getByText('Hourly rain forecast',{exact:true}).click();
 await weather.getByRole('button',{name:'72 hours'}).click();
 await expect(weather.getByText('Next 72 hours',{exact:true})).toBeVisible();
 await page.getByRole('link',{name:'Prices',exact:true}).click();
 await page.getByLabel('Harvested quantity (kg)').fill('400');
 await page.getByLabel('Transport (BDT)').fill('500');
 await page.getByLabel('Handling (BDT)').fill('100');
 await page.getByLabel('Fees / storage (BDT)').fill('0');
 await page.getByLabel('Expected loss (%)').fill('0.5');
 await page.getByRole('button',{name:'Compare expected proceeds'}).click();
 await expect(page.getByText('৳16116.00',{exact:true})).toBeVisible();
 await expect(page.getByText('৳17708.00',{exact:true})).toBeVisible();
 await page.locator('.farm-rail summary').click();
 await expect(page.locator('.farm-rail').getByRole('link',{name:'Data and models',exact:true})).toHaveCount(0);
 await page.getByRole('link',{name:'Actions',exact:true}).click();await expect(page.getByText('Review your net selling comparison')).toBeVisible();
 await page.getByRole('link',{name:'Future devices',exact:false}).click();await page.getByRole('button',{name:'Register virtual device'}).click();await page.getByRole('button',{name:'Send simulated reading'}).click();await expect(page.getByText('SIMULATED_DATA',{exact:true})).toBeVisible();
 await page.getByRole('link',{name:'Home',exact:true}).click();
 await expect(page.getByRole('heading',{name:'My farm',exact:true})).toBeVisible();
 await expect(page.locator('.field-demo')).toHaveCount(0);
 await page.goto('/en/transparency');
 await expect(page.getByRole('heading',{name:'Data and models',exact:true})).toBeVisible();
 expect(token).toBeTruthy();
});
test('Bangla phone navigation exposes primary tasks and farm records',async({page})=>{
 await page.setViewportSize({width:360,height:800});
 await page.goto('/');
 await openTestFarm(page);
 await expect(page.getByRole('heading',{name:'আমার খামার',exact:true})).toBeVisible();
 const more=page.getByRole('button',{name:'আরও',exact:true});
 await more.click();
 const sheet=page.getByRole('dialog',{name:'আরও কাজ'});
 await expect(sheet.getByRole('link',{name:'খামারের খাতা'})).toBeVisible();
 await expect(sheet.getByRole('link',{name:'তথ্য ও মডেল',exact:true})).toHaveCount(0);
 await page.keyboard.press('Escape');
 await expect(more).toBeFocused();
 await page.getByRole('link',{name:'ফসল পরীক্ষা',exact:true}).click();
 await expect(page.getByRole('heading',{name:'ফসল পরীক্ষা',exact:true})).toBeVisible();
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBeTruthy();
});

