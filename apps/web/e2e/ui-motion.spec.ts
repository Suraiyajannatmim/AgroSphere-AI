import {expect, test} from '@playwright/test';

const api = process.env.E2E_API_URL || 'http://127.0.0.1:8333/api/v1';

test('the account headline rises phrase by phrase and stays readable in reduced motion', async({page})=>{
  await page.route('**/api/v1/auth/options', route => route.fulfill({json: {
    demo: true, signup: true, password_login: true,
    channels: {email: true, sms: false}, default_channel: 'email',
  }}));
  await page.setViewportSize({width:1280,height:800});
  await page.goto('/en');
  const art=page.locator('.account-farm-art');
  const coverImage=/\/bangladesh-fieldscape\.webp/;
  await expect(art).toHaveCSS('background-image',coverImage);
  await expect(art).toHaveCSS('animation-name','account-farm-arrive');
  const heading=page.getByRole('heading',{name:'Know your field. Grow smarter.'});
  const phrases=heading.locator('.account-headline-line > span');
  await expect(phrases).toHaveText(['Know your field.', 'Grow smarter.']);
  await expect(phrases.first()).toHaveCSS('animation-name','account-headline-enter');
  await expect(phrases.last()).toHaveCSS('animation-delay','0.22s');
  await expect.poll(() => phrases.last().evaluate(phrase =>
    phrase.getBoundingClientRect().top - phrase.parentElement!.getBoundingClientRect().top,
  )).toBe(0);
  const asset=await page.request.get('/bangladesh-fieldscape.webp');
  expect(asset.ok()).toBeTruthy();
  expect(asset.headers()['content-type']).toContain('image/webp');
  const modes=page.getByRole('group',{name:'Account options'});
  await modes.getByRole('button',{name:'Sign up',exact:true}).click();
  await expect(modes.getByRole('button',{name:'Sign up',exact:true})).toHaveAttribute('aria-pressed','true');
  const dialog = page.getByRole('dialog', {name:'Create your account'});
  await expect(dialog).toBeVisible();
  await expect(dialog).toHaveCSS('animation-name', /signup-arrive/);
  await expect(art).toHaveCount(0);
  await expect(page.getByRole('textbox',{name:'Full name'})).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await expect(modes.getByRole('button',{name:'Sign up',exact:true})).toBeFocused();
  await expect(art).toHaveCSS('background-image',coverImage);
  await expect(page.getByRole('textbox',{name:'Full name'})).toHaveCount(0);

  await page.setViewportSize({width:375,height:812});
  await page.goto('/bn');
  const bengaliHeading=page.getByRole('heading',{name:'নিজের জমি জানুন। বুদ্ধিমত্তায় চাষ করুন।'});
  const bengaliPhrases=bengaliHeading.locator('.account-headline-line > span');
  await expect(bengaliPhrases).toHaveText(['নিজের জমি জানুন।', 'বুদ্ধিমত্তায় চাষ করুন।']);
  await expect(bengaliPhrases.last()).toHaveCSS('animation-name','account-headline-enter');
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.goto('/bn');
  await expect(art).toHaveCSS('animation-name','none');
  await expect(bengaliPhrases.first()).toHaveCSS('animation-name','none');
  await expect(bengaliPhrases.last()).toHaveCSS('transform','none');
  const signup=page.getByRole('button',{name:'অ্যাকাউন্ট খুলুন',exact:true});
  await signup.click();
  await expect(page.getByRole('dialog')).toHaveCSS('animation-name','none');
  await expect(art).toHaveCount(0);
  await page.getByLabel('লিঙ্গ').selectOption({label:'বলতে চাই না'});
  await expect(page.getByRole('heading',{name:'অ্যাকাউন্ট তৈরি করুন'})).toHaveCSS('animation-name','none');
  await expect(page.getByRole('textbox',{name:'পুরো নাম'})).toBeVisible();
  const dimensions=await page.evaluate(()=>({
    viewport:document.documentElement.clientWidth, content:document.documentElement.scrollWidth,
  }));
  expect(dimensions.content).toBeLessThanOrEqual(dimensions.viewport);
});

test('workspace navigation keeps the session and respects reduced motion', async({page,request})=>{
  const demo=await request.post(api+'/test/farm',{data:{}});
  expect(demo.ok()).toBeTruthy();
  const {token}=await demo.json();
  try {
    await page.addInitScript(value=>localStorage.setItem('agrosphere-token',value),token);
    await page.goto('/en/market');
    await expect(page.getByRole('heading',{name:'Compare selling prices',exact:true})).toBeVisible();
    const sessionRequests:string[]=[];
    page.on('request',request=>{if(request.url().endsWith('/api/v1/me')) sessionRequests.push(request.url());});
    const main=page.locator('#main-content');
    await expect(main).toHaveCSS('animation-name','workspace-fade-in');
    await page.locator('.farm-rail').getByRole('link',{name:'Farm records',exact:true}).click();
    await expect(page.getByRole('heading',{name:'Farm records',exact:true})).toBeVisible();
    expect(sessionRequests).toEqual([]);
    await page.emulateMedia({reducedMotion:'reduce'});
    await expect(main).toHaveCSS('animation-name','none');
    await page.getByRole('link',{name:'Cash ledger',exact:true}).click();
    await expect(page.getByRole('heading',{name:'Plot cash ledger'})).toBeVisible();
    await expect(page.locator('.ui-plot-panel')).toHaveCSS('animation-name','none');
  } finally {
    await request.delete(api+'/me',{headers:{Authorization:'Bearer '+token}});
  }
});
