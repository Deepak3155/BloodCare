const { test, expect } = require('@playwright/test');

test.describe('Full Blood Traceability Lifecycle', () => {

  test('Donor to Patient Lifecycle', async ({ browser }) => {
    // We will use a single browser context but different pages, or clear cookies?
    // Let's use separate browser contexts for each role
    const donorContext = await browser.newContext();
    const staffContext = await browser.newContext();
    const hospitalContext = await browser.newContext();
    
    // 1. Staff Logs in to manage appointment
    const staffPage = await staffContext.newPage();
    await staffPage.goto('/login');
    await staffPage.fill('input[name="email"]', 'e2e_staff@example.com');
    await staffPage.fill('input[name="password"]', 'Password123!');
    await staffPage.click('button[type="submit"]');
    await expect(staffPage).toHaveURL(/\/staff/);

    // 2. Donor Logs in and views appointments
    const donorPage = await donorContext.newPage();
    await donorPage.goto('/login');
    await donorPage.fill('input[name="email"]', 'e2e_donor@example.com');
    await donorPage.fill('input[name="password"]', 'Password123!');
    await donorPage.click('button[type="submit"]');
    await expect(donorPage).toHaveURL(/\/donor/);
    
    await donorPage.click('nav a:has-text("Appointments")');
    await expect(donorPage.locator('h2:has-text("My Appointments")')).toBeVisible({ timeout: 10000 });
    
    // 3. Hospital logs in and views blood requests
    const hospitalPage = await hospitalContext.newPage();
    await hospitalPage.goto('/login');
    await hospitalPage.fill('input[name="email"]', 'e2e_hospital@example.com');
    await hospitalPage.fill('input[name="password"]', 'Password123!');
    await hospitalPage.click('button[type="submit"]');
    await expect(hospitalPage).toHaveURL(/\/hospital/);
    
    // Check Hospital Blood Requests
    await hospitalPage.click('nav a:has-text("Blood Requests")');
    await expect(hospitalPage.locator('main h1, h1:has-text("Blood Requests")').first()).toContainText('Blood Requests', { timeout: 10000 });
    
    // Close contexts
    await donorContext.close();
    await staffContext.close();
    await hospitalContext.close();
  });
});
