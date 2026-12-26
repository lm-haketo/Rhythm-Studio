// Nội dung pháp lý (tiếng Việt) — tham chiếu chuẩn `mhfed/vn-law-check`:
// Luật Bảo vệ dữ liệu cá nhân số 91/2025/QH15, minh bạch chế độ Khách cục bộ và đồng bộ tài khoản tùy chọn,
// quyền xóa dữ liệu, không "tiếp tục sử dụng là đồng ý".

export interface LegalSection {
  id: string;
  title: string;
  paragraphs: string[];
  bullets?: string[];
}

export const LEGAL_VERSION = '2026-02';

export const PRIVACY_SECTIONS: LegalSection[] = [
  {
    id: 'local',
    title: '1. Hai chế độ hoạt động: Khách cục bộ & Tài khoản đồng bộ tùy chọn',
    paragraphs: [
      'Chế độ Khách (mặc định, không cần đăng nhập): Rhythm Studio chạy hoàn toàn trên trình duyệt của bạn. Lời bài hát, hợp âm, ghi chú, adlib, file beat, từ điển cá nhân và cài đặt chỉ được lưu trong IndexedDB và localStorage trên thiết bị này, không gửi dữ liệu ra ngoài.',
      'Chế độ Tài khoản (tùy chọn): khi bạn chủ động đăng nhập qua Firebase Auth, ứng dụng đồng bộ hóa chỉ dữ liệu văn bản và siêu dữ liệu (dự án, kho vần, từ điển cá nhân, mẫu adlib) với Cloud Firestore của riêng tài khoản bạn. File âm thanh (beat/stem) KHÔNG bao giờ được tải lên đám mây.',
    ],
  },
  {
    id: 'no-send',
    title: '2. Minh bạch xử lý & Bảo vệ file beat',
    paragraphs: [
      'File beat và stem âm thanh (MP3/WAV/OGG/M4A/WebM) TUYỆT ĐỐI chỉ lưu cục bộ trong IndexedDB trên thiết bị của bạn và không bao giờ được tải lên Firebase hay bất kỳ máy chủ nào.',
      'Ứng dụng không gọi API AI đám mây, không quảng cáo, không theo dõi hành vi và không tải phông chữ từ bên thứ ba. Mọi gợi ý vần, flow và adlib chạy 100% bằng thuật toán cục bộ từ từ điển mở.',
    ],
  },
  {
    id: 'rights',
    title: '3. Quyền của bạn (theo Luật Bảo vệ dữ liệu cá nhân số 91/2025/QH15)',
    paragraphs: ['Bạn toàn quyền kiểm soát dữ liệu của mình ngay trong ứng dụng:'],
    bullets: [
      'Truy cập, chỉnh sửa: mở và sửa mọi dự án, kho vần, từ điển cá nhân trực tiếp trong ứng dụng.',
      'Sao lưu, mang đi: Cài đặt → Dữ liệu & Sao lưu → Xuất sao lưu JSON / Xuất lời TXT.',
      'Xóa dữ liệu cục bộ: Cài đặt → Dữ liệu & Sao lưu → "Xóa toàn bộ dữ liệu trên máy này" (xóa vĩnh viễn IndexedDB và localStorage, có bước xác nhận riêng).',
      'Đăng xuất / Ngừng đồng bộ: bạn có thể đăng xuất bất cứ lúc nào để quay về chế độ Khách cục bộ hoàn toàn.',
    ],
  },
  {
    id: 'consent',
    title: '4. Không có đồng ý ngầm',
    paragraphs: [
      'Chúng tôi không dùng cách diễn đạt "tiếp tục sử dụng đồng nghĩa với đồng ý". Khi sử dụng chế độ Khách, không có dữ liệu cá nhân nào được gửi ra ngoài. Khi đăng ký tài khoản, bạn chủ động đánh dấu xác nhận đồng ý trước khi tạo tài khoản.',
    ],
  },
  {
    id: 'browser',
    title: '5. Lưu ý về trình duyệt',
    paragraphs: [
      'Trình duyệt có thể xóa dữ liệu cục bộ khi bạn xóa dữ liệu duyệt web hoặc khi thiếu dung lượng. Hãy xuất sao lưu JSON định kỳ để lưu trữ an toàn trên thiết bị của bạn.',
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
      'Từ điển tích hợp được biên soạn từ nguồn mở (Wiktionary/Wikipedia tiếng Việt theo CC BY-SA 4.0) cùng danh sách cụm từ tự biên soạn (CC0). Chi tiết ghi công nằm trong file DATA_LICENSE.md và mục Cài đặt → Từ điển mở.',
      'Từ điển có giới hạn: có thể thiếu tiếng lóng mới và từ mượn. Bạn có thể tự thêm từ vào từ điển cá nhân.',
    ],
  },
  {
    id: 'liability',
    title: '4. Giới hạn trách nhiệm',
    paragraphs: [
      'Gợi ý vần, flow và adlib chỉ mang tính tham khảo. Người dùng tự quyết định nội dung cuối cùng và chịu trách nhiệm về việc phát hành. Hãy sao lưu dữ liệu thường xuyên.',
    ],
  },
];

export const DISCLAIMER_SHORT =
  'Mặc định lưu cục bộ trên thiết bị · Đồng bộ đám mây tùy chọn (chỉ văn bản/metadata, file âm thanh không bao giờ được tải lên).';

export const DICTIONARY_ATTRIBUTION =
  'Từ điển mở: Wiktionary / Wikipedia tiếng Việt (CC BY-SA 4.0) và cụm từ tự biên soạn (CC0). Xem DATA_LICENSE.md.';
