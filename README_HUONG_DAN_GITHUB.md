# Kỷ Yếu Ebook 3D Đa Niên — GEMS & Trường Cao Đẳng Y Dược Cộng Đồng (v5.7)

## Điểm nâng cấp quan trọng ở v5.7
1. **Tách biệt hoàn toàn 2 cổng đăng nhập với 2 đường dẫn riêng biệt**:
   - **Cổng Đăng Nhập Học Viên**: `https://<ten-github>.github.io/<ten-kho>/hoc-vien.html` (hoặc `/hoc-vien/` và trang gốc `/`). Đã gỡ bỏ hoàn toàn nút *"Chuyển sang Đăng nhập Quản trị viên"*, nút *"Quản Trị Viên"* trên thanh công cụ và toàn bộ biểu mẫu đăng nhập quản trị.
   - **Cổng Đăng Nhập Quản Trị Viên**: `https://<ten-github>.github.io/<ten-kho>/quan-tri.html` (hoặc `/quan-tri/`). Mở trực tiếp trang đăng nhập riêng cho Ban Biên Tập, không lẫn với trang đăng nhập học viên và dùng phiên đăng nhập độc lập.
2. **Đường dẫn nhanh theo từng khóa dành cho học viên**:
   - Khóa K01: `.../HocVien/K01/`
   - Khóa K02: `.../HocVien/K02/`
   - Khóa K03: `.../HocVien/K03/`
   - Tự cập nhật hồ sơ: `.../tu-cap-nhat.html`
3. **Giữ nguyên toàn bộ sức mạnh v5.6**: Cập nhật tức thì từ Google Apps Script (`doGet`/`doPost`), tự động ghi lịch sử thay đổi (`02_LICH_SU_CAP_NHAT`), tự động thay thế và dọn ảnh cũ trên Drive, xác thực bằng MSV hoặc SĐT Zalo.

## Hướng dẫn cập nhật lên GitHub Pages
1. Mở file `config.js` và dán link Web App `/exec` của Apps Script `Code_KyYeu_MultiCohort_Master_v5_6.gs` vào dòng `apiUrl`.
2. Tải toàn bộ thư mục giải nén từ `GEMS_KyYeu_GitHub_v5_7.zip` ghi đè lên nhánh `main` của kho `KyYeu`.
