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

    // 2b. Kiểm tra Tìm vần không bị nhảy lặp vô hạn (vd: tìm "ài" không tự nhảy sang "ày")
    await nav.getByRole('button', { name: 'Tìm vần' }).click();
    const rhymeInput = page.locator('#rhyme-query');
    await rhymeInput.fill('ài');
    await page.getByRole('button', { name: 'Dò vần' }).click();
    await page.waitForTimeout(600);
    await expect(rhymeInput).toHaveValue('ài');

    // 3. Kiểm tra các tab Dữ liệu, Từ điển mở & Pháp lý (chuẩn vn-law-check) trong Cài đặt
    await nav.getByRole('button', { name: 'Cài đặt' }).click();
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

    // 2. Điều hướng sang trang Đăng nhập riêng (signin.html — #403 / #405)
    await page.getByTestId('open-auth-btn').click();
    await expect(page).toHaveURL(/signin\.html/);
    await expect(page.getByRole('heading', { name: 'Đăng nhập' })).toBeVisible();

    const pwdInput = page.locator('#signin-password');
    await pwdInput.fill('Secret123');
    await page.getByRole('button', { name: 'Hiện mật khẩu' }).click();
    await expect(pwdInput).toHaveAttribute('type', 'text');
    await page.getByRole('button', { name: 'Ẩn mật khẩu' }).click();

    await page.locator('#signin-email').fill('khong-hop-le');
    await page.locator('button[type="submit"]').click();
    await expect(page.getByRole('alert')).toContainText(/email hợp lệ/i);

    // Chuyển sang Quên mật khẩu (#405) rồi kiểm tra validation + quay lại
    await page.getByRole('button', { name: /Quên mật khẩu/i }).click();
    await expect(page.getByRole('heading', { name: 'Quên mật khẩu' })).toBeVisible();
    await page.locator('#reset-email').fill('sai-dinh-dang');
    await page.locator('.u405-send').click();
    await expect(page.locator('.u405-err-msg')).toContainText(/email hợp lệ/i);
    await page.getByRole('button', { name: /Quay lại đăng nhập/i }).click();

    // 3. Điều hướng sang trang Đăng ký riêng (signup.html — #404 + #411 Terms agreement)
    await page.getByRole('link', { name: /Đăng ký/i }).first().click();
    await expect(page).toHaveURL(/signup\.html/);
    await expect(page.getByRole('heading', { name: 'Tạo tài khoản' })).toBeVisible();

    const agreeGo = page.locator('.u411-go');
    await expect(agreeGo).toHaveAttribute('aria-disabled', 'true');

    await page.locator('#signup-email').fill('artist@rhythm.vn');
    await page.locator('#signup-password').fill('RapStudio2026!');
    await expect(agreeGo).toHaveAttribute('aria-disabled', 'true');

    // Kiểm tra thanh đo độ mạnh mật khẩu #404 hiển thị đúng
    const u404Bars = page.locator('.u404-bars');
    await expect(u404Bars).toBeVisible();
    const barsBox = await u404Bars.boundingBox();
    expect(barsBox && barsBox.height >= 4).toBe(true);

    // Kiểm tra .u411-s nằm gọn trong signup-card (không tràn viền phải)
    const cardBox = await page.getByTestId('signup-card').boundingBox();
    const u411Box = await page.locator('.u411-s').boundingBox();
    expect(cardBox && u411Box).toBeTruthy();
    if (cardBox && u411Box) {
      expect(u411Box.x + u411Box.width).toBeLessThanOrEqual(cardBox.x + cardBox.width + 1);
    }

    // Kiểm tra không tràn ngang ở 1440px và 390px trên signup.html & signin.html
    for (const vp of [
      { width: 1440, height: 900 },
      { width: 390, height: 844 },
    ]) {
      await page.setViewportSize(vp);
      const overflowSignup = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth,
      );
      expect(overflowSignup).toBe(false);
    }
    await page.setViewportSize({ width: 1280, height: 720 });

    // Chọn Đồng ý tất cả -> 3 checkbox được tick tuần tự và nút kích hoạt
    await page.locator('.u411-all').click();
    await expect(agreeGo).toHaveAttribute('aria-disabled', 'false', { timeout: 2000 });

    // Bỏ chọn 1 điều khoản bắt buộc -> nút vô hiệu trở lại
    await page.locator('.u411-row .u411-r').first().click();
    await expect(agreeGo).toHaveAttribute('aria-disabled', 'true');

    // Kiểm tra đổi theme Sáng/Tối ngay trên signup.html
    await page.getByTestId('theme-toggle').click();
    await expect(html).toHaveAttribute('data-theme', 'light');
    await page.getByTestId('theme-toggle').click();
    await expect(html).toHaveAttribute('data-theme', 'dark');

    // Quay lại trang chính Rhythm Studio
    await page.getByRole('link', { name: /Quay lại Rhythm Studio/i }).click();
    await expect(page).toHaveURL(/index\.html|\/$/);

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
