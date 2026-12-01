import { expect, test } from '@playwright/test';
import { PASSWORD, SIGNED_OUT, newCompany } from './helpers';

/** F1 identity and onboarding through the real web app and API (AC-01). */
test.describe('signed out', () => {
  test.use({ storageState: SIGNED_OUT });

  test('signed-in pages send visitors to sign in, then back', async ({ page }) => {
    await page.goto('/app/settings/company');
    await expect(page).toHaveURL(/\/login\?next=%2Fapp%2Fsettings%2Fcompany/);
  });

  test('a new owner registers a company and lands on the setup checklist', async ({ page }) => {
    const c = newCompany();
    await page.goto('/register');
    await page.getByLabel('Company name').fill(c.companyName);
    await page.getByLabel('Type of business').selectOption('cleaning');
    await page.getByLabel('Country').selectOption('LK');
    await page.getByLabel('Currency').selectOption('LKR');
    await page.getByLabel('Time zone').selectOption('Asia/Colombo');
    await page.getByLabel('Your full name').fill(c.name);
    await page.getByLabel('Work email').fill(c.email);
    await page.getByLabel('Password').fill(PASSWORD);
    await page.getByRole('checkbox').check();
    await page.getByRole('button', { name: 'Create company account' }).click();

    await expect(page).toHaveURL(/\/app\/onboarding$/);
    await expect(page.getByRole('heading', { name: 'Welcome, E2E Owner' })).toBeVisible();
    await expect(page.getByText('0 of 5 done')).toBeVisible();
    await expect(page.getByText(/Please confirm your email address/)).toBeVisible();
  });

  test('registration shows field errors in words', async ({ page }) => {
    await page.goto('/register');
    await page.getByLabel('Company name').fill('Short Pass Ltd');
    await page.getByLabel('Type of business').selectOption('other');
    await page.getByLabel('Country').selectOption('LK');
    await page.getByLabel('Currency').selectOption('LKR');
    await page.getByLabel('Time zone').selectOption('Asia/Colombo');
    await page.getByLabel('Your full name').fill('Someone');
    await page.getByLabel('Work email').fill(newCompany().email);
    await page.getByLabel('Password').fill('short');
    await page.getByRole('button', { name: 'Create company account' }).click();

    await expect(page.getByText('Use at least 12 characters.')).toBeVisible();
    await expect(
      page.getByText('Please accept the Terms of Service and Privacy Policy.'),
    ).toBeVisible();
    await expect(page.getByLabel('Password')).toHaveAttribute('aria-invalid', 'true');
  });

  test('a wrong password gets a plain message', async ({ page }) => {
    await page.goto('/login');
    await page.getByLabel('Email').fill('nobody@example.com');
    await page.getByLabel('Password').fill('not the password');
    await page.getByRole('button', { name: 'Sign in' }).click();
    await expect(page.getByText('Email or password is incorrect.')).toBeVisible();
  });

  test('forgot password always confirms, without revealing accounts', async ({ page }) => {
    await page.goto('/forgot-password');
    await page.getByLabel('Email').fill('ghost@example.com');
    await page.getByRole('button', { name: 'Send reset link' }).click();
    await expect(page.getByText('Check your email')).toBeVisible();
  });
});

test.describe('signed in', () => {
  test.use({ storageState: SIGNED_OUT });

  test('sign in, edit the company, add a branch, sign out', async ({ page, request }) => {
    const c = newCompany();
    expect((await request.post('/api/v1/auth/register', { data: c })).status()).toBe(201);

    await page.goto('/login');
    await page.getByLabel('Email').fill(c.email);
    await page.getByLabel('Password').fill(PASSWORD);
    await page.getByRole('button', { name: 'Sign in' }).click();
    await expect(page).toHaveURL(/\/app\/overview$/);

    await page.goto('/app/settings/company');
    await page.getByLabel('Default language').selectOption('ta');
    await page.getByRole('button', { name: 'Save changes' }).click();
    await expect(page.getByText('Changes saved.')).toBeVisible();

    await page.goto('/app/settings/branches');
    await expect(page.getByText('No branches yet')).toBeVisible();
    await page.getByLabel('Branch name').fill('Kandy');
    await page.getByLabel('Address').fill('Peradeniya Road');
    await page.getByRole('button', { name: 'Add branch' }).click();
    await expect(page.getByText('Peradeniya Road')).toBeVisible();

    await page.goto('/app/onboarding');
    await expect(page.getByText('1 of 5 done')).toBeVisible();

    await page.getByRole('button', { name: 'Account menu' }).click();
    await page.getByRole('button', { name: 'Sign out' }).click();
    await expect(page).toHaveURL(/\/login/);
    await page.goto('/app/overview');
    await expect(page).toHaveURL(/\/login/);
  });
});

test.describe('account security', () => {
  test.use({ storageState: SIGNED_OUT });

  test('sign out on all devices asks first, then signs out', async ({ page, request }) => {
    const c = newCompany();
    expect((await request.post('/api/v1/auth/register', { data: c })).status()).toBe(201);
    await page.goto('/login');
    await page.getByLabel('Email').fill(c.email);
    await page.getByLabel('Password').fill(PASSWORD);
    await page.getByRole('button', { name: 'Sign in' }).click();
    await expect(page).toHaveURL(/\/app\/overview$/);

    await page.goto('/app/account');
    // Two-step sign-in waits for a confirmed email.
    await expect(page.getByRole('button', { name: 'Set up two-step sign-in' })).toBeDisabled();

    await page.getByRole('button', { name: 'Sign out everywhere' }).click();
    const dialog = page.getByRole('dialog', { name: 'Sign out on all devices?' });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole('button', { name: 'Cancel' })).toBeFocused();
    await dialog.getByRole('button', { name: 'Sign out everywhere' }).click();
    await expect(page).toHaveURL(/\/login/);
  });
});
