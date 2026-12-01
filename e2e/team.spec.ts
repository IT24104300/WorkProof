import { expect, test } from '@playwright/test';

/**
 * F2 users, roles and team through the web app, as the owner from auth.setup.ts.
 * Accepting invitations, user states and permission limits are covered end to end
 * in the API integration tests (they can read the invitation emails).
 */
test.describe('team management', () => {
  test.skip(({ isMobile }) => isMobile, 'run once, on desktop');

  test('the team list shows the owner', async ({ page }) => {
    await page.goto('/app/team');
    await expect(page.getByRole('heading', { name: 'Team', level: 1 })).toBeVisible();
    // The owner's row: name, role and state in words.
    const row = page.getByRole('link', { name: /E2E Owner/ }).first();
    await expect(row).toContainText('Owner');
    await expect(row).toContainText('Active');
  });

  test('invite someone, see the open invitation, then cancel it', async ({ page }) => {
    const email = `invitee-${Date.now()}@example.com`;
    await page.goto('/app/settings/users');
    await page.getByLabel('Email address').fill(email);
    await page.getByLabel('Role').selectOption({ label: 'Dispatcher' });
    await page.getByLabel('Job title (optional)').fill('Night dispatcher');
    await page.getByRole('button', { name: 'Send invitation' }).click();
    await expect(page.getByText(`Invitation sent to ${email}`)).toBeVisible();

    const row = page.getByRole('listitem').filter({ hasText: email });
    await expect(row).toContainText('Dispatcher');
    await row.getByRole('button', { name: `Cancel ${email}` }).click();
    await expect(page.getByRole('listitem').filter({ hasText: email })).toHaveCount(0);
  });

  test('create a custom role from permissions the owner holds', async ({ page }) => {
    const name = `Crew lead ${Date.now()}`;
    await page.goto('/app/settings/roles');
    await expect(page.getByText('Built-in').first()).toBeVisible();
    await page.getByRole('button', { name: 'Create a custom role' }).click();
    await page.getByLabel('Role name').fill(name);
    await page.getByLabel('View all jobs').check();
    await page.getByLabel('Assign staff to jobs').check();
    await page.getByRole('button', { name: 'Create role' }).click();
    await expect(page.getByRole('button', { name: new RegExp(name) })).toBeVisible();
    await expect(page.getByText('2 permissions · 0 people').last()).toBeVisible();
  });

  test('people cannot change their own role', async ({ page }) => {
    await page.goto('/app/team');
    await page
      .getByRole('link', { name: /E2E Owner/ })
      .first()
      .click();
    await expect(page.getByText('You cannot change your own role.')).toBeVisible();
    await expect(page.getByLabel('Role')).toBeDisabled();
    // No suspend/deactivate buttons for yourself.
    await expect(page.getByRole('button', { name: 'Suspend' })).toHaveCount(0);
  });
});
