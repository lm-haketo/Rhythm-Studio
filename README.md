# Rhythm Studio

**Vietnamese Rap Storytelling Assistant** · *Rhyme Finder · Flow Lab · Adlib Studio*

Rhythm Studio là phòng sáng tác rap tiếng Việt hoạt động **100% local-first** ngay trên trình duyệt (IndexedDB + `localStorage` + Web Audio API). Ứng dụng hỗ trợ người viết kiểm soát vần điệu, nhịp điệu, adlib và mạch kể chuyện trong cùng một không gian làm việc — **không phải chatbot viết rap tự động**, không backend, không gửi lyrics hay audio ra ngoài.

## Tính năng cốt lõi

1. **Rhyme Finder & Rhyme Bank**
   - Phân tích âm tiết tiếng Việt 5 thành phần (`âm đầu`, `âm đệm`, `âm chính`, `âm cuối`, `thanh điệu`), tách biệt độ tương đồng phát âm và chính tả.
   - Hỗ trợ 3 phương ngữ (**Bắc · Trung · Nam**), 9 loại vần (đơn & đa âm tiết: *Perfect, Near, Slant, Assonance, Consonance, End, Internal, Chain, Multisyllabic*).
   - Lưu nhóm vần, chuỗi vần, ghi chú, sao chép nhanh hoặc chèn vào lyrics editor; cho phép tự bổ sung từ vựng cá nhân.
2. **Flow Lab**
   - Bộ đếm nhịp Web Audio Lookahead (BPM `60–200`, nhịp `4/4`, `3/4`, `6/8`, `2/4`, Tap Tempo).
   - Tách âm tiết tiếng Việt, phân tích mật độ chữ & cảnh báo hơi thở (không ép cứng số âm tiết = số beat).
   - Flow Timeline kéo-thả theo lưới `PPQ = 96`, 6 mẫu flow tham khảo (*Straight, Double-time, Half-time, Syncopated, Triplet, Pause & Break*) và so sánh nhiều take (A/B variations).
   - Tải file beat từ máy tính (`MP3 / WAV / OGG / M4A`), đồng bộ metronome và playhead 60fps.
3. **Adlib Studio**
   - 7 nhóm adlib (*Hype, Echo, Response, Emphasis, Background, Atmospheric, Breath & Pause*).
   - Gợi ý adlib cục bộ kèm lý do cụ thể và kiểm soát mật độ tránh lạm dụng; không tự động chèn vào lyrics gốc.
   - Adlib Timeline đồng bộ cùng hệ tọa độ `PPQ = 96` với Flow Lab và thư viện adlib cá nhân.
4. **Storytelling Workspace**
   - Lyrics Editor chia bar/section (*Intro, Verse, Pre-Hook, Hook, Bridge, Outro, Skit*) kèm highlight & liên kết vần.
   - Khung 8 phần Story Structure tham khảo (*Opening → Resolution*), tùy chỉnh linh hoạt.
   - Contextual Assistant (không phá hủy lyrics gốc) & Version History (snapshot, so sánh diff theo từ, khôi phục).
   - Import/Export JSON, Export lyrics `.txt`, sao lưu/khôi phục và nút xóa toàn bộ dữ liệu cục bộ.

## Quyền riêng tư & Dữ liệu

- **Local-first & 0 outbound request**: Mọi dữ liệu dự án, từ điển cá nhân và file beat đều lưu cục bộ trên trình duyệt của bạn (`IndexedDB` / `localStorage`), font chữ đóng gói nội bộ, có `Content-Security-Policy` chặn kết nối ra ngoài.
- **Không dùng AI đám mây**: Mọi phân tích vần, mật độ và gợi ý adlib chạy bằng thuật toán ngữ âm và luật cục bộ.
- **Giới hạn độ bao phủ dữ liệu**: Gói từ điển khởi tạo (`public/data/vi-lexicon-seed.json`) là tập seed MVP tự biên soạn theo **CC0 1.0**, chưa bao phủ toàn bộ vốn từ hay tiếng lóng tiếng Việt; người dùng có thể tự bổ sung từ vào kho cá nhân.

Xem thêm:
- [DISCLAIMER.md](DISCLAIMER.md) — Tuyên bố miễn trừ trách nhiệm & lưu ý pháp lý (tham khảo khung tuân thủ `vn-law-check`, Luật BVDLCN 91/2025/QH15).
- [DATA_LICENSE.md](DATA_LICENSE.md) — Giấy phép dữ liệu từ vựng & hướng dẫn mở rộng nguồn.
- [LICENSE](LICENSE) — Giấy phép mã nguồn MIT.

## Chạy và kiểm thử cục bộ

Yêu cầu: Node.js >= 20, npm >= 10.

```bash
npm install
npm run dev        # Chạy môi trường phát triển Vite
npm run typecheck  # Kiểm tra TypeScript strict
npm test           # Chạy Unit & Integration tests (Vitest)
npm run test:e2e   # Chạy E2E, Responsive, XSS & CSP tests (Playwright)
npm run build      # Build production tĩnh vào dist/
```
