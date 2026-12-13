import { expect, test } from '@playwright/test';
import { next, startScenario } from './helpers';

const TABS = ['Rules', 'Approval limits', 'Companies & regions', 'Roles', 'Content groups & billing scopes', 'Comment templates'];

test.describe('Reference', () => {
  test('every tab by keyboard: arrows, Home, End; each tab has its own route', async ({ page }) => {
    await page.goto('/#/reference');
    await expect(page).toHaveURL(/#\/reference\/rules$/);
    const tabs = page.getByRole('tab');
    await expect(tabs).toHaveText(TABS);
    await page.getByRole('tab', { name: 'Rules' }).focus();
    const routes = ['approval-limits', 'companies', 'roles', 'groups', 'comment-templates'];
    for (let i = 0; i < routes.length; i++) {
      await page.keyboard.press('ArrowRight');
      const tab = page.getByRole('tab', { name: TABS[i + 1], exact: true });
      await expect(tab).toBeFocused();
      await expect(tab).toHaveAttribute('aria-selected', 'true');
      await expect(page).toHaveURL(new RegExp(`#/reference/${routes[i]}$`));
      await expect(page.getByRole('tabpanel')).toHaveAccessibleName(TABS[i + 1]);
      await expect(page).toHaveTitle(`Reference: ${TABS[i + 1]} · The Doorman`);
    }
    await page.keyboard.press('ArrowRight');
    await expect(page.getByRole('tab', { name: 'Rules' })).toBeFocused();
    await page.keyboard.press('End');
    await expect(page.getByRole('tab', { name: 'Comment templates' })).toHaveAttribute('aria-selected', 'true');
    await page.keyboard.press('Home');
    await expect(page.getByRole('tab', { name: 'Rules' })).toHaveAttribute('aria-selected', 'true');
    await page.keyboard.press('ArrowLeft');
    await expect(page.getByRole('tab', { name: 'Comment templates' })).toBeFocused();
    // Tab moves from the tab list into the panel, not through every tab.
    await page.keyboard.press('Tab');
    await expect(page.getByRole('tabpanel')).toBeFocused();
  });

  test('approval limits: search, row count, sort with aria-sort, leadership-title note', async ({ page }) => {
    await page.goto('/#/reference/approval-limits');
    await expect(page.getByTestId('ref-count')).toHaveText('Showing 24 of 24 rows');
    await expect(page.getByTestId('ref-note')).toContainText('Only titles that start with a leadership word');
    await expect(page.getByTestId('ref-note')).toContainText('“Project Manager”');
    await expect(page.getByTestId('ref-row-NA-Admin-Assistant')).toContainText('Exactly “Admin Assistant”');
    await expect(page.getByTestId('ref-row-NA-Manager')).toContainText('Titles starting with “Manager”');
    await page.getByTestId('ref-search').fill('analyst');
    await expect(page.getByTestId('ref-count')).toHaveText('Showing 0 of 24 rows');
    await page.getByTestId('ref-search').fill('director');
    await expect(page.getByTestId('ref-count')).toHaveText('Showing 8 of 24 rows');
    await page.getByTestId('sort-limit').click();
    await expect(page.locator('th', { has: page.getByTestId('sort-limit') })).toHaveAttribute('aria-sort', 'ascending');
    await expect(page.locator('tbody tr').first()).toContainText('60,000');
    await page.getByTestId('sort-limit').click();
    await expect(page.locator('th', { has: page.getByTestId('sort-limit') })).toHaveAttribute('aria-sort', 'descending');
    await expect(page.locator('tbody tr').first()).toContainText('150,000');
    await page.getByTestId('ref-search').fill('nothing-like-this');
    await expect(page.getByTestId('ref-count')).toHaveText('Showing 0 of 24 rows');
  });

  test('companies, roles, groups and templates render from the data files', async ({ page }) => {
    await page.goto('/#/reference/companies');
    await expect(page.getByTestId('ref-row-HM3010')).toContainText('Halvorsen Medical Sdn. Bhd.');
    await expect(page.getByTestId('ref-row-HM3010')).toContainText('Country billing security group');
    await expect(page.getByTestId('ref-row-HM2010')).toContainText('Department-based content group');
    await page.goto('/#/reference/roles');
    await expect(page.getByTestId('ref-row-GENERIC_DEFAULT_USER')).toContainText('removed by R8');
    await expect(page.getByTestId('ref-row-HM_CATALOG_EDITOR')).toContainText('needs client team approval');
    await page.goto('/#/reference/groups');
    await expect(page.getByTestId('ref-row-BSG-HM3010-MY')).toContainText('Everyone in Malaysia');
    await page.goto('/#/reference/comment-templates');
    await expect(page.getByTestId('ref-row-manager-mismatch')).toContainText('{managerOnTicket}');
  });

  test('a Why? link opens the exact Reference row, highlighted', async ({ page }) => {
    // Imani Castellanos is a Manager in NA, so R7 links to that row.
    await startScenario(page, 'extra-role');
    await next(page, 'Identity checks');
    await next(page, 'Account setup');
    await expect(page.getByTestId('preview-approval-limit')).toContainText('25,000 USD');
    await page.getByTestId('why-R7').locator('summary').click();
    await page.getByTestId('why-R7').getByTestId('why-ref-approval-limits').click();
    await expect(page).toHaveURL(/#\/reference\/approval-limits\?row=NA-Manager/);
    const row = page.getByTestId('ref-row-NA-Manager');
    await expect(row).toHaveAttribute('aria-current', 'true');
    await expect(row).toContainText('(linked from the ticket)');
    await expect(row).toContainText('25,000');
  });

  test('an individual contributor gets 0 and the Why? link opens the table note', async ({ page }) => {
    await startScenario(page, 'new-access-pass');
    await next(page, 'Identity checks');
    await next(page, 'Account setup');
    await expect(page.getByTestId('decision-R7')).toContainText('“Analyst” does not start with a leadership title, so the approval limit is 0 EUR.');
    await page.getByTestId('why-R7').locator('summary').click();
    await page.getByTestId('why-R7').getByTestId('why-ref-approval-limits').click();
    await expect(page).toHaveURL(/#\/reference\/approval-limits$/);
    await expect(page.getByTestId('ref-note')).toBeVisible();
    await page.goBack();
    await page.getByTestId('why-R10').locator('summary').click();
    await page.getByTestId('why-R10').getByTestId('why-ref-groups').click();
    await expect(page.getByTestId('ref-row-CG-HM2020-FINANCE')).toHaveAttribute('aria-current', 'true');
  });

  test('rule cards show only the scenario count; the list is behind a disclosure', async ({ page }) => {
    await page.goto('/#/reference/rules');
    const d = page.getByTestId('rule-scenarios-R5');
    await expect(d.locator('summary')).toHaveText(/^Used in \d+ scenarios?$/);
    await expect(d.locator('li').first()).toBeHidden();
    await d.locator('summary').click();
    await expect(d.locator('li').first()).toBeVisible();
    await expect(page.getByText('Exercised by scenarios')).toHaveCount(0);
  });
});
