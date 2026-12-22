// Nội dung pháp lý (tiếng Việt) — tham chiếu chuẩn `mhfed/vn-law-check`:
// Luật Bảo vệ dữ liệu cá nhân số 91/2025/QH15, minh bạch xử lý, quyền xóa dữ liệu, không "tiếp tục sử dụng là đồng ý".
// Đây là tài liệu thông tin chung của dự án mã nguồn mở, không phải tư vấn pháp lý.

export interface LegalSection {
  id: string;
  title: string;
  paragraphs: string[];
  bullets?: string[];
}

export const LEGAL_VERSION = '2026-01';

export const PRIVACY_SECTIONS: LegalSection[] = [
  {
    id: 'local',
    title: '1. Dữ liệu ở đâu?',
    paragraphs: [
      'Rhythm Studio chạy hoàn toàn trên trình duyệt của bạn. Lời rap, ghi chú, adlib, file beat, từ điển cá nhân và cài đặt chỉ được lưu trong IndexedDB và localStorage trên thiết bị này.',
      'Ứng dụng không có máy chủ, không tài khoản, không đăng nhập, không quảng cáo, không công cụ phân tích hay theo dõi.',
    ],
  },
  {
    id: 'no-send',
    title: '2. Chúng tôi không thu thập, không gửi đi',
    paragraphs: [
      'Không có dữ liệu nào của bạn được gửi ra ngoài thiết bị. Ứng dụng không gọi API AI hay dịch vụ đám mây, và không tải phông chữ từ bên thứ ba. Chính sách bảo mật nội dung (CSP) của trang chặn các kết nối ra ngoài.',
      'Mọi gợi ý (vần, flow, adlib) do thuật toán chạy tại máy bạn tạo ra từ quy tắc và từ điển mở. Đây là gợi ý tham khảo, không phải sáng tác thay bạn.',
    ],
  },
  {
    id: 'rights',
    title: '3. Quyền của bạn (theo Luật Bảo vệ dữ liệu cá nhân số 91/2025/QH15)',
    paragraphs: ['Vì dữ liệu nằm trên máy bạn, bạn tự kiểm soát toàn bộ và có thể thực hiện ngay trong ứng dụng:'],
    bullets: [
      'Truy cập, chỉnh sửa: mở và sửa mọi dự án trong ứng dụng.',
      'Sao lưu, mang đi: Cài đặt → Dữ liệu → Xuất sao lưu JSON / xuất lời TXT.',
      'Xóa: Cài đặt → Dữ liệu → "Xóa toàn bộ dữ liệu trên máy này". Thao tác xóa vĩnh viễn, không thể hoàn tác, và có bước xác nhận riêng.',
      'Rút lại sự đồng ý: ứng dụng không dựa trên đồng ý ngầm; bạn có thể xóa dữ liệu hoặc ngừng dùng bất cứ lúc nào.',
    ],
  },
  {
    id: 'consent',
    title: '4. Không có đồng ý ngầm',
    paragraphs: [
      'Chúng tôi không dùng cách diễn đạt "tiếp tục sử dụng đồng nghĩa với đồng ý". Ứng dụng không xử lý dữ liệu cá nhân của bạn ở bất kỳ nơi nào ngoài máy bạn, nên không cần bạn đồng ý cho việc thu thập nào.',
    ],
  },
  {
    id: 'browser',
    title: '5. Lưu ý về trình duyệt',
    paragraphs: [
      'Trình duyệt có thể xóa dữ liệu khi bạn xóa dữ liệu duyệt web hoặc khi thiếu dung lượng. Hãy xuất sao lưu định kỳ. Chế độ ẩn danh sẽ không giữ dữ liệu sau khi đóng cửa sổ.',
    ],
  },
];

export const TERMS_SECTIONS: LegalSection[] = [
  {
    id: 'use',
    title: '1. Phạm vi sử dụng',
    paragraphs: [
      'Rhythm Studio là công cụ hỗ trợ viết lời, tìm vần, thử flow và sắp adlib. Phần mềm phát hành theo giấy phép MIT, cung cấp "nguyên trạng", không bảo đảm kết quả sáng tác hay độ chính xác tuyệt đối của phân tích ngữ âm.',
    ],
  },
  {
    id: 'copyright',
    title: '2. Bản quyền nội dung của bạn',
    paragraphs: [
      'Bạn giữ toàn bộ quyền đối với lời, ý tưởng và sáng tác của mình. Bạn chịu trách nhiệm bảo đảm có quyền hợp pháp với mọi file beat, mẫu âm thanh hoặc văn bản mà bạn tải lên hoặc nhập vào ứng dụng.',
      'Không tải lên beat hay lời của người khác khi chưa được phép. File beat chỉ được lưu cục bộ trên máy bạn và không bao giờ được chia sẻ bởi ứng dụng.',
    ],
  },
  {
    id: 'dictionary',
    title: '3. Từ điển mở & ghi công',
    paragraphs: [
      'Từ điển tích hợp được biên soạn từ nguồn mở (Wiktionary/Wikipedia tiếng Việt theo CC BY-SA 4.0) cùng danh sách cụm từ tự biên soạn (CC0). Chi tiết ghi công nằm trong file DATA_LICENSE.md và mục Cài đặt → Từ điển.',
      'Từ điển có giới hạn: có thể thiếu tiếng lóng mới và từ mượn. Bạn có thể tự thêm từ vào từ điển cá nhân.',
    ],
  },
  {
    id: 'liability',
    title: '4. Giới hạn trách nhiệm',
    paragraphs: [
      'Gợi ý vần, flow và adlib chỉ mang tính tham khảo. Người dùng tự quyết định nội dung cuối cùng và chịu trách nhiệm về việc phát hành. Chúng tôi không chịu trách nhiệm về mất dữ liệu do trình duyệt hoặc thiết bị; hãy sao lưu thường xuyên.',
    ],
  },
];

export const DISCLAIMER_SHORT =
  'Dữ liệu của bạn chỉ nằm trên máy này. Hãy xuất sao lưu định kỳ — trình duyệt có thể xóa dữ liệu cục bộ.';

export const DICTIONARY_ATTRIBUTION =
  'Từ điển mở: Wiktionary / Wikipedia tiếng Việt (CC BY-SA 4.0) và cụm từ tự biên soạn (CC0). Xem DATA_LICENSE.md.';
