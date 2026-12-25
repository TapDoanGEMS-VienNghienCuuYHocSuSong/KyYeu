// ============================================================================
// CẤU HÌNH TRUNG TÂM HỆ THỐNG KỶ YẾU 3D ĐA NIÊN GEMS & CAO ĐẲNG Y DƯỢC CỘNG ĐỒNG
// Phiên bản đồng bộ: Frontend v5.19 <-> Backend v5.9+ (Build 2026-12-25)
// Tự động cập nhật dữ liệu trực tuyến từ Google Sheet KHÔNG cần cài đặt lại
// ============================================================================
window.KY_YEU_CONFIG = {
  systemId: "GEMS_KYYEU_3D",
  frontendVersion: "v5.19",
  requiredBackendVersion: "v5.9",
  buildDate: "2026-12-25",
  // ID Google Sheet gốc (tự động đồng bộ học viên mới nộp & cập nhật ngay khi mở sách)
  sheetId: "11_UcFLt-69sJHwwgeoJEkcB0ukPeRVc-FOdqpjkz5po",
  // Tùy chọn: Dán link Web App Google Apps Script để bật thêm tính năng Học viên tự sửa & Upload ảnh Drive
  apiUrl: "https://script.google.com/macros/s/AKfycbyzbEsr8Zs4otBMdJ3qayhiJK_HvLqjBPgcZiW1NQ7_p1fORSt0iP0-MyHThORIaji-eA/exec",
  defaultCohort: "K01",
  studentPortalFile: "hoc-vien.html",
  studentPortalPath: "hoc-vien/",
  studentCohortBasePath: "HocVien",
  adminPortalFile: "quan-tri.html",
  adminPortalPath: "quan-tri/",
  dataJsonPath: "data/ky_yeu_master.json",
  authIndexPath: "data/auth_index.json"
};
