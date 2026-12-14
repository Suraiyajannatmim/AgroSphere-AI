import {readFile} from 'node:fs/promises';
import {expect, test} from '@playwright/test';

test('a signed-in grower sees their private profile photo on desktop and phone', async ({page}) => {
  const photo = await readFile('public/crops/tomato.jpg');
  const ownerToken = 'fixture-photo-owner';
  const otherToken = 'fixture-profile-without-photo';
  await page.addInitScript(token=>localStorage.setItem('agrosphere-token', token), ownerToken);
  await page.route('**/api/v1/**', async route=>{
    const path = new URL(route.request().url()).pathname;
    const owner = route.request().headers()['authorization'] === 'Bearer ' + ownerToken;
    if (path.endsWith('/me/signup-photo')) {
      expect(owner).toBe(true);
      await route.fulfill({body:photo,contentType:'image/jpeg',headers:{'Cache-Control':'no-store'}});
    } else if (path.endsWith('/me')) {
      await route.fulfill({json:{
        id:owner?'fixture-owner':'fixture-second-grower', name:owner?'Photo owner':'Another grower',
        role:'farmer', email:'fixture@example.test', has_signup_photo:owner,
        preferences:{language:'en',theme:'light',retraining_consent:false},
      }});
    } else {
      await route.fulfill({json:[]});
    }
  });

  await page.setViewportSize({width:1280,height:800});
  expect((await page.goto('/en/dashboard'))?.ok()).toBe(true);
  const rail = page.locator('.farm-rail');
  const avatar = rail.getByRole('img',{name:'Your profile photo'});
  await expect(avatar).toBeVisible();
  await expect.poll(()=>avatar.evaluate((image:HTMLImageElement)=>image.naturalWidth)).toBeGreaterThan(0);
  const photoUrl = await avatar.getAttribute('src');
  expect(photoUrl).toMatch(/^blob:/);
  await expect(rail.getByRole('link',{name:/Photo owner/})).toBeInViewport();

  await page.setViewportSize({width:390,height:850});
  await page.getByRole('button',{name:'More',exact:true}).click();
  const sheet = page.getByRole('dialog',{name:'More tools'});
  await expect(sheet.getByRole('img',{name:'Your profile photo'})).toHaveAttribute('src',photoUrl!);
  await sheet.getByRole('button',{name:'Close menu'}).click();

  await page.evaluate(token=>{
    localStorage.setItem('agrosphere-token',token);
    window.dispatchEvent(new Event('agrosphere-session'));
  },otherToken);
  await page.getByRole('button',{name:'More',exact:true}).click();
  await expect(sheet.getByRole('link',{name:/Another grower/})).toBeVisible();
  await expect(sheet.getByRole('img',{name:'Your profile photo'})).toHaveCount(0);
  await expect.poll(()=>page.evaluate(url=>fetch(url!).then(()=>false,()=>true),photoUrl)).toBe(true);
});

test('the profile editor saves details, adds and replaces a photo, then removes it', async ({page, request}) => {
  const api = process.env.E2E_API_URL || 'http://127.0.0.1:8333/api/v1';
  const demo = await request.post(api + '/test/farm', {data: {name: 'Profile QA'}});
  expect(demo.ok()).toBeTruthy();
  const {token} = await demo.json();
  const headers = {Authorization: 'Bearer ' + token};
  await page.addInitScript(value => localStorage.setItem('agrosphere-token',value), token);
  try {
    await page.setViewportSize({width:1280,height:800});
    await page.goto('/en/dashboard');
    await page.locator('.farm-rail').getByRole('link',{name:/Profile QA/}).click();
    await expect(page).toHaveURL(/settings\/profile$/);
    const editor = page.getByRole('region',{name:'Edit profile'});
    await editor.getByLabel('Full name').fill('Updated Grower');
    await editor.getByLabel('Age',{exact:true}).fill('32');
    await editor.getByLabel('Address',{exact:true}).fill('Updated sample address');
    const picker = editor.getByLabel('Profile photo (optional)',{exact:true});
    await picker.setInputFiles('public/crops/tomato.jpg');
    await editor.getByRole('button',{name:'Save profile'}).click();
    await expect(editor.getByRole('status')).toContainText('Profile saved');
    const rail = page.locator('.farm-rail');
    const avatar = rail.getByRole('img',{name:'Your profile photo'});
    await expect(rail.getByRole('link',{name:/Updated Grower/})).toBeVisible();
    await expect(avatar).toHaveAttribute('src',/^blob:/);
    const first = await avatar.getAttribute('src');
    await picker.setInputFiles('public/crops/potato.jpg');
    await editor.getByRole('button',{name:'Save profile'}).click();
    await expect(avatar).toHaveAttribute('src',/^blob:/);
    await expect(avatar).not.toHaveAttribute('src',first!);
    await page.reload();
    await expect(editor.getByRole('textbox',{name:'Address',exact:true})).toHaveValue('Updated sample address');
    await editor.getByLabel('Remove current photo').check();
    await editor.getByRole('button',{name:'Save profile'}).click();
    await expect(editor.getByRole('status')).toContainText('Profile saved');
    await expect(avatar).toHaveCount(0);
  } finally {
    await request.delete(api+'/me',{headers});
  }
});
