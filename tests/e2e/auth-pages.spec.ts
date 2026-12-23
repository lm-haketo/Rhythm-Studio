import { expect, test } from '@playwright/test';

const ALLOWED_ORIGINS = [
  'http://127.0.0.1:4173',
  'http://localhost:4173',
  'https://identitytoolkit.googleapis.com',
  'https://securetoken.googleapis.com',
  'https://firestore.googleapis.com',
];

test.describe('Auth Split-Screen Pages (/signin.html & /signup.html) — Layout, .u411, .u404 & CSP', () => {
  for (const vp of [
    { name: 'desktop-1440', width: 1440, height: 900 },
    { name: 'mobile-390', width: 390, height: 844 },
  ]) {
    test(`/signup.html (${vp.name}): .u411-s nằm gọn trong signup-card, .u404-bars hiển thị đúng, không tràn ngang, 0 lỗi CSP`, async ({
      page,
    }) => {
      const pageErrors: string[] = [];
      const cspErrors: string[] = [];
      const unauthorizedRequests: string[] = [];

      page.on('pageerror', (err) => pageErrors.push(err.message));
      page.on('console', (msg) => {
        if (msg.type() === 'error' && /content security policy|csp/i.test(msg.text())) {
          cspErrors.push(msg.text());
        }
      });
      page.on('request', (req) => {
        const url = req.url();
        if (url.startsWith('data:') || url.startsWith('blob:')) return;
        if (!ALLOWED_ORIGINS.some((origin) => url.startsWith(origin))) {
          unauthorizedRequests.push(url);
        }
      });

      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.goto('/signup.html');
      await page.waitForTimeout(150);

      // 1. Kiểm tra không tràn ngang
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth,
      );
      expect(overflow, `Horizontal overflow on /signup.html ${vp.name}: ${overflow}px`).toBeLessThanOrEqual(2);

      // 2. Kiểm tra bounding-box .u411-s nằm gọn trong [data-testid="signup-card"]
      const card = page.getByTestId('signup-card');
      const u411 = page.locator('.u411-s').first();
      await expect(card).toBeVisible();
      await expect(u411).toBeVisible();

      const cardBox = await card.boundingBox();
      const u411Box = await u411.boundingBox();
      expect(cardBox).not.toBeNull();
      expect(u411Box).not.toBeNull();

      expect(u411Box!.x, '.u411-s tràn lề trái signup-card').toBeGreaterThanOrEqual(cardBox!.x - 1);
      expect(
        u411Box!.x + u411Box!.width,
        '.u411-s tràn lề phải signup-card',
      ).toBeLessThanOrEqual(cardBox!.x + cardBox!.width + 1);
      expect(u411Box!.y, '.u411-s tràn mép trên signup-card').toBeGreaterThanOrEqual(cardBox!.y - 1);
      expect(
        u411Box!.y + u411Box!.height,
        '.u411-s tràn mép dưới signup-card',
      ).toBeLessThanOrEqual(cardBox!.y + cardBox!.height + 1);

      // 3. Kiểm tra .u404-bars hiển thị đúng với 4 thanh có kích thước > 0
      const pwInput = page.locator('#signup-password');
      await pwInput.fill('RapStudio2026!');
      const barsContainer = page.locator('.u404-bars').first();
      await expect(barsContainer).toBeVisible();
      const barsBox = await barsContainer.boundingBox();
      expect(barsBox).not.toBeNull();
      expect(barsBox!.width).toBeGreaterThan(40);
      expect(barsBox!.height).toBeGreaterThanOrEqual(3);

      const barCount = await barsContainer.locator('> *').count();
      expect(barCount).toBe(4);
      const firstBarBox = await barsContainer.locator('> *').first().boundingBox();
      expect(firstBarBox).not.toBeNull();
      expect(firstBarBox!.width).toBeGreaterThan(10);
      expect(firstBarBox!.height).toBeGreaterThanOrEqual(3);

      // 4. Không có lỗi CSP / runtime / request trái phép
      expect(cspErrors, `CSP errors: ${cspErrors.join(' | ')}`).toEqual([]);
      expect(pageErrors, `Page errors: ${pageErrors.join(' | ')}`).toEqual([]);
      expect(unauthorizedRequests, `Unauthorized requests: ${unauthorizedRequests.join(', ')}`).toEqual([]);
    });

    test(`/signin.html (${vp.name}): bố cục split-screen không tràn ngang, 0 lỗi CSP/runtime`, async ({
      page,
    }) => {
      const pageErrors: string[] = [];
      const cspErrors: string[] = [];
      const unauthorizedRequests: string[] = [];

      page.on('pageerror', (err) => pageErrors.push(err.message));
      page.on('console', (msg) => {
        if (msg.type() === 'error' && /content security policy|csp/i.test(msg.text())) {
          cspErrors.push(msg.text());
        }
      });
      page.on('request', (req) => {
        const url = req.url();
        if (url.startsWith('data:') || url.startsWith('blob:')) return;
        if (!ALLOWED_ORIGINS.some((origin) => url.startsWith(origin))) {
          unauthorizedRequests.push(url);
        }
      });

      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.goto('/signin.html');
      await page.waitForTimeout(150);

      await expect(page.locator('form').first()).toBeVisible();
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth,
      );
      expect(overflow, `Horizontal overflow on /signin.html ${vp.name}: ${overflow}px`).toBeLessThanOrEqual(2);

      expect(cspErrors, `CSP errors: ${cspErrors.join(' | ')}`).toEqual([]);
      expect(pageErrors, `Page errors: ${pageErrors.join(' | ')}`).toEqual([]);
      expect(unauthorizedRequests, `Unauthorized requests: ${unauthorizedRequests.join(', ')}`).toEqual([]);
    });
  }
});
