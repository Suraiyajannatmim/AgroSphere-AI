import {openTestFarm} from './farm-fixture';
import {test, expect} from '@playwright/test';

const accountOptions = {
  demo: true, signup: true, password_login: true,
  channels: {email: false, sms: false}, default_channel: 'phone',
};

test('signup shows field warnings and creates a customer session without a code', async ({page}) => {
  const email = `customer-${crypto.randomUUID()}@example.com`;
  const password = 'Test-customer-9842';
  const customer = {id: 'browser-customer', email, role: 'customer', name: 'Test Customer'};
  let signupCount = 0;
  const otpRequests: string[] = [];
  page.on('request', request => {
    if (new URL(request.url()).pathname.includes('/auth/otp/')) otpRequests.push(request.url());
  });
  await page.route('**/api/v1/auth/options', route => route.fulfill({json: accountOptions}));
  await page.route('**/api/v1/auth/signup', route => {
    signupCount += 1;
    expect(route.request().method()).toBe('POST');
    const data = route.request().postDataJSON();
    expect(data).toEqual({contact: email, profile: expect.objectContaining({
      name: 'Test Customer', age: 29, role: 'customer', address: 'Sample address', gender: 'skip',
      password, confirm_password: password,
    })});
    expect(data.profile).not.toHaveProperty('present_address');
    expect(data.profile).not.toHaveProperty('ward_number');
    expect(data.profile).not.toHaveProperty('photo_base64');
    return route.fulfill({json: {token: 'test-signup-session', user: customer}});
  });
  await page.route('**/api/v1/auth/password', route => {
    expect(route.request().postDataJSON()).toEqual({contact: email, password});
    return route.fulfill({json: {token: 'test-password-session', user: customer}});
  });
  await page.route('**/api/v1/me', route => route.fulfill({json: {...customer, preferences: {}}}));
  await page.route('**/api/v1/plots', route => route.fulfill({json: []}));
  await page.goto('/en/marketplace/auth');
  const accountForm = page.locator('.account-form');
  await page.getByRole('button', {name: 'Sign up', exact: true}).click();
  const create = page.getByRole('button', {name: 'Create account'});
  await expect(page.getByRole('button', {name: 'Send verification code'})).toHaveCount(0);
  await create.click();
  await expect(accountForm.getByRole('alert')).toContainText('Check the highlighted fields');
  await expect(page.getByLabel('Full name')).toHaveAttribute('aria-invalid', 'true');
  await expect(page.getByLabel('Full name')).toHaveCSS('border-top-color', 'rgb(166, 37, 31)');
  await expect(page.locator('textarea[name=address]')).toHaveAttribute('aria-invalid', 'true');
  expect(signupCount).toBe(0);
  await page.getByLabel('Full name').fill('Test Customer');
  await page.getByLabel('Age in years').fill('২৯');
  const role = page.getByRole('group', {name:'Account type'});
  await role.getByRole('radio', {name:'Farmer'}).check();
  await expect(role.getByRole('radio', {name:'Farmer'})).toBeChecked();
  await role.getByRole('radio', {name:'Customer'}).check();
  await page.getByLabel('Bangladesh national ID number').fill('0123456789012');
  await page.getByLabel('Gender').selectOption({label: 'Prefer not to say'});
  await expect(page.getByLabel('Present address')).toHaveCount(0);
  await expect(page.getByLabel('Ward number')).toHaveCount(0);
  await page.locator('textarea[name=address]').fill('Sample address');
  await expect(page.getByLabel('Profile photo (optional)', {exact:true})).not.toHaveAttribute('required', '');
  await page.getByLabel('Set password').fill(password);
  const confirmation = page.getByLabel('Confirm password');
  await confirmation.fill('mismatched typed password');
  await expect(page.getByText('Passwords do not match.', {exact:true})).toBeVisible();
  await expect(confirmation).toHaveAttribute('aria-invalid', 'true');
  await page.getByLabel('Email or phone number').fill(email);
  await create.click();
  await expect(page.getByLabel('Confirm password')).toHaveAttribute('aria-invalid', 'true');
  expect(signupCount).toBe(0);
  await confirmation.fill(password);
  await expect(page.getByText('Passwords match.', {exact:true})).toBeVisible();
  await expect(confirmation).toHaveAttribute('aria-invalid', 'false');
  await page.getByLabel('Set password').fill(password + 'x');
  await expect(page.getByText('Passwords do not match.', {exact:true})).toBeVisible();
  await page.getByLabel('Set password').fill(password);
  await create.click();
  await expect(page).toHaveURL(/\/en\/marketplace$/);
  expect(signupCount).toBe(1);
  expect(otpRequests).toEqual([]);
  expect(await page.evaluate(() => localStorage.getItem('agrosphere-token'))).toBe('test-signup-session');
  await page.evaluate(() => localStorage.removeItem('agrosphere-token'));
  await page.goto('/en');
  await expect(page.getByRole('combobox')).toHaveCount(0);
  await page.getByLabel('Email or phone number').fill(email);
  await page.getByLabel('Password', {exact: true}).fill(password);
  await page.locator('form').getByRole('button', {name: 'Sign in', exact: true}).click();
  await expect(page).toHaveURL(/\/en\/marketplace$/);
  expect(await page.evaluate(() => localStorage.getItem('agrosphere-token'))).toBe('test-password-session');
});

