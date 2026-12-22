# Miễn trừ trách nhiệm & Quyền riêng tư — Rhythm Studio

> Tài liệu này được soạn theo tinh thần minh bạch dữ liệu của **Luật Bảo vệ dữ liệu cá nhân số 91/2025/QH15** và các nguyên tắc pháp lý nguồn mở. Đây là thông tin chung của dự án, không phải tư vấn pháp lý chuyên ngành.

## 1. Lưu trữ cục bộ (Local-first) & Không gửi dữ liệu ra ngoài
- **Rhythm Studio** chạy hoàn toàn trên trình duyệt của người dùng.
- Toàn bộ lời rap, dàn ý câu chuyện, adlib, cài đặt flow, từ điển cá nhân và file beat chỉ được lưu cục bộ trong **IndexedDB** và **localStorage** trên thiết bị của bạn.
- Ứng dụng **không có máy chủ backend**, không đăng nhập, không gọi API AI đám mây, không quảng cáo, không công cụ theo dõi và không tải tài nguyên từ bên thứ ba (CSP chặn kết nối ra ngoài).

## 2. Minh bạch thuật toán cục bộ
- Mọi gợi ý vần, phân tích mật độ âm tiết, gợi ý flow và gợi ý adlib đều chạy **thuần quy tắc & từ điển mở tại máy của bạn**.
- Công cụ **không tự động viết rap thay bạn** và không tự ý ghi đè lời gốc. Các gợi ý chỉ mang tính tham khảo hỗ trợ sáng tác.

## 3. Quyền của người dùng đối với dữ liệu (Luật BVDLCN 91/2025/QH15)
- **Truy cập & chỉnh sửa**: bạn toàn quyền xem, sửa mọi nội dung trực tiếp trên thiết bị.
- **Sao lưu & di chuyển dữ liệu**: sử dụng tính năng *Cài đặt → Dữ liệu → Xuất sao lưu JSON* hoặc *Xuất lời TXT*.
- **Xóa toàn bộ dữ liệu**: sử dụng nút *Cài đặt → Dữ liệu → Xóa toàn bộ dữ liệu trên máy này* (có bước xác nhận riêng, xóa vĩnh viễn IndexedDB và localStorage).
- **Không đồng ý ngầm**: Rhythm Studio không áp dụng câu *"tiếp tục sử dụng đồng nghĩa với đồng ý"*.

## 4. Trách nhiệm bản quyền nội dung & file beat
- Bạn giữ toàn bộ quyền sở hữu trí tuệ đối với lời rap và ý tưởng do chính bạn sáng tác.
- Bạn tự chịu trách nhiệm bảo đảm mình có quyền sử dụng hợp pháp đối với mọi tệp âm thanh (beat), mẫu âm thanh hoặc văn bản mà bạn tải lên thiết bị để làm việc trong ứng dụng.

## 5. Giấy phép mã nguồn & Từ điển mở
- Mã nguồn ứng dụng phát hành theo giấy phép **MIT** (xem `LICENSE`).
- Từ điển tiếng Việt tích hợp sử dụng nguồn dữ liệu mở **Wiktionary / Wikipedia tiếng Việt (CC BY-SA 4.0)** kết hợp danh sách cụm từ storytelling tự biên soạn (**CC0**). Chi tiết ghi công xem tại `DATA_LICENSE.md`.
- Phần mềm được cung cấp *"nguyên trạng"* (as-is). Trình duyệt có thể xóa dữ liệu cục bộ khi hết dung lượng hoặc xóa bộ nhớ đệm — hãy xuất sao lưu JSON định kỳ.
