const { test, expect } = require('@playwright/test');

test.describe('Authentication & RBAC E2E', () => {
  
  test('1. Donor Login & Logout Flow', async ({ page }) => {
page.on('console', msg => console.log('BROWSER CONSOLE:', msg.text()));
page.on('request', req => console.log('REQ:', req.method(), req.url()));
page.on('response', res => console.log('RES:', res.status(), res.url()));
    await page.goto('/login');
    
    // Login
    await page.fill('input[name="email"]', 'e2e_donor@example.com');
    await page.fill('input[name="password"]', 'Password123!');
    await page.click('button[type="submit"]');
    
    // Verify Dashboard
    await expect(page).toHaveURL(/\/donor/);
    await expect(page.getByRole('heading', { name: 'Dashboard', level: 1 })).toBeVisible();
    
    // Logout
    await page.getByRole('button', { name: /Sign Out|Logout/i }).click();
    await expect(page).toHaveURL('/login');
    
    // Verify protected route access is blocked
    await page.goto('/donor');
    await expect(page).toHaveURL('/login');
  });

  test('2. Hospital Login Flow', async ({ page }) => {
    await page.goto('/login');
    await page.fill('input[name="email"]', 'e2e_hospital@example.com');
    await page.fill('input[name="password"]', 'Password123!');
    await page.click('button[type="submit"]');
    await expect(page).toHaveURL(/\/hospital/);
  });
  
  test('3. Staff Login Flow', async ({ page }) => {
    await page.goto('/login');
    await page.fill('input[name="email"]', 'e2e_staff@example.com');
    await page.fill('input[name="password"]', 'Password123!');
    await page.click('button[type="submit"]');
    await expect(page).toHaveURL(/\/staff/);
  });

  test('4. Admin Login Flow', async ({ page }) => {
    await page.goto('/login');
    await page.fill('input[name="email"]', 'e2e_admin@example.com');
    await page.fill('input[name="password"]', 'Password123!');
    await page.click('button[type="submit"]');
    await expect(page).toHaveURL(/\/admin/);
  });

  test('5. RBAC: Donor attempting to access Admin routes', async ({ page }) => {
    // Login as Donor
    await page.goto('/login');
    await page.fill('input[name="email"]', 'e2e_donor@example.com');
    await page.fill('input[name="password"]', 'Password123!');
    await page.click('button[type="submit"]');
    await expect(page).toHaveURL(/\/donor/);
    
    // Direct navigation to admin
    await page.goto('/admin');
    // Should be redirected or shown forbidden
    await expect(page).toHaveURL(/\/unauthorized/);
  });

  test('6. RBAC: Staff attempting System Settings', async ({ page }) => {
    await page.goto('/login');
    await page.fill('input[name="email"]', 'e2e_staff@example.com');
    await page.fill('input[name="password"]', 'Password123!');
    await page.click('button[type="submit"]');
    await expect(page).toHaveURL(/\/staff/);
    
    await page.goto('/admin/settings');
    await expect(page).toHaveURL(/\/unauthorized/);
  });
});