test('the shared sign-in field recognizes a Bangladesh phone number typed in Bangla', async ({page}) => {
  await page.route('**/api/v1/auth/options', route => route.fulfill({json: accountOptions}));
  await page.route('**/api/v1/auth/password', route => {
    expect(route.request().postDataJSON()).toEqual({contact:'+8801712345678', password:'Test password'});
    return route.fulfill({status:401,json:{message:'Invalid contact or password'}});
  });
  await page.goto('/en');
  await page.getByLabel('Email or phone number').fill('০১৭১২৩৪৫৬৭৮');
  await page.getByLabel('Password',{exact:true}).fill('Test password');
  await page.locator('form').getByRole('button',{name:'Sign in',exact:true}).click();
  await expect(page.locator('.account-form').getByRole('alert')).toContainText('The contact or password is incorrect.');
});

test('disabled signup keeps sign-in without offering guest access', async ({page}) => {
  await page.route('**/api/v1/auth/options', route => route.fulfill({json: {
    ...accountOptions, signup: false,
  }}));
  await page.goto('/en');
  await page.getByRole('button', {name: 'Sign up', exact: true}).click();
  await expect(page.getByRole('status')).toContainText('Signup is unavailable');
  await expect(page.getByLabel('Full name')).toHaveCount(0);
  await expect(page.getByRole('button', {name: 'Explore a demo farm'})).toHaveCount(0);
  await page.getByRole('button', {name: 'Sign in', exact: true}).click();
  await expect(page.getByLabel('Password', {exact: true})).toBeVisible();
});

for (const {locale, viewport, demo, signOut, signUp} of [
  {locale:'en', viewport:{width:1440,height:768}, demo:'Explore a demo farm', signOut:'Sign out', signUp:'Sign up'},
  {locale:'bn', viewport:{width:360,height:780}, demo:'ডেমো খামার দেখুন', signOut:'বের হন', signUp:'অ্যাকাউন্ট খুলুন'},
]) {
  test(`anonymous dashboard access requires sign-in even with legacy options (${locale})`, async ({page}) => {
    await page.setViewportSize(viewport);
    await page.route('**/api/v1/auth/options', route => route.fulfill({json: accountOptions}));
    await page.goto(`/${locale}/dashboard`);
    await expect(page.locator('.account-form input[type=password]')).toBeVisible();
    await expect(page.getByRole('button', {name: demo})).toHaveCount(0);
    await expect(page.locator('.farm-top')).toHaveCount(0);
    expect(await page.evaluate(() => localStorage.getItem('agrosphere-token'))).toBeNull();
  });

  test(`dashboard sign-out is visible and returns to account access (${locale})`, async ({page}) => {
    await page.setViewportSize(viewport);
    await page.goto(`/${locale}`);
    await expect(page.getByRole('button', {name:signUp, exact:true})).toBeVisible();
    await expect(page.getByRole('button', {name:demo, exact:true})).toHaveCount(0);
    await openTestFarm(page);
    await expect(page).toHaveURL(new RegExp(`/${locale}/dashboard$`));
    const button = page.locator('.farm-top').getByRole('button', {name:signOut, exact:true});
    await expect(button).toBeInViewport({ratio:1, timeout:8000});
    const [logout] = await Promise.all([
      page.waitForResponse(response => response.url().endsWith('/auth/logout') && response.request().method() === 'POST'),
      button.click(),
    ]);
    expect(logout.ok()).toBe(true);
    await expect(page).toHaveURL(new RegExp(`/${locale}$`));
    await expect(page.getByRole('button', {name:signUp, exact:true})).toBeVisible();
    expect(await page.evaluate(() => localStorage.getItem('agrosphere-token'))).toBeNull();
  });
}
