# Hệ Thống Ebook Kỷ Yếu 3D Đa Khóa – Chuẩn Đồng Bộ Hệ Thống Cuối Năm GEMS

## 1. Cấu trúc gói tệp GitHub Pages
- `index.html`: Trang Kỷ yếu 3D công khai (ẩn hoàn toàn thông tin kỹ thuật và nút quản trị, tự động tải sẵn toàn bộ ảnh để lật trang mượt mà).
- `config.js`: **Tệp kết nối duy nhất** chứa đường link Apps Script Web App (`window.GEMS_KY_YEU_API_URL`).
- `.github/workflows/sync-ky-yeu-data.yml`: **GitHub Actions tự động đồng bộ** mỗi 15 phút (hoặc bấm chạy tay) từ Google Sheet qua Apps Script về `data/ky_yeu_master.json`.
- `data/ky_yeu_master.json`: Dữ liệu tải sẵn (45 học viên K01 + cấu hình K02, K03; tuyệt đối không chứa SĐT, Địa chỉ, CCCD).
- `assets/gems_logo.png`: Logo tròn GEMS dùng làm Favicon trên tab trình duyệt.
- `apps_script/Code_KyYeu_MultiCohort_Master.gs`: Mã nguồn Apps Script đọc/ghi đa khóa trực tiếp từ Google Sheet trung tâm.
- `hoc-vien.html` & `quan-tri.html`: Đường dẫn truy cập riêng cho Cổng Học viên và Cổng Quản trị (mật khẩu mặc định `GEMS@2026`, đổi được sau khi đăng nhập).

## 2. Thiết lập kết nối 3 bước (Chạy tự động nhiều năm không cần sửa code)
1. **Triển khai Apps Script:**
   - Mở Google Sheet **Quản lý Kỷ yếu YHCT K01 – Hành trình gieo duyên** → **Tiện ích mở rộng → Apps Script**.
   - Dán toàn bộ nội dung tệp `apps_script/Code_KyYeu_MultiCohort_Master.gs` → bấm **Triển khai (Deploy) → Triển khai mới → Ứng dụng web** (Quyền truy cập: **Bất kỳ ai / Anyone**) → sao chép đường link kết thúc bằng `/exec`.
2. **Dán link vào `config.js`:**
   - Mở tệp `config.js` trên GitHub và thay dòng `DÁN_LINK_APPS_SCRIPT_WEB_APP_CỦA_BẠN_VÀO_ĐÂY` bằng đường link `/exec` vừa sao chép.
3. **Bật quyền ghi cho GitHub Actions (1 lần duy nhất):**
   - Vào **Settings → Actions → General → Workflow permissions** → chọn **Read and write permissions** → bấm **Save**.
   - Vào tab **Actions → Auto-Sync GEMS Ky Yeu Data from Google Sheet to GitHub Pages → Run workflow** để đồng bộ ngay lần đầu. Từ đó hệ thống tự đồng bộ định kỳ 15 phút/lần mỗi khi thêm khóa mới (K02, K03, K04...) hoặc có học viên mới đăng ký.
