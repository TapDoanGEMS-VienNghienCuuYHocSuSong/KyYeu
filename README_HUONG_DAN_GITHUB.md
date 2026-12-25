# SÁCH KỶ YẾU 3D ĐA NIÊN TỰ ĐỘNG CẬP NHẬT (v5.19)
**Tập Đoàn GEMS & Trường Cao Đẳng Y Dược Cộng Đồng**

## Tính năng Tự động cập nhật (Không cần cài đặt lại)
- **Tự động đọc dữ liệu mới trực tiếp từ Google Sheet**: Khi có học viên mới nộp biểu mẫu hoặc chỉnh sửa thông tin, sách kỷ yếu 3D tự động tải và hiển thị ngay khi mở trang (không cần xuất lại file hay tải lại lên GitHub).
- **Tự làm mới nền mỗi 2 phút** và có nút **Cập nhật mới** ngay trên thanh công cụ.
- **Điều kiện duy nhất**: Google Sheet gốc (`Quản lý Kỷ yếu YHCT K01 – Hành trình gieo duyên`) được bật quyền chia sẻ **"Bất kỳ ai có đường liên kết đều có thể xem"** (chỉ xem). SĐT và Địa chỉ cá nhân được lọc bỏ hoàn toàn khỏi dữ liệu công khai.
- **Tùy chọn nâng cao**: Nếu muốn bật thêm tính năng học viên tự sửa & upload ảnh trực tiếp lên Drive, chỉ cần dán link Web App Google Apps Script vào mục `apiUrl` trong `config.js`.

## Cách triển khai 1 lần duy nhất lên GitHub Pages
1. Giải nén toàn bộ thư mục này và tải lên kho lưu trữ GitHub (giữ nguyên cấu trúc thư mục).
2. Bật **Settings -> Pages -> Deploy from a branch (main / root)**.
3. Từ lần sau, mọi học viên mới nộp hoặc cập nhật trên Google Sheet sẽ **tự động xuất hiện trong Sách Kỷ yếu 3D** mà không cần cài đặt lại.
