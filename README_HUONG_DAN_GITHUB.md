# Ebook Kỷ Yếu 3D Đa Khóa – Tập Đoàn GEMS & Trường Cao Đẳng Y Dược Cộng Đồng (Phiên bản Tự Cập Nhật)

## 1. Tính năng nổi bật trong bản nâng cấp này
- **Học viên tự cập nhật không cần tài khoản Admin (`?khoa=K01&mode=edit` hoặc `tu-cap-nhat.html`)**:
  - Học viên nhập chính xác **Khóa học + Họ và tên đầy đủ + Mã lớp + Số điện thoại (Zalo) đã đăng ký** để xác thực chính chủ trực tiếp với Google Sheet (SĐT và địa chỉ luôn được bảo mật trên máy chủ, không lộ ra JSON công khai).
  - Sau khi xác thực thành công, học viên được trực tiếp chỉnh sửa toàn bộ thông tin chữ trên trang kỷ yếu của mình, thay ảnh chân dung, và quản lý **4 ô ảnh hoạt động cân đối (khung 2×2)**: thêm ảnh còn thiếu, thay ảnh cũ hoặc xóa ảnh.
  - Khi bấm **Lưu Cập Nhật**, Google Apps Script tự động tải ảnh mới lên Drive, **xóa (chuyển vào Thùng rác) toàn bộ ảnh cũ bị thay thế hoặc xóa bỏ**, cập nhật lại đúng dòng của học viên trong Google Sheet và hiển thị ngay trên sách 3D.
- **Khóa ảnh bìa đã chốt trong Google Drive**:
  - Ảnh bìa chốt khóa K01 (`Bia_Ky_Yeu_Chot_K01.jpg`) đã được lưu cố định trong thư mục Drive **`01_Anh_Bia_Ky_Yeu_Da_Chot`**.
  - Apps Script tự động đọc ảnh bìa từ thư mục này theo mã khóa (`K01`, `K02`, `K03`...) để mọi lần nâng cấp sau không bao giờ bị dùng nhầm ảnh bìa khác.

## 2. Hướng dẫn triển khai nhanh (3 bước)
1. **Cập nhật Google Apps Script**:
   - Mở Google Sheet `Quản lý Kỷ yếu YHCT K01 – Hành trình gieo duyên` → **Tiện ích mở rộng → Apps Script**.
   - Dán toàn bộ nội dung tệp `apps_script/Code_KyYeu_MultiCohort_Master.gs` → Lưu → **Triển khai (Deploy) → Ứng dụng web (Web App)** với quyền truy cập **Bất kỳ ai (Anyone)** để lấy đường dẫn `/exec`.
2. **Đưa lên GitHub Pages**:
   - Giải nén toàn bộ thư mục này vào repository GitHub của bạn (`index.html`, `tu-cap-nhat.html`, `hoc-vien.html`, `quan-tri.html`, `data/ky_yeu_master.json`).
   - Nhập đường dẫn Apps Script `/exec` vào mục **Quản Lý Khóa** (hoặc điền sẵn vào trường `sheetSyncUrl` trong `data/ky_yeu_master.json`).
3. **Link gửi trực tiếp cho học viên tự cập nhật**:
   - Khóa K01: `https://<ten-mien-github>/index.html?khoa=K01&mode=edit` (hoặc `https://<ten-mien-github>/tu-cap-nhat.html`)
   - Khóa K02: `https://<ten-mien-github>/index.html?khoa=K02&mode=edit`
