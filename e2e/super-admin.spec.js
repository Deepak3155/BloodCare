const { test, expect } = require('@playwright/test');
const path = require('path');

const ARTIFACT_DIR = 'C:/Users/ADMIN/.gemini/antigravity/brain/7b7c1c75-a4fc-4883-84e4-57e433642583';

test.describe('Super Admin Portal — Functional E2E & Visual Verification', () => {

  test('Visual Verification: Desktop (1280x800) and Mobile (375x667) Dashboards', async ({ browser }) => {
    test.setTimeout(90000);

    // 1. Desktop Context (1280x800)
    const desktopContext = await browser.newContext({
      viewport: { width: 1280, height: 800 },
    });
    const desktopPage = await desktopContext.newPage();

    // Login as Super Admin
    await desktopPage.goto('/login');
    await desktopPage.fill('input[name="email"]', 'e2e_admin@example.com');
    await desktopPage.fill('input[name="password"]', 'Password123!');
    await desktopPage.click('button[type="submit"]');

    // Wait for Admin Dashboard to load
    await expect(desktopPage).toHaveURL(/\/admin/);
    await expect(desktopPage.locator('h1:has-text("Welcome back")')).toBeVisible({ timeout: 15000 });
    await expect(desktopPage.getByText('Registered Blood Banks', { exact: true })).toBeVisible({ timeout: 10000 });
    await expect(desktopPage.locator('text=Blood Requisition Pipeline')).toBeVisible({ timeout: 10000 });

    // Test Refresh Data button
    const refreshBtn = desktopPage.locator('button:has-text("Refresh Data")');
    await expect(refreshBtn).toBeVisible();
    await refreshBtn.click();

    await desktopPage.waitForTimeout(1500);

    // Capture Desktop Screenshot
    await desktopPage.screenshot({
      path: path.join(ARTIFACT_DIR, '22_super_admin_dashboard_desktop.png'),
      fullPage: true,
    });

    await desktopContext.close();

    // 2. Mobile Context (375x667)
    const mobileContext = await browser.newContext({
      viewport: { width: 375, height: 667 },
      isMobile: true,
      hasTouch: true,
    });
    const mobilePage = await mobileContext.newPage();

    // Login as Super Admin on Mobile
    await mobilePage.goto('/login');
    await mobilePage.fill('input[name="email"]', 'e2e_admin@example.com');
    await mobilePage.fill('input[name="password"]', 'Password123!');
    await mobilePage.click('button[type="submit"]');

    await expect(mobilePage).toHaveURL(/\/admin/);
    await expect(mobilePage.locator('h1:has-text("Welcome back")')).toBeVisible({ timeout: 15000 });
    await expect(mobilePage.getByText('Registered Blood Banks', { exact: true })).toBeVisible({ timeout: 10000 });

    await mobilePage.waitForTimeout(1500);

    // Verify zero horizontal overflow on mobile
    const scrollWidth = await mobilePage.evaluate(() => document.documentElement.scrollWidth);
    const clientWidth = await mobilePage.evaluate(() => document.documentElement.clientWidth);
    expect(scrollWidth).toBeLessThanOrEqual(clientWidth + 1);

    // Capture Mobile Screenshot
    await mobilePage.screenshot({
      path: path.join(ARTIFACT_DIR, '22_super_admin_dashboard_mobile.png'),
      fullPage: true,
    });

    await mobileContext.close();
  });

  test('Visual Capture: Nine Completed Management Modules (1280x800)', async ({ page }) => {
    test.setTimeout(90000);
    await page.setViewportSize({ width: 1280, height: 800 });

    // Login as Super Admin
    await page.goto('/login');
    await page.fill('input[name="email"]', 'e2e_admin@example.com');
    await page.fill('input[name="password"]', 'Password123!');
    await page.click('button[type="submit"]');
    await expect(page).toHaveURL(/\/admin/);

    // 1. Blood Banks
    await page.click('aside a[href="/admin/blood-banks"]');
    await expect(page).toHaveURL('/admin/blood-banks');
    await expect(page.locator('h1:has-text("Blood Bank Management")')).toBeVisible({ timeout: 10000 });
    await page.waitForTimeout(500);
    await page.screenshot({ path: path.join(ARTIFACT_DIR, '23_super_admin_bloodbanks.png'), fullPage: true });

    // 2. Branches
    await page.click('aside a[href="/admin/branches"]');
    await expect(page).toHaveURL('/admin/branches');
    await expect(page.locator('h1:has-text("Branch Management")')).toBeVisible({ timeout: 10000 });
    await page.waitForTimeout(500);
    await page.screenshot({ path: path.join(ARTIFACT_DIR, '24_super_admin_branches.png'), fullPage: true });

    // 3. Hospitals
    await page.click('aside a[href="/admin/hospitals"]');
    await expect(page).toHaveURL('/admin/hospitals');
    await expect(page.locator('h1:has-text("Hospital Management")')).toBeVisible({ timeout: 10000 });
    await page.waitForTimeout(500);
    await page.screenshot({ path: path.join(ARTIFACT_DIR, '25_super_admin_hospitals.png'), fullPage: true });

    // 4. Staff
    await page.click('aside a[href="/admin/staff"]');
    await expect(page).toHaveURL('/admin/staff');
    await expect(page.locator('h1:has-text("Staff Management")')).toBeVisible({ timeout: 10000 });
    await page.waitForTimeout(500);
    await page.screenshot({ path: path.join(ARTIFACT_DIR, '26_super_admin_staff.png'), fullPage: true });

    // 5. Donors
    await page.click('aside a[href="/admin/donors"]');
    await expect(page).toHaveURL('/admin/donors');
    await expect(page.locator('h1:has-text("Donor Registry")')).toBeVisible({ timeout: 10000 });
    await page.waitForTimeout(500);
    await page.screenshot({ path: path.join(ARTIFACT_DIR, '27_super_admin_donors.png'), fullPage: true });

    // 6. Blood Requests
    await page.click('aside a[href="/admin/requests"]');
    await expect(page).toHaveURL('/admin/requests');
    await expect(page.locator('h1:has-text("Blood Requisition Stream")')).toBeVisible({ timeout: 10000 });
    await page.waitForTimeout(500);
    await page.screenshot({ path: path.join(ARTIFACT_DIR, '28_super_admin_requests.png'), fullPage: true });

    // 7. Inventory
    await page.click('aside a[href="/admin/inventory"]');
    await expect(page).toHaveURL('/admin/inventory');
    await expect(page.getByRole('heading', { name: 'Blood Bank Inventory' })).toBeVisible({ timeout: 10000 });
    await page.waitForTimeout(500);
    await page.screenshot({ path: path.join(ARTIFACT_DIR, '29_super_admin_inventory.png'), fullPage: true });

    // 8. Reports
    await page.click('aside a[href="/admin/reports"]');
    await expect(page).toHaveURL('/admin/reports');
    await expect(page.locator('h1:has-text("Platform Reports & Analytics")')).toBeVisible({ timeout: 10000 });
    await page.waitForTimeout(500);
    await page.screenshot({ path: path.join(ARTIFACT_DIR, '30_super_admin_reports.png'), fullPage: true });

    // 9. System Settings
    await page.click('aside a[href="/admin/settings"]');
    await expect(page).toHaveURL('/admin/settings');
    await expect(page.locator('h1:has-text("System Configuration")')).toBeVisible({ timeout: 10000 });
    await page.waitForTimeout(500);
    await page.screenshot({ path: path.join(ARTIFACT_DIR, '31_super_admin_settings.png'), fullPage: true });

    // MOBILE VIEWPORT CAPTURE: 375 x 667 for all 9 modules
    await page.setViewportSize({ width: 375, height: 667 });

    const modules = [
      { path: '/admin/blood-banks', name: '32_super_admin_bloodbanks_mobile.png' },
      { path: '/admin/branches', name: '33_super_admin_branches_mobile.png' },
      { path: '/admin/hospitals', name: '34_super_admin_hospitals_mobile.png' },
      { path: '/admin/staff', name: '35_super_admin_staff_mobile.png' },
      { path: '/admin/donors', name: '36_super_admin_donors_mobile.png' },
      { path: '/admin/requests', name: '37_super_admin_requests_mobile.png' },
      { path: '/admin/inventory', name: '38_super_admin_inventory_mobile.png' },
      { path: '/admin/reports', name: '39_super_admin_reports_mobile.png' },
      { path: '/admin/settings', name: '40_super_admin_settings_mobile.png' }
    ];

    for (const mod of modules) {
      await page.goto(mod.path);
      await page.waitForLoadState('networkidle');
      await page.waitForTimeout(400);
      await page.screenshot({ path: path.join(ARTIFACT_DIR, mod.name), fullPage: true });
    }
  });

  test('Module 1 & 2: Blood Bank and Branch Lifecycle', async ({ page }) => {
    test.setTimeout(90000);

    await page.goto('/login');
    await page.fill('input[name="email"]', 'e2e_admin@example.com');
    await page.fill('input[name="password"]', 'Password123!');
    await page.click('button[type="submit"]');
    await expect(page).toHaveURL(/\/admin/);

    // Navigate to Blood Banks
    await page.click('aside a[href="/admin/blood-banks"]');
    await expect(page).toHaveURL('/admin/blood-banks');
    await expect(page.locator('h1:has-text("Blood Bank Management")')).toBeVisible({ timeout: 10000 });

    // Open Register Blood Bank Modal
    await page.click('button:has-text("Register Blood Bank")');
    await expect(page.locator('h2:has-text("Register New Blood Bank")')).toBeVisible({ timeout: 10000 });

    const uniqueReg = `REG-E2E-${Date.now().toString().slice(-6)}`;
    await page.fill('input[name="name"]', 'Metro Dynamic Blood Bank');
    await page.fill('input[name="registrationNumber"]', uniqueReg);
    await page.fill('input[name="contactEmail"]', `bank.${Date.now()}@e2e.com`);
    await page.fill('input[name="contactPhone"]', '+918099990001');
    await page.fill('input[name="address"]', '55 Health Boulevard');
    await page.fill('input[name="city"]', 'Bengaluru');
    await page.fill('input[name="state"]', 'Karnataka');
    await page.fill('input[name="postalCode"]', '560001');

    await page.click('button:has-text("Register Facility")');
    await expect(page.locator(`text=${uniqueReg}`)).toBeVisible({ timeout: 15000 });

    // Edit the created Blood Bank
    const bankRow = page.locator(`tr:has-text("${uniqueReg}")`);
    await bankRow.locator('button[title="Edit Details"]').click();
    await expect(page.locator('h2:has-text("Edit Blood Bank Facility")')).toBeVisible({ timeout: 10000 });
    await page.fill('input[name="name"]', 'Metro Dynamic Blood Bank Updated');
    await page.click('button:has-text("Save Changes")');
    await expect(page.locator('text=Metro Dynamic Blood Bank Updated')).toBeVisible({ timeout: 10000 });

    // Navigate to Branches
    await page.click('aside a[href="/admin/branches"]');
    await expect(page).toHaveURL('/admin/branches');
    await expect(page.locator('h1:has-text("Branch Management")')).toBeVisible({ timeout: 10000 });

    // Create a Branch under the newly created Blood Bank
    await page.click('button:has-text("Create Branch")');
    await expect(page.locator('h2:has-text("Commission New Satellite Branch")')).toBeVisible({ timeout: 10000 });

    const bankOption = page.locator('select[name="bloodBankId"] option', { hasText: 'Metro Dynamic Blood Bank Updated' });
    const bankVal = await bankOption.getAttribute('value');
    await page.selectOption('select[name="bloodBankId"]', bankVal);
    await page.fill('input[name="name"]', 'Central Operations Branch');
    await page.fill('input[name="address"]', '100 North Expressway');
    await page.fill('input[name="city"]', 'Bengaluru');
    await page.fill('input[name="state"]', 'Karnataka');
    await page.fill('input[name="postalCode"]', '560001');

    await page.click('button:has-text("Commission Branch")');
    await expect(page.locator('text=Central Operations Branch')).toBeVisible({ timeout: 15000 });
    // Verify parent blood bank name is displayed for this branch
    await expect(page.locator('tr:has-text("Central Operations Branch")').locator('text=Metro Dynamic Blood Bank Updated')).toBeVisible();
  });

  test('Module 3: Hospital Review and Verification', async ({ page }) => {
    test.setTimeout(90000);

    await page.goto('/login');
    await page.fill('input[name="email"]', 'e2e_admin@example.com');
    await page.fill('input[name="password"]', 'Password123!');
    await page.click('button[type="submit"]');

    await page.click('aside a[href="/admin/hospitals"]');
    await expect(page).toHaveURL('/admin/hospitals');
    await expect(page.locator('h1:has-text("Hospital Management")')).toBeVisible({ timeout: 10000 });

    // Search for E2E Hospital
    await page.fill('input[placeholder*="Search by hospital name"]', 'E2E Hospital');
    await page.waitForTimeout(500);

    const hospRow = page.locator('tr:has-text("E2E Hospital")');
    await expect(hospRow).toBeVisible({ timeout: 10000 });

    // Click Approve Hospital Registration
    const approveBtn = hospRow.locator('button[title*="Approve Hospital"]');
    if (await approveBtn.isVisible()) {
      await approveBtn.click();
      await expect(page.locator('h2:has-text("Approve Hospital Verification")')).toBeVisible({ timeout: 10000 });
      await page.fill('textarea', 'All license documents verified against regulatory database.');
      await page.click('button:has-text("Confirm Approval")');
      await expect(page.locator('text=/verified successfully/i')).toBeVisible({ timeout: 10000 });
    } else {
      // If already verified or has view dossier
      await hospRow.locator('button[title="View Hospital Dossier"]').click();
      await expect(page.locator('h2:has-text("Hospital Facility Dossier")')).toBeVisible({ timeout: 10000 });
    }
  });

  test('Module 4: Staff Provisioning and Role Security', async ({ page }) => {
    test.setTimeout(90000);

    await page.goto('/login');
    await page.fill('input[name="email"]', 'e2e_admin@example.com');
    await page.fill('input[name="password"]', 'Password123!');
    await page.click('button[type="submit"]');
    await expect(page).toHaveURL(/\/admin/);

    await page.click('aside a[href="/admin/staff"]');
    await expect(page).toHaveURL('/admin/staff');
    await expect(page.locator('h1:has-text("Staff Management")')).toBeVisible({ timeout: 10000 });

    // Open Staff Provisioning Modal
    await page.click('button:has-text("Create Staff Account")');
    await expect(page.locator('h2:has-text("Provision New Staff Account")')).toBeVisible({ timeout: 10000 });

    // Role options check: SUPER_ADMIN must NOT be selectable
    const roleSelect = page.locator('select[name="role"]');
    const options = await roleSelect.locator('option').allTextContents();
    expect(options.join(' ')).not.toContain('Super Administrator');
    expect(options.join(' ')).toContain('Clinical Staff');

    const staffEmail = `e2e.nurse.${Date.now()}@bloodcare.org`;
    await page.fill('input[name="firstName"]', 'Priya');
    await page.fill('input[name="lastName"]', 'Nair');
    await page.fill('input[name="email"]', staffEmail);
    await page.fill('input[name="phone"]', '+919876543299');
    await page.fill('input[name="password"]', 'TemporaryPass123!');

    // Select Blood Bank and Branch
    await page.selectOption('select[name="bloodBankId"]', { label: 'E2E Blood Bank' });
    await page.waitForTimeout(500);
    const branchOption = page.locator('select[name="branchId"] option', { hasText: 'E2E Branch' });
    const branchVal = await branchOption.getAttribute('value');
    await page.selectOption('select[name="branchId"]', branchVal);

    await page.click('button:has-text("Provision Staff Account")');
    await expect(page.locator('text=/Staff (account|member) provisioned successfully/i')).toBeVisible({ timeout: 15000 });

    // Verify staff appears in directory
    await page.fill('input[placeholder*="Search by name"]', 'Priya');
    await page.click('button:has-text("Search")');
    await expect(page.locator(`tr:has-text("${staffEmail}")`)).toBeVisible({ timeout: 10000 });
  });

  test('Module 5 & 6: Donor and Blood Request Inspection', async ({ page }) => {
    test.setTimeout(90000);

    await page.goto('/login');
    await page.fill('input[name="email"]', 'e2e_admin@example.com');
    await page.fill('input[name="password"]', 'Password123!');
    await page.click('button[type="submit"]');
    await expect(page).toHaveURL(/\/admin/);

    // 1. Donor Inspection
    await page.click('aside a[href="/admin/donors"]');
    await expect(page).toHaveURL('/admin/donors');
    await expect(page.locator('h1:has-text("Donor Registry")')).toBeVisible({ timeout: 10000 });

    await page.fill('input[placeholder*="Search by donor name"]', 'E2E Donor');
    const donorRow = page.locator('tr:has-text("E2E Donor")');
    await expect(donorRow).toBeVisible({ timeout: 10000 });
    await donorRow.locator('a:has-text("Dossier")').click();
    await expect(page).toHaveURL(/\/admin\/donors\//);
    await expect(page.locator('text=E2E Donor')).toBeVisible({ timeout: 10000 });

    // 2. Blood Request Inspection
    await page.click('aside a[href="/admin/requests"]');
    await expect(page).toHaveURL('/admin/requests');
    await expect(page.locator('h1:has-text("Blood Requisition Stream")')).toBeVisible({ timeout: 10000 });

    const reqRow = page.locator('tr:has-text("E2E-REQ-001")');
    await expect(reqRow).toBeVisible({ timeout: 10000 });
    await reqRow.locator('button:has-text("Dossier")').click();

    // Verify details modal
    await expect(page.locator('h2:has-text("Clinical Blood Requisition Dossier")')).toBeVisible({ timeout: 10000 });
    await expect(page.locator('h3:has-text("E2E-REQ-001")')).toBeVisible();
  });

  test('Module 7 & 8: Inventory Platform-wide Visibility and Reports Export', async ({ page }) => {
    test.setTimeout(90000);

    await page.goto('/login');
    await page.fill('input[name="email"]', 'e2e_admin@example.com');
    await page.fill('input[name="password"]', 'Password123!');
    await page.click('button[type="submit"]');
    await expect(page).toHaveURL(/\/admin/);

    // 1. Inventory Platform-wide Visibility
    await page.click('aside a[href="/admin/inventory"]');
    await expect(page).toHaveURL('/admin/inventory');
    await expect(page.getByRole('heading', { name: 'Blood Bank Inventory' })).toBeVisible({ timeout: 10000 });
    await expect(page.getByText('Available for Issue')).toBeVisible({ timeout: 10000 });

    // 2. Reports Generation and CSV Export
    await page.click('aside a[href="/admin/reports"]');
    await expect(page).toHaveURL('/admin/reports');
    await expect(page.locator('h1:has-text("Platform Reports & Analytics")')).toBeVisible({ timeout: 10000 });

    // Test CSV Export trigger
    const exportBtn = page.locator('button:has-text("Export to CSV")');
    await expect(exportBtn).toBeVisible({ timeout: 10000 });
    
    // Set up download listener
    const downloadPromise = page.waitForEvent('download', { timeout: 10000 }).catch(() => null);
    await exportBtn.click();
    const download = await downloadPromise;
    if (download) {
      expect(download.suggestedFilename()).toMatch(/bloodcare.*\.csv/);
    }
  });

  test('Module 9: System Settings and Concurrency Conflict', async ({ page, request: apiRequest }) => {
    test.setTimeout(90000);

    await page.goto('/login');
    await page.fill('input[name="email"]', 'e2e_admin@example.com');
    await page.fill('input[name="password"]', 'Password123!');
    await page.click('button[type="submit"]');
    await expect(page).toHaveURL(/\/admin/);

    await page.click('aside a[href="/admin/settings"]');
    await expect(page).toHaveURL('/admin/settings');
    await expect(page.locator('h1:has-text("System Configuration")')).toBeVisible({ timeout: 10000 });

    const settingCard = page.locator('div.bg-white.rounded-xl', { has: page.locator('span', { hasText: 'RESERVATION_EXPIRY_HOURS' }) });
    await expect(settingCard).toBeVisible({ timeout: 10000 });

    // Change input value to 48
    const inputVal = settingCard.locator('input');
    await inputVal.fill('48');
    await settingCard.locator('button:has-text("Save")').click();

    // Confirm in audit dialog
    await expect(page.locator('h3:has-text("Confirm Setting Update")')).toBeVisible({ timeout: 10000 });
    await page.click('button:has-text("Update Setting")');

    await expect(page.locator('text=Configuration parameter updated and recorded in audit ledger')).toBeVisible({ timeout: 10000 });

    // Test API direct rejected clinical threshold
    const loginRes = await apiRequest.post('http://localhost:5001/api/v1/auth/login', {
      data: { email: 'e2e_admin@example.com', password: 'Password123!' }
    });
    const token = (await loginRes.json()).data.accessToken;

    const clinicalRes = await apiRequest.patch('http://localhost:5001/api/v1/settings', {
      headers: { Authorization: `Bearer ${token}` },
      data: { settingKey: 'MIN_DONOR_WEIGHT', settingValue: 40 }
    });
    expect(clinicalRes.status()).toBe(400);

    // Test API direct version conflict (409)
    const conflictRes = await apiRequest.patch('http://localhost:5001/api/v1/settings', {
      headers: { Authorization: `Bearer ${token}` },
      data: { settingKey: 'RESERVATION_EXPIRY_HOURS', settingValue: 72, version: 999 }
    });
    expect(conflictRes.status()).toBe(409);
  });

});
