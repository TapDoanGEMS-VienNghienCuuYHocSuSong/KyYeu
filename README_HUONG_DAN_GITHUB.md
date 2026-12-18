# Kỷ Yếu Ebook 3D Đa Niên — GEMS & Trường Cao Đẳng Y Dược Cộng Đồng (v5.5)

- **Mã hệ thống:** `GEMS_KYYEU_3D`
- **Phiên bản Giao diện (Frontend):** `v5.5` (Build `2026-12-19`)
- **Phiên bản Backend Apps Script tương ứng:** `v5.5` (`apps_script/Code_KyYeu_MultiCohort_Master_v5_5.gs`)

## 1. Cấu trúc chuẩn đồng bộ lên GitHub (`TapDoanGEMS-VienNghienCuuYHocSuSong/KyYeu`)
Giải nén gói `GEMS_KyYeu_GitHub_v5_5.zip` và tải **ghi đè toàn bộ** lên nhánh `main` của kho `KyYeu`:
- `index.html`, `config.js`, `VERSION.json`, `kiem-tra-dang-nhap.html`
- `hoc-vien.html`, `quan-tri.html`, `tu-cap-nhat.html`, `404.html`
- `HocVien/K01/index.html`, `HocVien/K02/index.html`, `HocVien/K03/index.html`
- `data/ky_yeu_master.json`, `data/auth_index.json`
- `assets/` (ảnh bìa, logo, favicon)
- `.github/workflows/sync-ky-yeu-data.yml`
- `apps_script/Code_KyYeu_MultiCohort_Master_v5_5.gs`

> **Lưu ý dọn file cũ để không gọi nhầm:** Trong thư mục `apps_script/` trên GitHub, có thể xóa file cũ `Code_KyYeu_MultiCohort_Master.gs` (không có số phiên bản) để chỉ giữ lại duy nhất `Code_KyYeu_MultiCohort_Master_v5_5.gs`.

## 2. Cập nhật Backend Apps Script lên v5.5
1. Mở Google Sheet **Quản lý Kỷ yếu YHCT K01 – Hành trình gieo duyên** → **Tiện ích mở rộng** → **Apps Script**.
2. Thay toàn bộ mã bằng nội dung file `Code_KyYeu_MultiCohort_Master_v5_5.gs` (hoặc file `.txt` đính kèm).
3. Lưu lại → **Triển khai (Deploy)** → **Quản lý các bản triển khai** → chọn biểu tượng cây bút (Sửa) → **Phiên bản mới** (ghi chú `Kỷ Yếu v5.5`) → **Triển khai**.
4. Kiểm tra nhanh bằng cách mở link Web App kèm `?action=version`: kết quả trả về `"systemId":"GEMS_KYYEU_3D","backendVersion":"v5.5"` là chuẩn.
5. Dán link Web App `/exec` vào trường `apiUrl` trong `config.js` (và cập nhật GitHub Secret `APPS_SCRIPT_URL` nếu dùng tự đồng bộ hằng đêm).
