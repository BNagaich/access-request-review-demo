import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { demo, next, startScenario } from './helpers';

async function axe(page: Page, label: string) {
  const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
  const bad = results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
  const summary = bad.map((v) => `${v.id} (${v.impact}): ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`);
  expect(summary, `${label}: serious/critical axe violations`).toEqual([]);
}

function watchConsole(page: Page) {
  const errors: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  page.on('pageerror', (e) => errors.push(e.message));
  return errors;
}

const ROUTES = ['/#/', '/#/queue', '/#/approvals', '/#/log', '/#/reference/rules', '/#/reference/rules?rule=R10', '/#/reference/approval-limits?row=EMEA-Director', '/#/reference/companies', '/#/reference/roles', '/#/reference/groups', '/#/reference/comment-templates', '/#/rules', '/#/assistant/check', '/#/assistant/check?ticket=REQ-1029', '/#/assistant/ask', '/#/ticket/REQ-1029', '/#/ticket/REQ-1042', '/#/ticket/REQ-9999', '/#/nowhere', '/#/approvals/APR-2', '/#/queue?closed=show', '/#/log?range=all&ticket=REQ-1041', '/#/ticket/REQ-1036', '/#/ticket/REQ-1031'];

test.describe('Accessibility (axe) and console', () => {
  for (const width of [1440, 390]) {
    for (const route of ROUTES) {
      test(`route ${route} at ${width} px`, async ({ page }) => {
        await page.setViewportSize({ width, height: 900 });
        const errors = watchConsole(page);
        await page.goto(route);
        await expect(page.locator('main h1')).toBeVisible();
        await axe(page, `${route} at ${width}`);
        await expect(page).toHaveTitle(/^.+ · The Doorman$/);
        expect(errors).toEqual([]);
      });
    }
  }

  test('390 px: disclosures and menus open', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/#/ticket/REQ-1041');
    await page.getByTestId('all-stages').locator('summary').click();
    await axe(page, 'compact stepper with all stages open');
    await page.getByTestId('demo-menu').click();
    await axe(page, 'demo menu open at 390');
    await page.goto('/#/log');
    await page.locator('details.log-group summary').first().click();
    await axe(page, 'log group open at 390');
    await page.goto('/#/queue?closed=show');
    await page.getByTestId('imported-badge-REQ-1029').focus();
    await axe(page, 'imported tooltip at 390');
  });

  test('every route with the sidebar collapsed to the icon rail', async ({ page }) => {
    test.setTimeout(120_000);
    await page.addInitScript(() => window.localStorage.setItem('the-doorman:nav', 'collapsed'));
    await page.setViewportSize({ width: 1280, height: 900 });
    for (const route of ROUTES) {
      await page.goto(route);
      await expect(page.locator('main h1')).toBeVisible();
      await expect(page.getByTestId('sidebar')).toHaveAttribute('data-state', 'collapsed');
      await axe(page, `${route} (collapsed nav)`);
    }
  });

  test('every route at phone width with the navigation drawer open', async ({ page }) => {
    test.setTimeout(120_000);
    await page.setViewportSize({ width: 390, height: 800 });
    for (const route of ROUTES) {
      await page.goto(route);
      await expect(page.locator('main h1')).toBeVisible();
      await page.getByTestId('nav-menu').click();
      await expect(page.getByTestId('sidebar')).toHaveAttribute('data-state', 'drawer');
      await axe(page, `${route} (drawer open)`);
      await page.keyboard.press('Escape');
    }
  });

  test('dashboard charts, table views and queue chips', async ({ page }) => {
    await page.goto('/#/');
    await expect(page.getByTestId('chart-status')).toBeVisible();
    await axe(page, 'dashboard charts visible');
    await page.getByTestId('chart-status-table-toggle').click();
    await page.getByTestId('chart-type-table-toggle').click();
    await page.getByTestId('chart-reasons-table-toggle').click();
    await axe(page, 'dashboard with table views open');
    await page.goto('/#/queue?status=Unassigned&type=new_access');
    await axe(page, 'queue with filter chips');
    await page.setViewportSize({ width: 320, height: 800 });
    await axe(page, 'chart at 320px');
  });

  test('narrow viewport (320px) has no horizontal page scroll', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 800 });
    for (const route of ['/#/', '/#/queue', '/#/ticket/REQ-1048', '/#/reference', '/#/log', '/#/approvals', '/#/assistant']) {
      await page.goto(route);
      await expect(page.locator('main h1')).toBeVisible();
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(overflow, route).toBeLessThanOrEqual(0);
    }
    await axe(page, 'approvals at 320px');
  });

  test('ticket workspace at every stage type, plus dialogs', async ({ page }) => {
    const errors = watchConsole(page);
    await startScenario(page, 'wrong-type');
    await axe(page, 'intake with correction');
    await page.getByTestId('demo-menu').click();
    await axe(page, 'demo menu open');
    await page.getByTestId('start-guided-demo').click();
    await expect(page.getByTestId('scenario-picker')).toBeVisible();
    await axe(page, 'scenario picker dialog');
    await page.keyboard.press('Escape');

    await startScenario(page, 'manager-mismatch');
    await next(page, 'Identity checks');
    await page.getByTestId('why-R3').locator('summary').click();
    await axe(page, 'identity failure with Why? open');
    await page.getByTestId('close-incomplete').click();
    await axe(page, 'close-incomplete confirm dialog');
    await page.getByTestId('confirm-close-incomplete-btn').click();
    await axe(page, 'closed ticket summary');

    await startScenario(page, 'billing-group');
    await next(page, 'Identity checks');
    await next(page, 'Account setup');
    await page.getByTestId('necessity-project').fill('');
    await page.getByTestId('record-necessity').click();
    await expect(page.locator('.field-error')).toBeVisible();
    await axe(page, 'setup with form error');
    await page.getByTestId('necessity-project').fill('Project X');
    await page.getByTestId('record-necessity').click();
    await page.getByTestId('request-approval').click();
    await axe(page, 'approvals stage');
    await page.getByTestId('open-approval').click();
    await axe(page, 'approval detail');
    await page.getByTestId('reject').click();
    await axe(page, 'reject dialog');
    await page.keyboard.press('Escape');
    await page.goto('/#/approvals');
    await axe(page, 'approvals list with item');

    await demo(page, 'reset-demo');
    await axe(page, 'reset dialog');
    await page.keyboard.press('Escape');
    await demo(page, 'pause-toggle');
    await axe(page, 'paused');
    await page.goto('/#/assistant/ask');
    await page.getByTestId('suggest-0').click();
    await page.getByTestId('suggest-3').click();
    await page.getByTestId('ask-input').fill('weather');
    await page.getByTestId('ask-submit').click();
    await axe(page, 'assistant conversation');
    expect(errors).toEqual([]);
  });
});
