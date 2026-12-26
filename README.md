# Rhythm Studio

**Phòng Sáng Tác Nhạc & Viết Lời Tiếng Việt** · *Pop · Ballad · Rap/Hip-hop · R&B · Indie · Lo-fi*

Rhythm Studio là phòng sáng tác nhạc và viết lời tiếng Việt chạy trực tiếp trên trình duyệt (IndexedDB + `localStorage` + Web Audio API) theo kiến trúc **local-first**. Ứng dụng giúp nhạc sĩ, ca sĩ, rapper và người viết lời quản lý lời bài hát, hợp âm, vần điệu, nhịp điệu, bản thu nháp và adlib trong cùng một bàn làm việc — **không phải AI tự viết nhạc thay bạn**.

- **Live Demo:** [https://rhythm-studio-lake.vercel.app](https://rhythm-studio-lake.vercel.app)
- **Mã nguồn:** [https://github.com/lm-haketo/Rhythm-Studio](https://github.com/lm-haketo/Rhythm-Studio)

## 7 phân hệ cốt lõi

1. **Phòng viết lời (Storytelling Workspace)**
   - Trình soạn thảo chia bar/section (*Intro, Verse, Pre-Hook, Hook, Bridge, Outro, Skit*) hỗ trợ chèn hợp âm inline `[Chord]` trực tiếp trên câu lời.
   - **Quick Chord Bar**, **Key Presets** (lưu nhiều biến thể giọng cho cùng bài hát) và **Stage Mode / Teleprompter** (`Ctrl+Shift+P`).
   - Khung **8 phần Story Structure** tham khảo (*Opening → Resolution*), **Contextual Assistant** (không tự ý ghi đè lời gốc), **Version History** (so sánh diff theo từ & khôi phục).
   - Nhập/xuất **JSON**, xuất lời **`.txt`** và **`.md`**.

2. **Chord Studio**
   - Tra cứu **24 giọng** (Trưởng / Thứ), **7 hợp âm bậc (diatonic)** và gợi ý thế bấm **Capo**.
   - Sơ đồ **Guitar & Piano SVG** trực quan cho từng hợp âm.
   - Bộ **synth phát lặp vòng hợp âm** đồng bộ BPM; dịch giọng (**transpose**) và chèn nhanh vào lời bài hát.

3. **Rhyme Finder & Rhyme Bank**
   - Phân tích âm tiết tiếng Việt **5 thành phần** (`âm đầu`, `âm đệm`, `âm chính`, `âm cuối`, `thanh điệu`), tách biệt điểm phát âm và chính tả.
   - Hỗ trợ **3 phương ngữ** (**Bắc · Trung · Nam**) và **9 loại vần** (đơn & đa âm tiết: *Perfect, Near, Slant, Assonance, Consonance, End, Internal, Chain, Multisyllabic*).
   - Lưu nhóm vần, chuỗi vần, ghi chú, chèn nhanh vào editor và tự mở rộng **từ điển cá nhân**.

4. **Flow Lab & Multitrack Stem Mixer**
   - Bộ đếm nhịp **Web Audio Lookahead** chính xác cao trên lưới **`PPQ = 96`** (Tap Tempo, nhiều loại nhịp, 6 mẫu flow tham khảo, cảnh báo mật độ âm tiết & hơi thở).
   - Bộ **trống synth dựng sẵn** (*Boom Bap, Trap, Drill, Lo-fi Chill, Oldschool, Metronome*) để thử nhịp ngay mà không cần tải beat.
   - **Multitrack Stem Mixer** cho phép tải nhiều track âm thanh cục bộ và chỉnh **Volume / Mute / Solo / Offset** độc lập.
   - **Local Mic Scratch Recorder** (ghi âm demo cục bộ từ micro) và so sánh nhiều take (**A/B variations**).

5. **Adlib Studio**
   - **7 nhóm adlib** (*Hype, Echo, Response, Emphasis, Background, Atmospheric, Breath & Pause*).
   - **Gói khởi tạo 1 cú nhấp (starter packs)**, gợi ý cục bộ kèm lý do cụ thể và **đồng hồ đo mật độ (density meter)** tránh lạm dụng.
   - Timeline đồng bộ cùng hệ tọa độ **`PPQ = 96`** với Flow Lab.

6. **Cộng đồng — Chia sẻ Dự án Công khai / Riêng tư**
   - Khám phá các bài hát/bản thảo được chia sẻ công khai tại **`#/community`** (collection `/publicProjects`).
   - Liên kết chia sẻ **chỉ đọc** dạng **`#/community?id=...`** và nút **Fork 1 cú nhấp** để sao chép về IndexedDB cục bộ chỉnh sửa tiếp.
   - Dự án ở chế độ **Riêng tư** luôn chỉ chủ sở hữu mới truy cập được.

7. **Hồ sơ nghệ sĩ & Trải nghiệm Studio**
   - Trang **`#/profile`** với **trình cắt ảnh đại diện tròn cục bộ** (kéo/zoom/xoay 90° trên canvas, 3 avatar SVG dựng sẵn), nghệ danh, tiểu sử và thẻ thể loại nhạc.
   - Thanh điều khiển phát dưới cùng phong cách **Spotify / Apple Music**.
   - Giao diện kép **Obsidian Dark / Warm Paper Light** và **điều hướng 5 tab tối ưu cho thiết bị di động**.

## Quyền riêng tư & Bảo mật

- **Chế độ Khách (mặc định — Local-first, 0 outbound request)**: không bắt buộc đăng nhập. Mọi dự án, từ điển cá nhân, kho vần, adlib và âm thanh chỉ lưu trên thiết bị (`IndexedDB` / `localStorage`), không phát sinh request ra ngoài.
- **Chế độ Tài khoản (tùy chọn — Chỉ đồng bộ văn bản/metadata)**: khi bạn chủ động đăng nhập qua **Firebase Auth**, **Cloud Firestore** chỉ đồng bộ dữ liệu văn bản và metadata (`projects`, `rhymeBanks`, `customLexicon`, `adlibLibrary`, cùng bản sao công khai trong `/publicProjects` khi bạn chủ động bật chia sẻ).
- **Âm thanh không bao giờ rời thiết bị**: file beat, các track stem và bản thu **Mic Scratch** luôn được giữ cục bộ trong trình duyệt, không tải lên cloud.
- **Font self-hosted & HTTP Security Headers**: phông chữ *Be Vietnam Pro* và *JetBrains Mono* được đóng gói nội bộ dạng **WOFF2** (không gọi CDN ngoài). Cấu hình `vercel.json` áp dụng **CSP**, **HSTS**, **Permissions-Policy** (`camera=(), geolocation=(), payment=(), microphone=(self)`), `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer` và `X-Content-Type-Options: nosniff`.
- **Kiểm soát dữ liệu & Quy tắc Firestore**: dữ liệu nhập/đồng bộ đều được xác thực và dựng lại theo schema cho phép tại [`src/storage/validate.ts`](src/storage/validate.ts) (chặn prototype pollution & giới hạn kích thước). Quy tắc [`firestore.rules`](firestore.rules) cô lập hoàn toàn dữ liệu theo `users/{uid}` và chỉ cho phép chủ sở hữu sửa/xóa tài liệu trong `/publicProjects`.
- **Minh bạch theo Luật 91/2025/QH15**: không áp dụng cơ chế đồng ý ngầm; người dùng có toàn quyền xem, sao lưu và xóa vĩnh viễn dữ liệu cục bộ trong *Cài đặt*.

Tài liệu liên quan:
- [DISCLAIMER.md](DISCLAIMER.md) — Tuyên bố miễn trừ trách nhiệm & quyền riêng tư (tham khảo Luật BVDLCN 91/2025/QH15).
- [DATA_LICENSE.md](DATA_LICENSE.md) — Ghi công nguồn từ điển mở (`@vntk/dictionary` MIT + 24 mục từ khởi tạo CC0 1.0) & giới hạn bao phủ.
- [LICENSE](LICENSE) — Giấy phép mã nguồn MIT.

## Công nghệ sử dụng

- **Frontend:** React 18, TypeScript (strict), Vite 6, Tailwind CSS, Zustand, `@dnd-kit`, `lucide-react`
- **Lưu trữ & Âm thanh:** IndexedDB (`idb`), `localStorage`, Web Audio API, Web Worker (`rhyme.worker.ts`)
- **Cloud tùy chọn:** Firebase Authentication & Cloud Firestore (`firebase.json`, `firestore.rules`)
- **Kiểm thử & Triển khai:** Vitest, Testing Library, Playwright, Vercel

## Chạy và kiểm thử cục bộ

Yêu cầu: **Node.js >= 20**, **npm >= 10**.

```bash
npm install
npm run dev                              # Chạy môi trường phát triển Vite
npm run typecheck                        # Kiểm tra TypeScript strict
npm test                                 # Unit & Integration tests (Vitest — 13 files / 141 tests)
npm run test:e2e                         # E2E, Responsive, XSS & CSP tests (Playwright)
npm run build                            # Build production tĩnh vào dist/
firebase deploy --only firestore:rules   # Triển khai quy tắc bảo mật Firestore (nếu cấu hình Firebase riêng)
```
