# Giấy phép và ghi công dữ liệu từ vựng

## Nguồn dữ liệu trong gói hiện tại (`public/data/vi-lexicon-seed.json`)

1. **Từ điển & danh sách từ tiếng Việt (`@vntk/dictionary` — MIT License)**:
   - Nguồn: `https://github.com/vntk/dictionary` (`data/Viet74K.txt` và `data/dictionary.json`).
   - Giấy phép: **MIT License** (cho phép sử dụng, sao chép, sửa đổi và phân phối lại kèm thông báo bản quyền).
   - Dữ liệu đã được chuẩn hóa Unicode `NFC`, lọc 1–4 âm tiết hợp lệ và rút gọn diễn giải cơ bản phục vụ tìm vần cục bộ trên trình duyệt.

2. **Tập mục từ rap / storytelling khởi tạo (CC0 1.0 Universal)**:
   - 24 mục từ & cụm từ đầu tiên do nhóm phát triển tự biên soạn (kèm nhãn chủ đề, cảm xúc và từ đồng nghĩa), phát hành theo **CC0 1.0 Universal**.

## Giới hạn và mở rộng nguồn

- Tập dữ liệu này không chứa lời bài hát hoặc trích đoạn từ tác phẩm âm nhạc có bản quyền.
- Tuy đã mở rộng lên hàng chục nghìn từ và cụm từ tiếng Việt thông dụng, từ điển vẫn chưa bao phủ toàn bộ tiếng lóng rap đương đại, phương ngữ địa phương hiếm hoặc từ ghép mới.
- Nội dung do người dùng thêm vào kho từ điển cá nhân chỉ lưu cục bộ trong IndexedDB của trình duyệt và thuộc trách nhiệm của người dùng.
