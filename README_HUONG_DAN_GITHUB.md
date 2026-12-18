# Kỷ Yếu 3D Đa Niên – Tập Đoàn GEMS & Trường Cao Đẳng Y Dược Cộng Đồng

Bộ mã nguồn đầy đủ, chuẩn cấu trúc để cập nhật trực tiếp lên kho GitHub `TapDoanGEMS-VienNghienCuuYHocSuSong/KyYeu`.

## 1. Cấu trúc tệp & thư mục
- `.github/workflows/sync-ky-yeu.yml`: GitHub Actions tự động đồng bộ dữ liệu mới từ Google Sheet mỗi 6 giờ (hoặc chạy thủ công).
- `apps_script/Code_KyYeu_MultiCohort_Master.gs`: Mã Google Apps Script đa niên (tự động đọc `00_QUAN_LY_CAC_KHOA`, đồng bộ MSV, SĐT, Địa chỉ và ảnh Drive).
- `assets/`: Chứa logo GEMS, logo Trường Cao Đẳng Y Dược Cộng Đồng, ảnh tập thể K01 và nền nước pha lê.
- `data/ky_yeu_master.json`: Dữ liệu tải sẵn 52 học viên K01 (đầy đủ Mã SV, SĐT, Địa chỉ chi tiết, ảnh & lời tri ân) kèm cấu hình K02, K03 và bảng mã băm xác minh 3 yếu tố.
- `config.js`: Cấu hình link API Apps Script và mật khẩu Quản trị viên (đã mã hóa SHA-256).
- `hoc-vien.html`: **Đường dẫn riêng dành cho Học viên** — yêu cầu xác minh chính xác 3 yếu tố (**Mã số sinh viên + Họ và tên + Số điện thoại**). Không chứa nút quản trị. Hỗ trợ xem sách 3D, tìm tên học viên, lọc lớp, bật/tắt âm thanh, bìa trước, mục lục và **xem ngang toàn màn hình**.
- `quan-tri.html`: **Đường dẫn riêng dành cho Quản trị viên** — bắt buộc đăng nhập mật khẩu trước khi xem, hỗ trợ quản lý khóa, xem & xuất **Danh bạ liên hệ CSV (Excel)**, đồng bộ Google Sheet và xuất `ky_yeu_master.json`.
- `index.html`: Trang gốc tự động chuyển hướng mượt sang `hoc-vien.html`.

## 2. Đường dẫn sử dụng sau khi tải lên GitHub Pages
- **Link gửi cho Học viên:** `https://tapdoangems-viennghiencuuyhocsusong.github.io/KyYeu/hoc-vien.html`
- **Link nội bộ cho Quản trị viên:** `https://tapdoangems-viennghiencuuyhocsusong.github.io/KyYeu/quan-tri.html`

## 3. Thông tin đăng nhập Quản trị viên (mặc định)
- **Tài khoản:** `admin`
- **Mật khẩu mặc định:** `GEMS@2026`
- Bạn có thể đổi mật khẩu trực tiếp trong mục **Quản Lý Khóa** sau khi đăng nhập, hoặc cập nhật `adminPassHash` trong `config.js`.

## 4. Cách cập nhật lên GitHub nhanh nhất
1. Giải nén tệp `GEMS_KyYeu_GitHub_Full_v2.zip`.
2. Vào kho GitHub `KyYeu` → chọn **Add file** → **Upload files** và kéo thả toàn bộ thư mục/tệp vừa giải nén để ghi đè bản cũ → bấm **Commit changes**.
3. (Tùy chọn tự động đồng bộ) Vào **Settings → Secrets and variables → Actions → New repository secret**, tạo secret tên `KY_YEU_API_URL` dán link Web App Google Apps Script để GitHub tự cập nhật `data/ky_yeu_master.json` định kỳ.
