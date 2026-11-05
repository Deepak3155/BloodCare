const { test, expect } = require('@playwright/test');

test.describe('Browser RBAC Regression', () => {

  test('Donor cannot access staff, hospital, or admin routes', async ({ page }) => {
    await page.goto('/login');
    await page.fill('input[name="email"]', 'e2e_donor@example.com');
    await page.fill('input[name="password"]', 'Password123!');
    await page.click('button[type="submit"]');
    await expect(page).toHaveURL(/\/donor/);

    // Try Admin
    await page.goto('/admin');
    await expect(page).not.toHaveURL(/\/admin/);

    // Try Staff
    await page.goto('/staff');
    await expect(page).not.toHaveURL(/\/staff/);

    // Try Hospital
    await page.goto('/hospital');
    await expect(page).not.toHaveURL(/\/hospital/);
  });

  test('Hospital cannot access admin or staff-only routes', async ({ page }) => {
    await page.goto('/login');
    await page.fill('input[name="email"]', 'e2e_hospital@example.com');
    await page.fill('input[name="password"]', 'Password123!');
    await page.click('button[type="submit"]');
    await expect(page).toHaveURL(/\/hospital/);

    await page.goto('/admin');
    await expect(page).not.toHaveURL(/\/admin/);

    await page.goto('/staff');
    await expect(page).not.toHaveURL(/\/staff/);
  });

  test('Staff cannot access super-admin settings', async ({ page }) => {
    await page.goto('/login');
    await page.fill('input[name="email"]', 'e2e_staff@example.com');
    await page.fill('input[name="password"]', 'Password123!');
    await page.click('button[type="submit"]');
    await expect(page).toHaveURL(/\/staff/);

    await page.goto('/admin/settings');
    await expect(page).not.toHaveURL(/\/admin\/settings/);
  });

});
