// Browser walk-through of the main workflows. Needs the app running and a DEVELOPMENT database.
// E2E_EMAIL=.. E2E_PASSWORD=.. ALLOW_TEST_DATA=yes node tests/e2e.mjs
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';

const { E2E_EMAIL: email, E2E_PASSWORD: password, BASE_URL: base = 'http://localhost:3000', SHOTS = '/tmp' } = process.env;
if (process.env.ALLOW_TEST_DATA !== 'yes' || !email || !password) {
  console.error('Set ALLOW_TEST_DATA=yes, E2E_EMAIL and E2E_PASSWORD (Founder account, development only).');
  process.exit(1);
}
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1366, height: 860 } });
page.setDefaultTimeout(15000);
const problems = [];
page.on('pageerror', (e) => problems.push(e.message));
page.on('dialog', (d) => d.accept());
const dialog = () => page.locator('dialog[open]');
const field = (label) => dialog().locator('label', { has: page.locator(`span:text-is("${label}")`) }).locator('input, select, textarea');
const open = (name) => page.getByRole('button', { name, exact: true }).first().click();
const save = async () => { await dialog().getByRole('button', { name: 'Save' }).click(); await dialog().waitFor({ state: 'detached' }); };
const step = (s) => console.log('PASS', s);
const name = `E2E House ${Date.now()}`;

await page.goto(`${base}/projects`);
assert.match(page.url(), /\/login/); step('private pages redirect to login');
await page.fill('[name=email]', email);
await page.fill('[name=password]', 'wrong-password');
await page.click('text=Sign in');
await page.getByText('Email or password is incorrect').waitFor(); step('wrong password is refused');
await page.fill('[name=password]', password);
await page.click('button:has-text("Sign in")');
await page.getByRole('heading', { name: 'Dashboard' }).waitFor(); step('login');
await page.screenshot({ path: `${SHOTS}/dashboard.png`, fullPage: true });

await page.goto(`${base}/projects`);
await open('New project');
await field('Project name').fill(name);
await field('Client').fill('E2E Client');
await field('Land area (m²)').fill('abc');
await dialog().getByRole('button', { name: 'Save' }).click();
await dialog().getByRole('alert').waitFor();
assert.equal(await field('Project name').inputValue(), name); step('bad input shows an error and keeps what was typed');
await field('Land area (m²)').fill('250');
await field('Estimated budget').fill('95000');
await save();
await page.getByRole('link', { name }).click();
await page.getByRole('heading', { name: new RegExp(name) }).waitFor(); step('create project');
const projectUrl = page.url();

await open('Edit project');
await field('Status').selectOption('ACTIVE');
await save();
await open('Edit project');
assert.equal(await field('Status').inputValue(), 'ACTIVE'); step('edit project, and the form reopens with saved values');
await dialog().getByRole('button', { name: 'Cancel' }).click();

await open('New task');
await field('Title').fill('E2E site survey');
await field('AI staff').selectOption({ label: 'AI-04 Site Analysis Architect' });
await field('Status').selectOption('ASSIGNED');
await save();
await page.getByRole('link', { name: 'E2E site survey' }).click();
await page.getByRole('heading', { name: 'E2E site survey' }).waitFor(); step('create and assign task');
const taskUrl = page.url();

await open('Edit task');
await field('Status').selectOption('COMPLETED');
await dialog().getByRole('button', { name: 'Save' }).click();
await dialog().getByText(/completion evidence/).waitFor(); step('cannot complete without a deliverable');
await dialog().getByRole('button', { name: 'Cancel' }).click();

writeFileSync('/tmp/e2e-report.pdf', '%PDF-1.4 ' + 'x'.repeat(12 * 1024 * 1024)); // large enough to catch body size limits
await open('Upload document');
await field('Name').fill('Site survey report');
await field('Category').selectOption('SITE_ANALYSIS');
await dialog().locator('input[type=file]').setInputFiles('/tmp/e2e-report.pdf');
await save();
await page.getByText('Site survey report').waitFor(); step('upload document');
const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('link', { name: 'Download' }).click()]);
assert.equal(download.suggestedFilename(), 'e2e-report.pdf'); step('download document');

await page.goto(taskUrl);
await open('Edit task');
await field('Status').selectOption('COMPLETED');
await save();
await page.getByText('Progress: 100%').waitFor(); step('complete task with deliverable');

await page.goto(`${base}/approvals`);
await open('Request approval');
await field('Project').selectOption({ label: (await field('Project').locator('option').allTextContents()).find((o) => o.includes(name)) });
await field('Type').selectOption('PROJECT_BUDGET');
await field('Title').fill('E2E budget');
await field('Amount').fill('90000.50');
await field('Currency').selectOption('USD');
await save();
const card = page.locator('section', { hasText: 'E2E budget' }).first();
await card.getByRole('button', { name: 'Reject' }).click();
await card.getByText('Please give a reason').waitFor(); step('rejecting needs a reason');
await card.getByRole('button', { name: 'Approve' }).click();
await page.getByRole('row', { name: /E2E budget/ }).getByText('APPROVED').waitFor(); step('Founder approves');
await page.goto(projectUrl);
await page.getByText('90,000.50 USD').waitFor(); step('approved budget appears on the project');

await page.goto(`${base}/agents`);
assert.equal(await page.locator('a[href^="/agents/"]').count(), 15); step('15 AI roles');
await page.locator('a[href^="/agents/"]', { hasText: 'AI-09' }).click();
await page.getByRole('heading', { name: /AI-09/ }).waitFor();
await open('Assign work');
await field('Project').selectOption({ index: 1 });
await field('Title').fill('E2E quantity take-off');
await save();
await page.getByRole('link', { name: 'E2E quantity take-off' }).waitFor(); step('assign work from a role page');
await page.getByRole('link', { name: 'E2E quantity take-off' }).click();
await page.getByRole('heading', { name: 'E2E quantity take-off' }).waitFor();
await page.getByRole('button', { name: 'Delete', exact: true }).first().click();
await page.waitForURL(`${base}/tasks`); step('delete task');

await page.goto(`${base}/projects?q=${encodeURIComponent(name)}`);
assert.equal(await page.locator('tbody tr').count(), 1); step('search');
await page.goto(`${base}/documents?category=BOQ`);
await page.getByText('No records yet').waitFor(); step('filter and empty state');

await page.goto(base);
await page.getByRole('button', { name: 'ខ្មែរ' }).click();
await page.getByRole('heading', { name: 'ផ្ទាំងគ្រប់គ្រង' }).waitFor(); step('switch to Khmer');
await page.screenshot({ path: `${SHOTS}/dashboard-khmer.png` });
await page.setViewportSize({ width: 390, height: 844 });
for (const path of ['/', '/projects', '/tasks', '/agents', '/documents', '/approvals']) {
  await page.goto(base + path);
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), `page scrolls sideways: ${path}`);
}
await page.goto(`${base}/approvals`);
await page.screenshot({ path: `${SHOTS}/mobile.png` });
step('phone width has no sideways scroll');
await page.getByRole('button', { name: 'English' }).click();
await page.getByRole('button', { name: 'Sign out' }).click();
await page.waitForURL(/\/login/);
await page.goto(`${base}/approvals`);
assert.match(page.url(), /\/login/); step('sign out');

assert.deepEqual(problems, []);
await browser.close();
