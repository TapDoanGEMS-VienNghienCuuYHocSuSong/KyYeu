/**
 * HỆ THỐNG KỶ YẾU EBOOK 3D ĐA KHÓA (ZERO-CODE)
 * Công ty Cổ phần Tập đoàn GEMS & Trường Cao Đẳng Y Dược Cộng Đồng
 *
 * - doGet():
 *   + Mặc định hoặc ?action=publicSnapshot: Trả về JSON toàn bộ các khóa (tuyệt đối ẩn SĐT, Địa chỉ, CCCD).
 *   + ?action=verify_student&khoa=K02&msv=...&name=...&phone=...: Xác thực học viên (không lộ SĐT).
 * - doPost():
 *   + action='submit_ky_yeu': Nhận dữ liệu đăng ký từ Form web, lưu ảnh lên Drive và ghi đủ 24 cột vào tab của khóa.
 *   + action='create_cohort': Tự thêm dòng khóa mới (K04, K05...) vào tab 00_QUAN_LY_CAC_KHOA và tạo sẵn tab dữ liệu.
 */

const SPREADSHEET_ID = '11_UcFLt-69sJHwwgeoJEkcB0ukPeRVc-FOdqpjkz5po';
const MASTER_TAB_NAME = '00_QUAN_LY_CAC_KHOA';
const ROOT_DRIVE_FOLDER_ID = '1gt-C79TqSYQR5LOTd_SBf8Ql2RUfqo12';

const DATA_HEADERS = [
  'STT', 'Thời gian nộp', 'Mã lớp', 'Họ và tên đầy đủ', 'Năm sinh',
  'Tỉnh/Thành phố', 'Nghề nghiệp', 'Cơ duyên đến với YHCT', 'Cảm xúc & Trải nghiệm',
  'Điều quý giá nhất', 'Tri ân Tập đoàn GEMS', 'Tri ân Trường & Thầy cô',
  'Tri ân Đồng môn', 'Tâm nguyện sau tốt nghiệp', 'Câu nói tâm đắc',
  'Link Ảnh chân dung (đã đổi tên)', 'Link Ảnh hoạt động (đã đổi tên)',
  'Link Video (đã đổi tên)', 'Xác nhận bản quyền', 'Trạng thái xử lý file',
  'ID Phản hồi', 'Số điện thoại', 'Địa chỉ', 'Mã số sinh viên'
];

function getSpreadsheet_() {
  return SpreadsheetApp.getActiveSpreadsheet() || SpreadsheetApp.openById(SPREADSHEET_ID);
}

function normName_(s) {
  return String(s || '').trim().toLowerCase()
    .replace(/đ/g, 'd')
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ').trim();
}
function normMsv_(s) {
  return String(s || '').replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
}
function normPhone_(s) {
  let d = String(s || '').replace(/\D/g, '');
  if (d.startsWith('84') && d.length >= 10) d = '0' + d.slice(2);
  if (d.length === 9 && !d.startsWith('0')) d = '0' + d;
  return d;
}

function extractDriveId_(text) {
  if (!text) return '';
  const m = String(text).match(/[-\w]{25,}/);
  return m ? m[0] : '';
}

function extractAllDriveIds_(text) {
  if (!text) return [];
  const matches = String(text).match(/https?:\/\/drive\.google\.com\/[^\s,]+/g) || [];
  const ids = [];
  matches.forEach(u => {
    const id = extractDriveId_(u);
    if (id && ids.indexOf(id) === -1) ids.push(id);
  });
  return ids;
}

function ensureCohortSheet_(ss, sheetName) {
  let sh = ss.getSheetByName(sheetName);
  if (!sh) {
    sh = ss.insertSheet(sheetName);
    sh.getRange(1, 1, 1, DATA_HEADERS.length).setValues([DATA_HEADERS]);
    sh.setFrozenRows(1);
    sh.getRange('V:V').setNumberFormat('@');
  }
  return sh;
}

function getOrCreateSubFolder_(parentFolder, name) {
  const it = parentFolder.getFoldersByName(name);
  if (it.hasNext()) return it.next();
  return parentFolder.createFolder(name);
}

function saveDataUrlToDrive_(folder, dataUrl, fileName) {
  if (!dataUrl || !dataUrl.startsWith('data:image/')) return '';
  const parts = dataUrl.split(',');
  const mimeMatch = parts[0].match(/data:(image\/[a-zA-Z0-9.+-]+);base64/);
  const mime = mimeMatch ? mimeMatch[1] : 'image/jpeg';
  const ext = mime.indexOf('png') !== -1 ? '.png' : '.jpg';
  const bytes = Utilities.base64Decode(parts[1]);
  const blob = Utilities.newBlob(bytes, mime, fileName + ext);
  const file = folder.createFile(blob);
  file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  return file.getName() + '\n' + file.getUrl();
}

