import { expect, test } from '@playwright/test';

const ALLOWED_ORIGINS = [
  'http://127.0.0.1:4173',
  'http://localhost:4173',
  'https://identitytoolkit.googleapis.com',
  'https://securetoken.googleapis.com',
  'https://firestore.googleapis.com',
];

test.describe('Rhythm Studio — E2E, Light/Dark Theme, Auth Modal, Security & Responsive', () => {
  test('luồng khách (local-first): tạo dự án, chống XSS, điều hướng, pháp lý, reload persistence & 0 CDN/tracker request', async ({
    page,
  }) => {
    const unauthorizedRequests: string[] = [];
    const pageErrors: string[] = [];

    page.on('request', (req) => {
      const url = req.url();
      if (url.startsWith('data:') || url.startsWith('blob:')) return;
      if (!ALLOWED_ORIGINS.some((origin) => url.startsWith(origin))) {
        unauthorizedRequests.push(url);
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

    // 5. Xác nhận 0 request trái phép (CDN/font ngoài/tracker) & 0 lỗi runtime JS
    expect(unauthorizedRequests, `Phát hiện request ngoài danh sách cho phép: ${unauthorizedRequests.join(', ')}`).toEqual([]);
    expect(pageErrors, `Phát hiện pageerror: ${pageErrors.join(' | ')}`).toEqual([]);
  });

  test('chuyển đổi Sáng/Tối (#219), giữ nguyên sau reload & mở Auth Modal (#403/#404/#405)', async ({
    page,
  }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await page.goto('/');

    // 1. Mặc định dark -> chuyển sang light -> reload giữ nguyên light -> chuyển lại dark
    const html = page.locator('html');
    await expect(html).toHaveAttribute('data-theme', 'dark');

    const themeToggle = page.getByTestId('theme-toggle');
    await themeToggle.click();
    await expect(html).toHaveAttribute('data-theme', 'light');

    await page.reload();
    await expect(html).toHaveAttribute('data-theme', 'light');

    await page.getByTestId('theme-toggle').click();
    await expect(html).toHaveAttribute('data-theme', 'dark');

    // 2. Mở Auth Modal (#403 Đăng nhập)
    await page.getByTestId('open-auth-btn').click();
    const authDialog = page.getByRole('dialog', { name: 'Đăng nhập' });
    await expect(authDialog).toBeVisible();

    // Kiểm tra nút hiện/ẩn mật khẩu & validation email lỗi
    const pwdInput = authDialog.locator('input[type="password"]');
    await pwdInput.fill('Secret123');
    await authDialog.getByRole('button', { name: 'Hiện mật khẩu' }).click();
    await expect(authDialog.locator('input[type="text"]').last()).toHaveValue('Secret123');
    await authDialog.getByRole('button', { name: 'Ẩn mật khẩu' }).click();

    await authDialog.locator('input[type="email"]').fill('khong-hop-le');
    await authDialog.locator('button[type="submit"]').click();
    await expect(authDialog.getByRole('alert')).toContainText(/email hợp lệ/i);

    // 3. Chuyển sang Đăng ký (#404 — password strength 4/4 + consent checkbox 91/2025/QH15)
    await authDialog.getByRole('button', { name: 'Tạo tài khoản' }).click();
    const signUpDialog = page.getByRole('dialog', { name: 'Tạo tài khoản' });
    await expect(signUpDialog).toBeVisible();

    const submitSignUp = signUpDialog.locator('button[type="submit"]');
    await expect(submitSignUp).toBeDisabled();

    await signUpDialog.locator('input[type="email"]').fill('artist@rhythm.vn');
    await signUpDialog.locator('input[type="password"]').fill('RapStudio2026!');
    await expect(signUpDialog.getByLabel('Độ mạnh mật khẩu 4 trên 4')).toBeVisible();
    // Vẫn bị khóa khi chưa tick checkbox đồng ý
    await expect(submitSignUp).toBeDisabled();

    await signUpDialog.locator('input[type="checkbox"]').check();
    await expect(submitSignUp).toBeEnabled();

    // 4. Chuyển sang Quên mật khẩu (#405)
    await signUpDialog.getByRole('button', { name: 'Quay lại đăng nhập' }).click();
    await page.getByRole('dialog', { name: 'Đăng nhập' }).getByRole('button', { name: /Quên mật khẩu/i }).click();
    const resetDialog = page.getByRole('dialog', { name: 'Khôi phục mật khẩu' });
    await expect(resetDialog).toBeVisible();
    await expect(resetDialog).toContainText(/không tiết lộ trạng thái đăng ký/i);

    // Đóng modal an toàn
    await resetDialog.getByRole('button', { name: /Đóng/i }).click();
    await expect(resetDialog).toBeHidden();

    expect(pageErrors, `Phát hiện pageerror: ${pageErrors.join(' | ')}`).toEqual([]);
  });

  test('kiểm tra Responsive (Desktop 1440, Tablet 768, Mobile 390) không vỡ layout ngang ở cả Sáng & Tối', async ({
    page,
  }) => {
    const viewports = [
      { name: 'desktop', width: 1440, height: 900 },
      { name: 'tablet', width: 768, height: 1024 },
      { name: 'mobile', width: 390, height: 844 },
    ];

    for (const theme of ['dark', 'light'] as const) {
      await page.goto('/');
      const current = await page.locator('html').getAttribute('data-theme');
      if (current !== theme) {
        await page.getByTestId('theme-toggle').click();
        await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
      }

      for (const vp of viewports) {
        await page.setViewportSize({ width: vp.width, height: vp.height });
        await page.waitForTimeout(120);

        const overflow = await page.evaluate(
          () => document.documentElement.scrollWidth - window.innerWidth,
        );
        expect(overflow, `Horizontal overflow on ${theme}/${vp.name}: ${overflow}px`).toBeLessThanOrEqual(2);
      }
    }
  });
});
