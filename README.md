# ViệcLàm.cv

Trang tuyển dụng tại [vieclam.cv](https://vieclam.cv) — tìm việc nhanh, đúng việc thật.
Dự án đang phát triển trong hệ sinh thái 1kho.

## Tính năng

- Tìm kiếm và lọc việc làm theo từ khóa, ngành nghề, tỉnh thành, hình thức làm việc và khoảng lương.
- Trang chi tiết tin tuyển dụng kèm dữ liệu cấu trúc JobPosting (Google Jobs), tin liên quan và thanh ứng tuyển trên di động.
- Ứng tuyển trực tiếp trên trang, CV (PDF/DOC/DOCX) lưu trong kho riêng tư, chỉ quản trị viên đã đăng nhập mới tải được.
- Nhà tuyển dụng đăng tin miễn phí không cần tài khoản; tin vào hàng chờ và chỉ hiển thị sau khi được duyệt.
- Lưu tin yêu thích ngay trên trình duyệt, không cần đăng ký.
- Quản trị tối thiểu: duyệt/ẩn tin, quản lý hồ sơ ứng tuyển và trạng thái liên hệ.
- SEO: sitemap động, RSS, robots; trang ngành/tỉnh chỉ được index khi có từ 3 tin thật trở lên. Form công khai có Turnstile và honeypot chống spam.

## Công nghệ

- [Astro](https://astro.build) (SSR) chạy trên Cloudflare Workers.
- Cloudflare D1 (dữ liệu), R2 (lưu CV), KV (cache/phiên).
- Giao diện: một hệ thống thiết kế duy nhất — CSS thuần với design token, font Be Vietnam Pro, không framework CSS.

## Cấu trúc

- `src/pages/` — các trang và API routes.
- `src/components/`, `src/layouts/` — component và khung trang dùng chung.
- `src/lib/` — truy vấn dữ liệu, xác thực quản trị, định dạng hiển thị.
- `src/styles/global.css` — toàn bộ design token và style hệ thống.
- `migrations/` — schema và dữ liệu phân loại (ngành nghề, tỉnh thành) cho D1.

## Chạy local

```sh
npm install
npm run dev
```

Database local dùng Wrangler/D1: áp dụng các file trong `migrations/` trước khi chạy.

## Trạng thái

MVP đang hoạt động tại https://vieclam.cv. Nội dung tuyển dụng trên production chỉ gồm tin thật do nhà tuyển dụng đăng và được duyệt thủ công.
