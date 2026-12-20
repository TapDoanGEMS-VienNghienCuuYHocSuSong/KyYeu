# Hệ Thống Kỷ Yếu 3D Đa Niên — Tập Đoàn GEMS & Trường Cao Đẳng Y - Dược Cộng Đồng (v5.13)

## Điểm mới quan trọng ở bản v5.13 (Sửa triệt để lỗi đồng bộ link gốc)
1. **Link gốc chạy trực tiếp bản mới nhất:** Tệp `index.html` nay là bản đầy đủ đồng bộ 100% với `hoc-vien.html`. Học viên chỉ cần truy cập duy nhất link gốc `https://tapdoangems-viennghiencuuyhocsusong.github.io/KyYeu/` là thấy đầy đủ thông tin mới nhất, không cần đổi sang link `?v=...`.
2. **Tự động phát hiện & cập nhật phiên bản (`VERSION.json`):** Mỗi khi nâng cấp phiên bản mới lên GitHub Pages, trình duyệt của học viên tự kiểm tra `VERSION.json` (`cache: no-store`), tự xóa bộ nhớ đệm dữ liệu cũ (nhưng giữ nguyên link Apps Script & mật khẩu quản trị) và tự làm mới sang bản mới nhất.
3. **Đồng bộ dữ liệu tự động từ Google Sheet:** Khi GitHub Actions đồng bộ `data/ky_yeu_master.json`, hệ thống tự cập nhật `dataUpdatedAt` trong `VERSION.json` để mọi thiết bị nhận dữ liệu mới ngay lập tức.

## Hướng dẫn cập nhật lên GitHub Pages (1 lần dùng bền vững cho các bản sau)
1. Giải nén tệp `GEMS_KyYeu_GitHub_v5_13.zip`.
2. Mở tệp `config.js`, dán link Web App Google Apps Script (`/exec`) vào dòng `apiUrl: "..."`.
3. Tải **toàn bộ** tệp và thư mục trong gói (đặc biệt lưu ý ghi đè cả `index.html`, `hoc-vien.html`, `quan-tri.html`, `VERSION.json`, `config.js`, `data/`, và các thư mục con) lên nhánh chính (`main`) của kho lưu trữ `KyYeu`.
4. Chờ GitHub Pages triển khai xong (~1–2 phút), mở trực tiếp link gốc `https://tapdoangems-viennghiencuuyhocsusong.github.io/KyYeu/` — hệ thống sẽ tự đồng bộ hoàn toàn.
