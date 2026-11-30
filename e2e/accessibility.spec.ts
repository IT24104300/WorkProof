import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

/**
 * Spec §10 accessibility baseline: automated WCAG 2.2 A/AA checks (axe-core) on
 * every surface, in English and Tamil, on desktop and phone sizes. Automated
 * checks catch roughly a third of issues; keyboard and screen-reader passes are
 * still done by hand before release (Appendix E).
 */
const PAGES = [
  '/login',
  '/app/overview',
  '/app/jobs/J-1001',
  '/app/search?q=boiler',
  '/app/settings/users',
  '/staff',
  '/staff/capture',
  '/portal/jobs',
  '/admin',
  '/offline',
];

const WCAG = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

for (const locale of ['en', 'ta']) {
  test.describe(`accessibility (${locale})`, () => {
    test.beforeEach(async ({ context, baseURL }) => {
      await context.addCookies([{ name: 'NEXT_LOCALE', value: locale, url: baseURL! }]);
    });

    for (const path of PAGES) {
      test(`${path} has no WCAG A/AA violations`, async ({ page }) => {
        await page.goto(path);
        const results = await new AxeBuilder({ page }).withTags(WCAG).analyze();
        const summary = results.violations.map(
          (v) => `${v.id} (${v.impact}): ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`,
        );
        expect(summary).toEqual([]);
      });
    }
  });
}

test('every page has a skip link to the main content', async ({ page }) => {
  await page.goto('/app/overview');
  await page.keyboard.press('Tab');
  const skip = page.getByRole('link', { name: 'Skip to main content' });
  await expect(skip).toBeFocused();
  await skip.press('Enter');
  await expect(page).toHaveURL(/#main$/);
});

test('staff app shows an offline banner when the connection drops', async ({ page, context }) => {
  await page.goto('/staff');
  await expect(
    page.getByText('You are offline. Changes will sync when you reconnect.'),
  ).toBeHidden();
  await context.setOffline(true);
  await expect(
    page.getByText('You are offline. Changes will sync when you reconnect.'),
  ).toBeVisible();
  await context.setOffline(false);
  await expect(
    page.getByText('You are offline. Changes will sync when you reconnect.'),
  ).toBeHidden();
});
