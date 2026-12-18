import { randomUUID } from 'node:crypto';
import { expect, test, type Page } from '@playwright/test';

const admin = 'http://localhost:3001';
function guardedDatabase() {
  if (
    process.env.MENSAH_ISOLATED_E2E !== 'verified-local-test-database' ||
    process.env.MENSAH_TEST_DATABASE_GUARD !== 'verified-local-test-database'
  )
    return false;
  const source = process.env.DATABASE_URL;
  if (!source || source !== process.env.TEST_DATABASE_URL) return false;
  try {
    const target = new URL(source);
    return (
      ['localhost', '127.0.0.1', '[::1]'].includes(target.hostname) &&
      target.pathname.endsWith('_test')
    );
  } catch {
    return false;
  }
}
const isolated = guardedDatabase();

// Do not write passwords or single-use setup links into diagnostics.
test.use({ trace: 'off', screenshot: 'off', video: 'off' });

test('@staff-lifecycle password visibility is independent, reversible and does not submit', async ({
  page,
}) => {
  const sample = 'Disposable-test-password';
  const origin = `http://localhost:${Number(process.env.PASSWORD_UI_TEST_PORT ?? 3001)}`;
  const submissions: string[] = [];
  await page.route('**/api/auth/**', async (route) => {
    if (route.request().method() === 'POST') {
      submissions.push(route.request().url());
      await route.fulfill({ status: 400 });
    } else {
      await route.continue();
    }
  });

  // Wait for client hydration before exercising keyboard and click handlers.
  await page.goto(`${origin}/login`, { waitUntil: 'networkidle' });
  const loginPassword = page.getByLabel('Password', { exact: true });
  await loginPassword.fill(sample);
  await expect(loginPassword).toHaveAttribute('type', 'password');
  const loginToggle = page.getByRole('button', { name: 'Show password' });
  await loginToggle.focus();
  await loginToggle.press('Space');
  await expect(loginPassword).toHaveAttribute('type', 'text');
  await page.getByRole('button', { name: 'Hide password' }).click();
  await expect(loginPassword).toHaveAttribute('type', 'password');
  await expect(loginPassword).toHaveValue(sample);

  await page.goto(`${origin}/staff-setup`, { waitUntil: 'networkidle' });
  const password = page.getByLabel('New password', { exact: true });
  const confirmation = page.getByLabel('Confirm password', { exact: true });
  await password.fill(sample);
  await confirmation.fill(sample);
  await expect(password).toHaveAttribute('type', 'password');
  await expect(confirmation).toHaveAttribute('type', 'password');
  await page.getByRole('button', { name: 'Show new password' }).click();
  await expect(password).toHaveAttribute('type', 'text');
  await expect(confirmation).toHaveAttribute('type', 'password');
  await page.getByRole('button', { name: 'Show confirm password' }).click();
  await expect(confirmation).toHaveAttribute('type', 'text');
  await page.getByRole('button', { name: 'Hide new password' }).click();
  await expect(password).toHaveAttribute('type', 'password');
  await expect(confirmation).toHaveAttribute('type', 'text');
  await page.getByRole('button', { name: 'Hide confirm password' }).click();
  await expect(confirmation).toHaveAttribute('type', 'password');
  await expect(password).toHaveValue(sample);
  await expect(confirmation).toHaveValue(sample);
  await expect(page.locator('form').getByRole('alert')).toHaveCount(0);
  expect(submissions).toEqual([]);
});

function required(name: string) {
  const value = process.env[name];
  if (!value) throw new Error(`The guarded staff E2E needs ${name}.`);
  return value;
}

async function submitLogin(page: Page, email: string, password: string) {
  await page.goto(`${admin}/login`);
  await page.getByLabel('Email address').fill(email);
  await page.getByLabel('Password', { exact: true }).fill(password);
  const login = page.waitForResponse(
    (response) =>
      response.url() === `${admin}/api/auth/login` &&
      response.request().method() === 'POST',
  );
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  return (await login).status();
}

async function localSetupLink(page: Page) {
  const field = page.getByLabel('Local testing link (single-use)');
  await expect(field).toBeVisible();
  const value = await field.inputValue();
  const url = new URL(value);
  if (
    url.origin !== admin ||
    url.pathname !== '/staff-setup' ||
    !url.hash.startsWith('#token=')
  )
    throw new Error('Expected the isolated local staff setup link');
  return value;
}

async function setPassword(page: Page, setupUrl: string, password: string) {
  // Reopen the email link as a fresh document, not a same-page hash navigation.
  await page.goto('about:blank');
  await page.goto(setupUrl);
  await page.getByLabel('New password', { exact: true }).fill(password);
  await page.getByLabel('Confirm password', { exact: true }).fill(password);
  const setup = page.waitForResponse(
    (response) =>
      response.url() === `${admin}/api/auth/staff-setup` &&
      response.request().method() === 'POST',
  );
  await page.getByRole('button', { name: 'Save password' }).click();
  return (await setup).status();
}

