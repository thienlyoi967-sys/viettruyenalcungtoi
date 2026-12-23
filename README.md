# Conan Writer

Ứng dụng viết truyện: React + TypeScript + Vite + Tailwind + Framer Motion + Tiptap, dữ liệu và đăng nhập bằng Supabase (Auth, PostgreSQL, Storage), AI qua cổng backend (Netlify Function), triển khai trên Netlify.

Dự án **độc lập**: dùng project Supabase riêng, không dùng chung database, backend hay API với dự án khác.

> **Trạng thái:** mã nguồn được viết trọn bộ nhưng **chưa được cài đặt, build hay chạy thử** (môi trường viết mã không có mạng để cài thư viện). Hãy chạy `npm install && npm run typecheck && npm run dev` và sửa các lỗi nhỏ nếu có trước khi triển khai.

## Các module
Trang Chủ · Trình Soạn Thảo (Tiptap, tự động lưu, dàn ý theo tiêu đề, phiên bản, xuất TXT/MD/HTML/PDF-in) · Trợ Lý AI · Thư Viện · Dự Án Của Tôi · Thống Kê (số liệu thật từ phiên viết) · Cài Đặt · Trợ Giúp. Không có mạng xã hội, cộng đồng, bạn bè, chat người dùng hay gói trả phí.

## Cài đặt
1. **Supabase:** tạo project mới → SQL Editor → dán và chạy toàn bộ `supabase/schema.sql` (bảng, trigger, RLS, bucket Storage).
   Authentication → Providers: bật Email. Authentication → URL Configuration: thêm địa chỉ site Netlify và `http://localhost:5173`.
2. **Biến môi trường:** copy `.env.example` thành `.env`, điền `VITE_SUPABASE_URL` và `VITE_SUPABASE_ANON_KEY`.
3. `npm install` rồi `npm run dev` (chỉ giao diện + dữ liệu). Để thử AI ở máy: cài Netlify CLI và chạy `netlify dev` với các biến máy chủ bên dưới.

## Triển khai Netlify
- Build command `npm run build`, publish `dist`, functions `netlify/functions` (đã có trong `netlify.toml`).
- Site settings → Environment variables:
  - `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` (công khai được)
  - `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `ANTHROPIC_API_KEY`, `AI_MODEL`, `AI_DAILY_LIMIT` (**bí mật, không có tiền tố VITE_**)

## Bảo mật
- Trình duyệt chỉ có anon key. Khóa AI và service-role key chỉ nằm trong hàm `netlify/functions/ai.ts`.
- Mọi bảng bật RLS; người dùng chỉ đọc/ghi hàng có `user_id = auth.uid()`. `ai_usage` chỉ máy chủ ghi được. Storage chia thư mục theo `<uid>/`.
- Hàm AI xác thực JWT, giới hạn độ dài đầu vào và số lượt/ngày, xử lý văn bản người dùng như dữ liệu.
- AI không tự ghi đè bài: người dùng chọn “Chèn vào bài” hoặc “Thay đoạn đã chọn”, bản gốc được lưu thành phiên bản trước.

## Cấu trúc
```
supabase/schema.sql          bảng + RLS + storage
netlify/functions/ai.ts      cổng AI
src/lib                      supabase, auth, api (truy vấn), types, utils
src/components               Layout, ui (Modal/Toast/Banner), forms, charts
src/pages                    8 module + Login
public/img                   ảnh giao diện (bìa, banner, logo…)
```

## Việc còn thiếu / nên làm tiếp
- Chạy thử toàn bộ và sửa lỗi phát sinh; thêm kiểm thử.
- Xuất DOCX (cần thêm thư viện `docx`); hiện có TXT, MD, HTML và PDF qua hộp thoại in.
- Xóa tài khoản và dọn dữ liệu cần thao tác từ Supabase (cần service-role).
- Đổi `AI_MODEL`/nhà cung cấp AI trong `ai.ts` nếu muốn dùng mô hình khác..