function verifyStudentOnSheet_(ss, maKhoa, msv, nameN, phoneN) {
  const masterSheet = ss.getSheetByName(MASTER_TAB_NAME);
  let targetSheetName = 'KyYeu_' + maKhoa;
  if (masterSheet && masterSheet.getLastRow() >= 2) {
    const rows = masterSheet.getRange(2, 1, masterSheet.getLastRow() - 1, 8).getDisplayValues();
    for (let i = 0; i < rows.length; i++) {
      if (String(rows[i][0] || '').trim().toUpperCase() === maKhoa) {
        targetSheetName = String(rows[i][7] || targetSheetName).trim();
        break;
      }
    }
  }
  const sh = ss.getSheetByName(targetSheetName);
  if (!sh || sh.getLastRow() < 2) return false;
  const cols = Math.max(24, sh.getLastColumn());
  const rows = sh.getRange(2, 1, sh.getLastRow() - 1, cols).getDisplayValues();
  for (let i = 0; i < rows.length; i++) {
    const rName = normName_(rows[i][3]);
    const rPhone = normPhone_(rows[i][21]);
    const rMsv = normMsv_(rows[i][23]);
    if (rName === nameN && rPhone === phoneN && (!rMsv || rMsv === msv)) {
      return true;
    }
  }
  return false;
}

function doGet(e) {
  const ss = getSpreadsheet_();
  const params = (e && e.parameter) || {};

  if (params.action === 'verify_student') {
    const maKhoa = String(params.khoa || 'K01').trim().toUpperCase();
    const ok = verifyStudentOnSheet_(ss, maKhoa, normMsv_(params.msv), normName_(params.name), normPhone_(params.phone));
    return ContentService
      .createTextOutput(JSON.stringify({ status: 'ok', verified: ok }))
      .setMimeType(ContentService.MimeType.JSON);
  }

  const masterSheet = ss.getSheetByName(MASTER_TAB_NAME);
  const cohorts = {};

  if (masterSheet && masterSheet.getLastRow() >= 2) {
    const rows = masterSheet.getRange(2, 1, masterSheet.getLastRow() - 1, 10).getDisplayValues();
    rows.forEach(r => {
      const maKhoa = String(r[0] || '').trim().toUpperCase();
      if (!maKhoa) return;
      const sheetName = String(r[7] || ('KyYeu_' + maKhoa)).trim();
      const dataSheet = ensureCohortSheet_(ss, sheetName);
      const students = [];

      if (dataSheet.getLastRow() >= 2) {
        // Chỉ đọc 21 cột công khai (A:U), tuyệt đối không đọc SĐT (V), Địa chỉ (W), CCCD
        const sRows = dataSheet.getRange(2, 1, dataSheet.getLastRow() - 1, 21).getDisplayValues();
        sRows.forEach((sr, idx) => {
          const hoTen = String(sr[3] || '').trim();
          if (!hoTen) return;
          students.push({
            stt: Number(sr[0]) || (idx + 1),
            lop: String(sr[2] || '').trim(),
            hoTen: hoTen,
            namSinh: String(sr[4] || '').trim(),
            tinhThanh: String(sr[5] || '').trim(),
            ngheNghiep: String(sr[6] || '').trim(),
            coDuyen: String(sr[7] || '').trim(),
            camXuc: String(sr[8] || '').trim(),
            dieuQuyGia: String(sr[9] || '').trim(),
            triAnGems: String(sr[10] || '').trim(),
            triAnTruong: String(sr[11] || '').trim(),
            triAnDongMon: String(sr[12] || '').trim(),
            tamNguyen: String(sr[13] || '').trim(),
            cauNoiTamDac: String(sr[14] || '').trim(),
            anhChanDung: extractDriveId_(sr[15]),
            anhHoatDong: extractAllDriveIds_(sr[16]),
            videoId: extractDriveId_(sr[17]) || String(sr[17] || '').trim()
          });
        });
      }

      cohorts[maKhoa] = {
        maKhoa: maKhoa,
        courseName: String(r[1] || ('KHÓA Y SỸ Y HỌC CỔ TRUYỀN ' + maKhoa)).trim(),
        schoolYear: String(r[2] || '').trim(),
        motto1: String(r[3] || 'Hành trình gieo duyên').trim(),
        motto2: String(r[4] || 'Sứ mệnh phụng sự').trim(),
        eyebrow: 'ẤN PHẨM LƯU NIỆM ĐA NIÊN · PHIÊN BẢN EBOOK 3D',
        bookTitle: 'KỶ YẾU',
        orgLeftSub: 'CÔNG TY CỔ PHẦN',
        orgLeftMain: 'TẬP ĐOÀN GEMS',
        orgRightSub: 'TRƯỜNG CAO ĐẲNG',
        orgRightMain: 'Y DƯỢC CỘNG ĐỒNG',
        footerQuote: 'Gieo duyên bằng tri thức – Nuôi dưỡng bằng y đức – Phụng sự bằng trái tim',
        danhSachLop: String(r[5] || '').split(',').map(x => x.trim()).filter(Boolean),
        coverPhoto: extractDriveId_(r[6]) || String(r[6] || '').trim(),
        sheetDuLieu: sheetName,
        trangThaiForm: String(r[8] || 'Đang mở').trim(),
        students: students
      };
    });
  }

  const nowIso = new Date().toISOString();
  return ContentService
    .createTextOutput(JSON.stringify({ status: 'ok', generatedAt: nowIso, updatedAt: nowIso, cohorts: cohorts }))
    .setMimeType(ContentService.MimeType.JSON);
}