async function memberAction(page: Page, label: string, action: string) {
  await page.getByRole('button', { name: label, exact: true }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  const mutation = page.waitForResponse(
    (response) =>
      response.url().startsWith(`${admin}/api/team/`) &&
      response.url().endsWith(`/${action}`) &&
      response.request().method() === 'POST',
  );
  await dialog.getByRole('button', { name: label, exact: true }).click();
  expect((await mutation).ok()).toBe(true);
  await expect(dialog).toBeHidden();
}

test('@staff-lifecycle invite, accept, suspend, reactivate and recover a disposable employee', async ({
  page,
  browser,
}, testInfo) => {
  test.skip(
    !isolated || testInfo.project.name !== 'wide-1440',
    'The lifecycle journey requires the guarded local test database and desktop project.',
  );
  test.setTimeout(120_000);
  expect(
    await submitLogin(
      page,
      required('STAFF_BOOTSTRAP_EMAIL'),
      required('STAFF_BOOTSTRAP_PASSWORD'),
    ),
  ).toBe(200);
  await expect(page).toHaveURL(`${admin}/`);
  const suffix = randomUUID().slice(0, 8);
  const firstName = 'E2E';
  const lastName = `Editor ${suffix}`;
  const email = `employee-${suffix}@example.test`;
  const password = `Local-invited-${randomUUID()}`;
  const replacement = `Local-recovered-${randomUUID()}`;

  await page.goto(`${admin}/team/invite`);
  await page.getByLabel('First name').fill(firstName);
  await page.getByLabel('Last name').fill(lastName);
  await page.getByLabel('Email address').fill(email);
  await page
    .getByRole('combobox', { name: 'Role', exact: true })
    .selectOption({ label: 'Editor' });
  await page.getByRole('button', { name: 'Send invitation' }).click();
  const invitation = await localSetupLink(page);

  const employeeContext = await browser.newContext();
  try {
    const employee = await employeeContext.newPage();
    expect(await setPassword(employee, invitation, password)).toBe(204);
    await expect(
      employee
        .getByRole('status')
        .filter({ hasText: 'Your password was set successfully.' }),
    ).toBeVisible();
    expect(await setPassword(employee, invitation, password)).toBe(400);
    await expect(
      employee.getByRole('alert').filter({ hasText: 'already used' }),
    ).toBeVisible();
    expect(await submitLogin(employee, email, password)).toBe(200);
    await expect(employee).toHaveURL(`${admin}/`);
    await employee.goto(`${admin}/team`);
    await expect(employee).toHaveURL(`${admin}/forbidden`);

    await page.goto(`${admin}/team`);
    await page.getByLabel('Search staff').fill(email);
    await page.getByRole('button', { name: 'Apply filters' }).click();
    const member = page.getByRole('link', {
      name: `${firstName} ${lastName}`,
      exact: true,
    });
    await expect(member).toBeVisible();
    await member.click();
    await memberAction(page, 'Disable account', 'disable');
    expect((await employee.request.get(`${admin}/api/auth/me`)).status()).toBe(
      401,
    );
    await memberAction(page, 'Reactivate account', 'reactivate');
    expect(await submitLogin(employee, email, password)).toBe(200);
    await expect(employee).toHaveURL(`${admin}/`);

    await memberAction(page, 'Start password recovery', 'recover');
    const recovery = await localSetupLink(page);
    expect(await setPassword(employee, recovery, replacement)).toBe(204);
    expect((await employee.request.get(`${admin}/api/auth/me`)).status()).toBe(
      401,
    );
    expect(await submitLogin(employee, email, password)).toBe(401);
    expect(await submitLogin(employee, email, replacement)).toBe(200);

    await page.getByRole('button', { name: 'Load staff activity' }).click();
    const timeline = page.getByRole('list', { name: 'Staff activity' });
    await expect(
      timeline.getByText('Staff account disabled and sessions revoked.'),
    ).toBeVisible();
    await expect(
      timeline.getByText('Staff member set a new password; sessions revoked.'),
    ).toBeVisible();
  } finally {
    await employeeContext.close();
  }
});

test('@staff-lifecycle staff setup renders at narrow widths in both themes without accepting an empty link', async ({
  page,
}, testInfo) => {
  test.skip(
    !isolated || !['mobile-390', 'tablet-768'].includes(testInfo.project.name),
  );
  await page.goto(`${admin}/staff-setup`);
  await expect(
    page.getByRole('heading', { name: 'Set your password' }),
  ).toBeVisible();
  for (const appearance of ['light', 'dark'] as const) {
    const isDark = await page
      .locator('html')
      .evaluate((element) => element.classList.contains('dark'));
    if ((appearance === 'dark') !== isDark)
      await page
        .getByRole('button', { name: /switch to (dark|light) theme/i })
        .click();
    await expect(
      page.getByLabel('New password', { exact: true }),
    ).toBeVisible();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    ).toBe(true);
  }
  await page
    .getByLabel('New password', { exact: true })
    .fill('Local-test-password');
  await page
    .getByLabel('Confirm password', { exact: true })
    .fill('Local-test-password');
  await page.getByRole('button', { name: 'Save password' }).click();
  await expect(
    page.getByRole('alert').filter({ hasText: 'Open the setup link' }),
  ).toBeVisible();
});
