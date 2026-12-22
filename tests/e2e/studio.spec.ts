import { expect, test } from '@playwright/test';

const ALLOWED_ORIGINS = ['http://127.0.0.1:4173', 'http://localhost:4173'];

test.describe('Rhythm Studio — E2E, Security, Privacy, A11y & Responsive', () => {
  test('luồng người dùng đầy đủ: 0 outbound request, tạo dự án, chống XSS, điều hướng, pháp lý, reload persistence', async ({
    page,
  }) => {
    const externalRequests: string[] = [];
    const pageErrors: string[] = [];

    page.on('request', (req) => {
      const url = req.url();
      if (url.startsWith('data:') || url.startsWith('blob:')) return;
      if (!ALLOWED_ORIGINS.some((origin) => url.startsWith(origin))) {
        externalRequests.push(url);
      }
    });
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await page.goto('/');
    await expect(page).toHaveTitle(/Rhythm Studio/i);

    // 1. Tạo dự án mới với chuỗi có payload XSS để kiểm chứng an toàn render
    const xssTitle = 'Đêm Sài Gòn <img src=x onerror="window.__xss=true">';
    const newBtn = page.getByRole('button', { name: /Tạo dự án mới|Dự án mới/i }).first();
    await newBtn.click();

    const dialog = page.getByRole('dialog', { name: 'Tạo dự án mới' });
    await dialog.locator('#new-prj-title').fill(xssTitle);
    await dialog.locator('#new-prj-theme').fill('Tự sự về hành trình xa nhà');
    await dialog.locator('button[type="submit"]').click();
    await expect(dialog).toBeHidden();

    // Xác nhận không có XSS nào thực thi
    const xssTriggered = await page.evaluate(() => Boolean((window as unknown as { __xss?: boolean }).__xss));
    expect(xssTriggered).toBe(false);

    // 2. Điều hướng qua tất cả các màn hình chính, kiểm tra không có màn hình trống/Coming soon/crash
    const navLabels = ['Tìm vần', 'Flow Lab', 'Adlib Studio', 'Phòng viết lời', 'Cài đặt'];
    const nav = page.getByRole('navigation', { name: 'Điều hướng chính' });

    for (const label of navLabels) {
      await nav.getByRole('button', { name: label }).click();
      await page.waitForTimeout(150);
      const bodyText = await page.locator('main').first().innerText();
      expect(bodyText.trim().length, `Main view empty for ${label}`).toBeGreaterThan(10);
      expect(bodyText).not.toMatch(/coming soon|placeholder|TODO/i);
    }

    // 3. Kiểm tra các tab Dữ liệu, Từ điển mở & Pháp lý (chuẩn vn-law-check) trong Cài đặt
    const main = page.locator('main').first();
    await main.getByRole('tab', { name: 'Dữ liệu & Sao lưu' }).click();
    await expect(main).toContainText(/Xóa toàn bộ dữ liệu/i);

    await main.getByRole('tab', { name: 'Từ điển mở' }).click();
    await expect(main).toContainText(/CC BY-SA 4\.0|DATA_LICENSE/i);

    await main.getByRole('tab', { name: 'Pháp lý & Quyền riêng tư' }).click();
    await expect(main).toContainText(/91\/2025\/QH15/);
    await expect(main).toContainText(/Không có đồng ý ngầm/i);

    // 4. Reload trang xác nhận dữ liệu dự án lưu bền vững trong IndexedDB
    await page.reload();
    await nav.getByRole('button', { name: 'Dự án của tôi' }).click();
    await expect(page.locator('main').first()).toContainText('Đêm Sài Gòn');

    // 5. Xác nhận 0 outbound request & 0 lỗi runtime JS
    expect(externalRequests, `Phát hiện request ra ngoài: ${externalRequests.join(', ')}`).toEqual([]);
    expect(pageErrors, `Phát hiện pageerror: ${pageErrors.join(' | ')}`).toEqual([]);
  });

  test('kiểm tra Responsive (Desktop 1440, Tablet 768, Mobile 390) không vỡ layout ngang', async ({
    page,
  }) => {
    const viewports = [
      { name: 'desktop', width: 1440, height: 900 },
      { name: 'tablet', width: 768, height: 1024 },
      { name: 'mobile', width: 390, height: 844 },
    ];

    for (const vp of viewports) {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.goto('/');
      await page.waitForTimeout(150);

      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth,
      );
      expect(overflow, `Horizontal overflow on ${vp.name}: ${overflow}px`).toBeLessThanOrEqual(2);
    }
  });
});
