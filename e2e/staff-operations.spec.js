const { test, expect } = require('@playwright/test');
const path = require('path');

const ARTIFACT_DIR = 'C:/Users/ADMIN/.gemini/antigravity/brain/7b7c1c75-a4fc-4883-84e4-57e433642583';

test.describe('Staff Operations Refinement & Visual Evidence (Phase 6.5B)', () => {
  test('Capture Desktop & Mobile Screenshots and Verify Workflows', async ({ browser }) => {
    test.setTimeout(60000);
    // 1. Desktop Context (1280x800)
    const desktopContext = await browser.newContext({
      viewport: { width: 1280, height: 800 },
    });
    const desktopPage = await desktopContext.newPage();

    // Staff Login
    await desktopPage.goto('/login');
    await desktopPage.fill('input[name="email"]', 'e2e_staff@example.com');
    await desktopPage.fill('input[name="password"]', 'Password123!');
    await desktopPage.click('button[type="submit"]');
    await expect(desktopPage).toHaveURL(/\/staff/);

    // Page 1: Appointments
    await desktopPage.click('aside a[href="/staff/appointments"]');
    await expect(desktopPage.locator('h1:has-text("Appointments & Intake")')).toBeVisible({ timeout: 10000 });
    await desktopPage.waitForTimeout(800);
    await desktopPage.screenshot({
      path: path.join(ARTIFACT_DIR, '16_staff_appointments_desktop.png'),
      fullPage: true,
    });

    // Page 2: Phlebotomy & Collection
    await desktopPage.click('aside a[href="/staff/donations/collection"]');
    await expect(desktopPage.locator('h1:has-text("Phlebotomy & Collection")')).toBeVisible({ timeout: 10000 });
    await desktopPage.waitForTimeout(800);
    await desktopPage.screenshot({
      path: path.join(ARTIFACT_DIR, '17_staff_collection_desktop.png'),
      fullPage: true,
    });

    // Page 3: Laboratory Queue
    await desktopPage.click('aside a[href="/staff/laboratory"]');
    await expect(desktopPage.locator('h1:has-text("Laboratory & Testing Queue")')).toBeVisible({ timeout: 10000 });
    await desktopPage.waitForTimeout(800);
    await desktopPage.screenshot({
      path: path.join(ARTIFACT_DIR, '18_staff_laboratory_desktop.png'),
      fullPage: true,
    });

    // Page 4: Component Separation
    await desktopPage.click('aside a[href="/staff/laboratory/components"]');
    await expect(desktopPage.locator('h1:has-text("Component Separation")')).toBeVisible({ timeout: 10000 });
    await desktopPage.waitForTimeout(800);
    await desktopPage.screenshot({
      path: path.join(ARTIFACT_DIR, '19_staff_components_desktop.png'),
      fullPage: true,
    });

    // Page 5: Central Blood Inventory
    await desktopPage.click('aside a[href="/staff/inventory"]');
    await expect(desktopPage.locator('h1:has-text("Blood Bank Inventory")')).toBeVisible({ timeout: 10000 });
    await desktopPage.waitForTimeout(800);
    await desktopPage.screenshot({
      path: path.join(ARTIFACT_DIR, '20_staff_inventory_desktop.png'),
      fullPage: true,
    });

    // Page 6: Requests & Issues Queue
    await desktopPage.click('aside a[href="/staff/requests"]');
    await expect(desktopPage.locator('h1:has-text("Hospital Requests & Blood Issues")')).toBeVisible({ timeout: 10000 });
    await desktopPage.waitForTimeout(800);
    await desktopPage.screenshot({
      path: path.join(ARTIFACT_DIR, '21_staff_requests_desktop.png'),
      fullPage: true,
    });

    await desktopContext.close();

    // 2. Mobile Context (iPhone 12/13/14 realistic viewport)
    const mobileContext = await browser.newContext({
      viewport: { width: 390, height: 844 },
      isMobile: true,
    });
    const mobilePage = await mobileContext.newPage();

    // Staff Login on Mobile
    await mobilePage.goto('/login');
    await mobilePage.fill('input[name="email"]', 'e2e_staff@example.com');
    await mobilePage.fill('input[name="password"]', 'Password123!');
    await mobilePage.click('button[type="submit"]');
    await expect(mobilePage).toHaveURL(/\/staff/);

    const navigateMobile = async (href) => {
      // Ensure drawer is open if mobile
      const drawerButton = mobilePage.locator('button[aria-label="Open mobile navigation drawer"]');
      if (await drawerButton.isVisible()) {
        await drawerButton.click();
        await mobilePage.waitForTimeout(200);
      }
      await mobilePage.locator(`aside a[href="${href}"]`).dispatchEvent('click');
      await mobilePage.waitForTimeout(400);
    };

    // Mobile Page 1: Appointments
    await navigateMobile('/staff/appointments');
    await expect(mobilePage.locator('h1:has-text("Appointments & Intake")')).toBeVisible({ timeout: 10000 });
    await mobilePage.waitForTimeout(800);
    await mobilePage.screenshot({
      path: path.join(ARTIFACT_DIR, '16_staff_appointments_mobile.png'),
      fullPage: true,
    });

    // Mobile Page 2: Phlebotomy & Collection
    await navigateMobile('/staff/donations/collection');
    await expect(mobilePage.locator('h1:has-text("Phlebotomy & Collection")')).toBeVisible({ timeout: 10000 });
    await mobilePage.waitForTimeout(800);
    await mobilePage.screenshot({
      path: path.join(ARTIFACT_DIR, '17_staff_collection_mobile.png'),
      fullPage: true,
    });

    // Mobile Page 3: Laboratory Queue
    await navigateMobile('/staff/laboratory');
    await expect(mobilePage.locator('h1:has-text("Laboratory & Testing Queue")')).toBeVisible({ timeout: 10000 });
    await mobilePage.waitForTimeout(800);
    await mobilePage.screenshot({
      path: path.join(ARTIFACT_DIR, '18_staff_laboratory_mobile.png'),
      fullPage: true,
    });

    // Mobile Page 4: Component Separation
    await navigateMobile('/staff/laboratory/components');
    await expect(mobilePage.locator('h1:has-text("Component Separation")')).toBeVisible({ timeout: 10000 });
    await mobilePage.waitForTimeout(800);
    await mobilePage.screenshot({
      path: path.join(ARTIFACT_DIR, '19_staff_components_mobile.png'),
      fullPage: true,
    });

    // Mobile Page 5: Central Blood Inventory
    await navigateMobile('/staff/inventory');
    await expect(mobilePage.locator('h1:has-text("Blood Bank Inventory")')).toBeVisible({ timeout: 10000 });
    await mobilePage.waitForTimeout(800);
    await mobilePage.screenshot({
      path: path.join(ARTIFACT_DIR, '20_staff_inventory_mobile.png'),
      fullPage: true,
    });

    // Mobile Page 6: Requests & Issues Queue
    await navigateMobile('/staff/requests');
    await expect(mobilePage.locator('h1:has-text("Hospital Requests & Blood Issues")')).toBeVisible({ timeout: 10000 });
    await mobilePage.waitForTimeout(800);
    await mobilePage.screenshot({
      path: path.join(ARTIFACT_DIR, '21_staff_requests_mobile.png'),
      fullPage: true,
    });

    await mobileContext.close();
  });
});
