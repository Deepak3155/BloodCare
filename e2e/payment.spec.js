
const { test, expect } = require('@playwright/test');

test.describe('Payment & Monetary Donations E2E', () => {

  test.beforeEach(async ({ page }) => {
    page.on('console', msg => console.log('BROWSER:', msg.text()));
    page.on('pageerror', err => console.log('PAGE_ERROR:', err.message));
    page.on('request', request => console.log('REQ:', request.method(), request.url(), request.postData()));
    page.on('response', response => console.log('RES:', response.status(), response.url()));

    await page.route('https://checkout.razorpay.com/v1/checkout.js', route => {
      route.fulfill({
        status: 200,
        contentType: 'application/javascript',
        body: `
          window.Razorpay = function(options) {
            this.options = options;
            this.handlers = {};
            
            this.on = (event, handler) => {
              this.handlers[event] = handler;
            };
            
            this.open = () => {
              if (window.simulateRazorpaySuccess) {
                const paymentId = 'pay_mock_deterministic_e2e_456';
                const orderId = 'order_mock_deterministic_e2e_123';
                const signature = '84b61554fc33836c371b14d9b465294cd6f1ce8f52f70f1c837a5967c851cad0';
                
                // Asynchronously call handler to simulate network delay and allow React to settle
                setTimeout(() => {
                  options.handler({
                  razorpay_payment_id: paymentId,
                  razorpay_order_id: orderId,
                  razorpay_signature: signature
                  });
                }, 1000);
                
              } else if (window.simulateRazorpayCancel) {
                setTimeout(() => options.modal.ondismiss(), 500);
                
              } else if (window.simulateRazorpayFailure) {
                setTimeout(() => {
                  if (this.handlers['payment.failed']) {
                    this.handlers['payment.failed']({ error: { description: 'Insufficient funds' } });
                  }
                }, 500);
                
              } else if (window.simulateRazorpayFreeze) {
                // Do nothing
              }
            };
          };
        `
      });
    });

    await page.goto('/login');
    await page.fill('input[name="email"]', 'e2e_donor@example.com');
    await page.fill('input[name="password"]', 'Password123!');
    await page.click('button[type="submit"]');
    await expect(page).toHaveURL(/\/donor/);
  });

  test('1. Successful payment flow', async ({ page }) => {
    await page.goto('/donor/fund-donation');
    await page.evaluate(() => { window.simulateRazorpaySuccess = true; });
    
    await page.click('button:has-text("Make a Donation")');
    await page.fill('input[type="number"]', '100');
    await page.click('button:has-text("Proceed to Payment")');
    
    await expect(page.locator('text=Payment successful!')).toBeVisible({ timeout: 10000 });
    await expect(page.locator('table')).toContainText('100');
    await expect(page.locator('table')).toContainText('COMPLETED');
  });

  test('2. Cancellation', async ({ page }) => {
    await page.goto('/donor/fund-donation');
    await page.evaluate(() => { window.simulateRazorpayCancel = true; });
    
    await page.click('button:has-text("Make a Donation")');
    await page.fill('input[type="number"]', '200');
    await page.click('button:has-text("Proceed to Payment")');
    
    await expect(page.locator('text=Payment was cancelled.')).toBeVisible({ timeout: 10000 });
  });

  test('3. Payment failure', async ({ page }) => {
    await page.goto('/donor/fund-donation');
    await page.evaluate(() => { window.simulateRazorpayFailure = true; });
    
    await page.click('button:has-text("Make a Donation")');
    await page.fill('input[type="number"]', '300');
    await page.click('button:has-text("Proceed to Payment")');
    
    await expect(page.locator('text=Payment Failed: Insufficient funds')).toBeVisible({ timeout: 10000 });
  });

  test('4. Duplicate submission prevention', async ({ page }) => {
    await page.goto('/donor/fund-donation');
    await page.evaluate(() => { window.simulateRazorpayFreeze = true; });
    
    await page.click('button:has-text("Make a Donation")');
    await page.fill('input[type="number"]', '400');
    
    const button = page.locator('button:has-text("Proceed to Payment")');
    await button.click();
    
    await expect(page.locator('button:has-text("Processing...")')).toBeDisabled();
  });

  test('5. Secret exposure check', async ({ page }) => {
    await page.goto('/donor/fund-donation');
    const content = await page.content();
    expect(content).not.toContain('rzp_test_secret_e2e');
    expect(content).not.toContain('whsec_e2e');
  });
});