function doPost(e) {
  try {
    const data = JSON.parse(e.postData.contents || '{}');
    const ss = getSpreadsheet_();

    if (data.action === 'create_cohort') {
      const maKhoa = String(data.maKhoa || '').trim().toUpperCase();
      if (!maKhoa) throw new Error('Thiếu mã khóa');
      const sheetName = String(data.sheetDuLieu || ('KyYeu_' + maKhoa)).trim();
      const masterSheet = ss.getSheetByName(MASTER_TAB_NAME);
      if (masterSheet) {
        masterSheet.appendRow([
          maKhoa,
          String(data.courseName || ('KHÓA Y SỸ Y HỌC CỔ TRUYỀN ' + maKhoa)),
          String(data.schoolYear || ''),
          'Hành trình gieo duyên',
          'Sứ mệnh phụng sự',
          String(data.danhSachLop || (maKhoa + '.01, ' + maKhoa + '.02')),
          '',
          sheetName,
          'Đang mở',
          'Tạo từ giao diện Quản trị Web'
        ]);
      }
      ensureCohortSheet_(ss, sheetName);
      return ContentService
        .createTextOutput(JSON.stringify({ status: 'ok', ok: true, maKhoa: maKhoa }))
        .setMimeType(ContentService.MimeType.JSON);
    }

    const maKhoa = String(data.maKhoa || 'K02').trim().toUpperCase();
    const sheetName = String(data.sheetDuLieu || ('KyYeu_' + maKhoa)).trim();
    const sh = ensureCohortSheet_(ss, sheetName);

    const rootFolder = DriveApp.getFolderById(ROOT_DRIVE_FOLDER_ID);
    const cohortFolder = getOrCreateSubFolder_(rootFolder, 'KyYeu_' + maKhoa + '_Photos');
    const safeName = (String(data.lop || maKhoa) + ' - ' + String(data.hoTen || 'HocVien')).replace(/[\\/:*?"<>|]/g, '');

    const portraitLink = saveDataUrlToDrive_(cohortFolder, data.portraitDataUrl, safeName + ' - AnhChanDung_1');
    const actLinks = [];
    if (Array.isArray(data.activityDataUrls)) {
      data.activityDataUrls.slice(0, 4).forEach((u, i) => {
        const l = saveDataUrlToDrive_(cohortFolder, u, safeName + ' - AnhHoatDong_' + (i + 1));
        if (l) actLinks.push(l);
      });
    }

    const nextStt = Math.max(1, sh.getLastRow());
    const nowStr = Utilities.formatDate(new Date(), 'Asia/Ho_Chi_Minh', 'dd/MM/yyyy HH:mm:ss');
    const row = [
      nextStt, nowStr, String(data.lop || ''), String(data.hoTen || ''),
      String(data.namSinh || ''), String(data.tinhThanh || ''), String(data.ngheNghiep || ''),
      String(data.coDuyen || ''), String(data.camXuc || ''), String(data.dieuQuyGia || ''),
      String(data.triAnGems || ''), String(data.triAnTruong || ''), String(data.triAnDongMon || ''),
      String(data.tamNguyen || ''), String(data.cauNoiTamDac || ''),
      portraitLink, actLinks.join('\n\n'), String(data.videoLink || ''),
      String(data.dongY || ''), 'Đã nhận từ Web Form ' + maKhoa,
      'WEB_' + maKhoa + '_' + new Date().getTime(),
      "'" + String(data.sdt || '').replace(/^'+/, ''),
      String(data.diaChi || ''),
      String(data.msv || '').trim().toUpperCase()
    ];

    sh.appendRow(row);
    return ContentService
      .createTextOutput(JSON.stringify({ status: 'ok', ok: true, maKhoa: maKhoa, stt: nextStt }))
      .setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService
      .createTextOutput(JSON.stringify({ status: 'error', ok: false, error: err.message }))
      .setMimeType(ContentService.MimeType.JSON);
  }
}
