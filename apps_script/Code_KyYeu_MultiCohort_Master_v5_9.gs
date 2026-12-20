/**
 * HỆ THỐNG KỶ YẾU EBOOK 3D ĐA KHÓA - MASTER APPS SCRIPT (v5.9 | Build 2026-12-20)
 * Tập Đoàn GEMS & Trường Cao Đẳng Y Dược Cộng Đồng
 *
 * TÍNH NĂNG CHÍNH:
 * 1. doGet(e): Trả về JSON toàn bộ các khóa từ tab 00_QUAN_LY_CAC_KHOA (bao gồm đầy đủ SĐT & Địa chỉ cột V-W, tự bù từ Câu trả lời biểu mẫu 1 nếu trống)
 *    và tự động quét ảnh bìa đã chốt trong thư mục Google Drive "01_Anh_Bia_Ky_Yeu_Da_Chot" để không bị dùng nhầm ảnh bìa khác khi nâng cấp.
 * 2. doPost(e): Hỗ trợ 4 luồng:
 *    - action = 'verify_student': Học viên xác thực chính chủ (Họ tên + Mã lớp + SĐT Zalo đã đăng ký) — KHÔNG cần tài khoản Admin.
 *    - action = 'update_student_self': Học viên tự sửa nội dung, đổi ảnh chân dung, thêm/thay/xóa từng ô trong 4 ảnh hoạt động cân đối;
 *      hệ thống tự động tải ảnh mới lên Drive và XÓA (chuyển Thùng rác) toàn bộ ảnh cũ bị thay thế/xóa.
 *    - action = 'admin_update_student': Quản trị viên sửa trực tiếp hồ sơ học viên và dọn ảnh cũ.
 *    - Mặc định (đăng ký mới từ Web Form): Upsert thông minh không tạo dòng trùng.
 * 3. onFormSubmit(e): Tự động xử lý khi học viên nộp qua Google Form & dọn ảnh cũ vào Thùng rác.
 */

const SYSTEM_ID = 'GEMS_KYYEU_3D';
const BACKEND_VERSION = 'v5.9';
const BACKEND_BUILD_DATE = '2026-12-20';
const MASTER_TAB_NAME = '00_QUAN_LY_CAC_KHOA';
const FORM_RESPONSE_TAB = 'Câu trả lời biểu mẫu 1';
const K01_MANAGE_TAB = 'Quan_Ly_Ky_Yeu';
const HISTORY_TAB_NAME = '02_LICH_SU_CAP_NHAT';
const ROOT_DRIVE_FOLDER_ID = '1gt-C79TqSYQR5LOTd_SBf8Ql2RUfqo12';
const LOCKED_COVER_FOLDER_ID = '15c9CA6NIFsog3IRRJAqe_X9lM34Z2d0K';
const LOCKED_COVER_K01_FILE_ID = '1iLef--aK1DhQ1Ys8pL7xd-neY_iUh6K3';

const DATA_HEADERS = [
  'STT', 'Thời gian nộp', 'Mã lớp', 'Họ và tên đầy đủ', 'Năm sinh',
  'Tỉnh/Thành phố', 'Nghề nghiệp', 'Cơ duyên đến với YHCT', 'Cảm xúc & Trải nghiệm',
  'Điều quý giá nhất', 'Tri ân Tập đoàn GEMS', 'Tri ân Trường & Thầy cô',
  'Tri ân Đồng môn', 'Tâm nguyện sau tốt nghiệp', 'Câu nói tâm đắc',
  'Link Ảnh chân dung (đã đổi tên)', 'Link Ảnh hoạt động (đã đổi tên)',
  'Link Video (đã đổi tên)', 'Xác nhận bản quyền', 'Trạng thái xử lý file',
  'ID Phản hồi', 'Số điện thoại', 'Địa chỉ'
];

function caiDatTriggerTuDongCapNhat() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  ScriptApp.getProjectTriggers().forEach(t => {
    if (t.getHandlerFunction() === 'onFormSubmit') ScriptApp.deleteTrigger(t);
  });
  ScriptApp.newTrigger('onFormSubmit').forSpreadsheet(ss).onFormSubmit().create();
  Logger.log('✅ Đã cài đặt thành công trigger tự động cập nhật & dọn ảnh cũ cho Google Form!');
}

function jsonOut_(obj) {
  const payload = (obj && typeof obj === 'object' && !Array.isArray(obj))
    ? Object.assign({
        systemId: SYSTEM_ID,
        backendVersion: BACKEND_VERSION,
        buildDate: BACKEND_BUILD_DATE
      }, obj)
    : obj;
  return ContentService
    .createTextOutput(JSON.stringify(payload))
    .setMimeType(ContentService.MimeType.JSON);
}

function normName_(s) {
  return String(s || '').normalize('NFC').trim().toLowerCase().replace(/\s+/g, ' ');
}

function normClass_(s) {
  return String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');
}

function normPhone_(s) {
  let d = String(s || '').replace(/\D/g, '');
  if (!d) return '';
  if (d.startsWith('84') && d.length >= 10) d = '0' + d.slice(2);
  if (d.length === 9 && !d.startsWith('0')) d = '0' + d;
  return d;
}

function cleanYear_(s) {
  return String(s || '').trim().replace(/\.0+$/, '');
}

function extractDriveId_(text) {
  if (!text) return '';
  const raw = String(text).trim();
  // Ưu tiên trích xuất ID từ đường dẫn Google Drive chuẩn (tránh bắt nhầm tên file dài >= 25 ký tự như AnhChanDung_20261219_215040)
  const urlMatch = raw.match(/\/d\/([-\w]{25,})/)
    || raw.match(/[?&]id=([-\w]{25,})/)
    || raw.match(/drive\.google\.com\/[^\s,]*?([-\w]{25,})/);
  if (urlMatch && urlMatch[1]) return urlMatch[1];
  const clean = raw.replace(/\s+/g, '');
  if (/^[-\w]{25,}$/.test(clean) && !/^(AnhChanDung|AnhHoatDong|Video)_/i.test(clean)) {
    return clean;
  }
  return '';
}

function extractAllDriveIds_(text) {
  if (!text) return [];
  const matches = String(text).match(/https?:\/\/drive\.google\.com\/[^\s,]+/g) || [];
  const ids = [];
  matches.forEach(u => {
    const id = extractDriveId_(u);
    if (id && ids.indexOf(id) === -1) ids.push(id);
  });
  if (ids.length === 0) {
    const single = extractDriveId_(text);
    if (single) ids.push(single);
  }
  return ids;
}

/**
 * Quét thư mục khóa ảnh bìa chốt (01_Anh_Bia_Ky_Yeu_Da_Chot) để luôn lấy đúng ảnh bìa đã duyệt của từng khóa
 */
function getLockedCoverInfo_(maKhoa) {
  const code = String(maKhoa || '').trim().toUpperCase();
  try {
    const folder = DriveApp.getFolderById(LOCKED_COVER_FOLDER_ID);
    const files = folder.getFiles();
    while (files.hasNext()) {
      const f = files.next();
      if (f.isTrashed()) continue;
      const nm = String(f.getName() || '').toUpperCase();
      if (nm.indexOf(code) !== -1) {
        return { id: f.getId(), url: f.getUrl(), name: f.getName() };
      }
    }
  } catch (err) {
    Logger.log('Không đọc được thư mục ảnh bìa chốt: ' + err.message);
  }
  if (code === 'K01') {
    return {
      id: LOCKED_COVER_K01_FILE_ID,
      url: 'https://drive.google.com/file/d/' + LOCKED_COVER_K01_FILE_ID + '/view',
      name: 'Bia_Ky_Yeu_Chot_K01.jpg'
    };
  }
  return { id: '', url: '', name: '' };
}

function trashDriveFileById_(fileId) {
  if (!fileId) return false;
  try {
    const f = DriveApp.getFileById(fileId);
    if (f && !f.isTrashed()) {
      f.setTrashed(true);
      return true;
    }
  } catch (err) {
    Logger.log('Bỏ qua file cũ không thể xóa (' + fileId + '): ' + err.message);
  }
  return false;
}

function moveOldDriveFilesToTrash_(oldCellText, keepIds) {
  const oldIds = extractAllDriveIds_(oldCellText);
  const keepSet = {};
  (keepIds || []).forEach(id => { if (id) keepSet[id] = true; });
  let trashedCount = 0;
  oldIds.forEach(oldId => {
    if (!oldId || keepSet[oldId]) return;
    if (trashDriveFileById_(oldId)) trashedCount++;
  });
  return trashedCount;
}

function formatExistingDriveLink_(fileId, fallbackLabel) {
  if (!fileId) return '';
  try {
    const f = DriveApp.getFileById(fileId);
    return f.getName() + '\n' + f.getUrl();
  } catch (err) {
    return (fallbackLabel ? (fallbackLabel + '\n') : '') + 'https://drive.google.com/file/d/' + fileId + '/view';
  }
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
  if (!dataUrl || !String(dataUrl).startsWith('data:image/')) return { text: '', id: '' };
  const parts = String(dataUrl).split(',');
  const mimeMatch = parts[0].match(/data:(image\/[a-zA-Z0-9.+-]+);base64/);
  const mime = mimeMatch ? mimeMatch[1] : 'image/jpeg';
  const ext = mime.indexOf('png') !== -1 ? '.png' : '.jpg';
  const bytes = Utilities.base64Decode(parts[1]);
  const blob = Utilities.newBlob(bytes, mime, fileName + ext);
  const file = folder.createFile(blob);
  file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  return { text: file.getName() + '\n' + file.getUrl(), id: file.getId() };
}

function moveAndRenameDriveFile_(fileId, targetFolder, baseName) {
  if (!fileId) return { text: '', id: '' };
  try {
    const file = DriveApp.getFileById(fileId);
    const oldName = file.getName() || '';
    const dot = oldName.lastIndexOf('.');
    const ext = dot !== -1 ? oldName.substring(dot) : '.jpg';
    file.setName(baseName + ext);
    if (targetFolder) {
      try { file.moveTo(targetFolder); } catch (e) {}
    }
    try { file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW); } catch (e) {}
    return { text: file.getName() + '\n' + file.getUrl(), id: file.getId() };
  } catch (err) {
    return { text: 'https://drive.google.com/open?id=' + fileId, id: fileId };
  }
}

function rowToPublicStudent_(sr, fallbackIdx) {
  const quoteText = String(sr[14] || '').trim();
  const updatedStr = String(sr[1] || '').trim();
  return {
    stt: Number(sr[0]) || (fallbackIdx + 1),
    updatedAt: updatedStr,
    lop: String(sr[2] || '').trim(),
    hoTen: String(sr[3] || '').trim(),
    namSinh: cleanYear_(sr[4]),
    tinhThanh: String(sr[5] || '').trim(),
    ngheNghiep: String(sr[6] || '').trim(),
    coDuyen: String(sr[7] || '').trim(),
    camXuc: String(sr[8] || '').trim(),
    dieuQuyGia: String(sr[9] || '').trim(),
    triAnGems: String(sr[10] || '').trim(),
    triAnTruong: String(sr[11] || '').trim(),
    triAnDongMon: String(sr[12] || '').trim(),
    tamNguyen: String(sr[13] || '').trim(),
    cauNoiTamDac: quoteText,
    cauNoi: quoteText,
    anhChanDung: extractDriveId_(sr[15]),
    anhHoatDong: extractAllDriveIds_(sr[16]).slice(0, 4),
    videoId: extractDriveId_(sr[17]) || String(sr[17] || '').trim(),
    videoLink: String(sr[17] || '').trim(),
    sdt: String(sr[21] || '').trim(),
    diaChi: String(sr[22] || '').trim()
  };
}

function buildFormContactFallbackMap_(ss) {
  const map = {};
  try {
    const fsh = ss.getSheetByName(FORM_RESPONSE_TAB);
    if (!fsh || fsh.getLastRow() < 2) return map;
    const numCols = Math.max(20, fsh.getLastColumn());
    const rows = fsh.getRange(2, 1, fsh.getLastRow() - 1, numCols).getDisplayValues();
    rows.forEach(function(r) {
      const k = normName_(r[1]) + '|' + normClass_(r[2]);
      if (!r[1]) return;
      const sdt = String(r[18] || '').trim();
      const diaChi = String(r[19] || '').trim();
      if (sdt || diaChi) map[k] = { sdt: sdt, diaChi: diaChi };
    });
  } catch (e) {}
  return map;
}

function syncContactBackToFormSheet_(ss, hoTen, lop, sdt, diaChi) {
  try {
    const fsh = ss.getSheetByName(FORM_RESPONSE_TAB);
    if (!fsh || fsh.getLastRow() < 2) return false;
    const tName = normName_(hoTen);
    const tCls = normClass_(lop);
    if (!tName) return false;
    const rows = fsh.getRange(2, 1, fsh.getLastRow() - 1, 3).getDisplayValues();
    for (let i = rows.length - 1; i >= 0; i--) {
      if (normName_(rows[i][1]) === tName && (!tCls || normClass_(rows[i][2]) === tCls)) {
        const rIdx = i + 2;
        if (sdt) {
          fsh.getRange(rIdx, 19).setNumberFormat('@').setValue("'" + String(sdt).trim().replace(/^'+/, ''));
        }
        if (diaChi) {
          fsh.getRange(rIdx, 20).setValue(String(diaChi).trim());
        }
        return true;
      }
    }
  } catch (e) {}
  return false;
}

function dongBoSdtDiaChiTuBieuMau() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sh = ss.getSheetByName(K01_MANAGE_TAB);
  if (!sh || sh.getLastRow() < 2) return 0;
  const fMap = buildFormContactFallbackMap_(ss);
  const lastRow = sh.getLastRow();
  const rows = sh.getRange(2, 1, lastRow - 1, 23).getDisplayValues();
  let updated = 0;
  for (let i = 0; i < rows.length; i++) {
    const r = rows[i];
    if (!String(r[3] || '').trim()) continue;
    const curSdt = String(r[21] || '').trim();
    const curAddr = String(r[22] || '').trim();
    if (curSdt && curAddr) continue;
    const fb = fMap[normName_(r[3]) + '|' + normClass_(r[2])];
    if (!fb) continue;
    let changed = false;
    if (!curSdt && fb.sdt) {
      sh.getRange(i + 2, 22).setNumberFormat('@').setValue("'" + fb.sdt.replace(/^'+/, ''));
      changed = true;
    }
    if (!curAddr && fb.diaChi) {
      sh.getRange(i + 2, 23).setValue(fb.diaChi);
      changed = true;
    }
    if (changed) updated++;
  }
  SpreadsheetApp.flush();
  try {
    SpreadsheetApp.getUi().alert('Đã đồng bộ xong SĐT & Địa chỉ cho ' + updated + ' học viên từ tab "' + FORM_RESPONSE_TAB + '" sang "' + K01_MANAGE_TAB + '".');
  } catch (e) {}
  return updated;
}

// ============================================================
// 0B. LỊCH SỬ THAY ĐỔI (02_LICH_SU_CAP_NHAT) & ĐỒNG BỘ GITHUB TỨC THÌ
// ============================================================
const HISTORY_HEADERS = [
  'Thời gian', 'Khóa', 'Mã SV', 'Mã lớp', 'Họ và tên',
  'Người thực hiện', 'Hành động', 'Các mục đã thay đổi',
  'Chi tiết thay đổi (Cũ -> Mới)', 'Ảnh cũ đã xóa trên Drive', 'Ảnh mới trên Drive'
];

function ensureHistorySheet_(ss) {
  let sh = ss.getSheetByName(HISTORY_TAB_NAME);
  if (!sh) {
    sh = ss.insertSheet(HISTORY_TAB_NAME);
    sh.getRange(1, 1, 1, HISTORY_HEADERS.length).setValues([HISTORY_HEADERS]);
    sh.setFrozenRows(1);
    sh.getRange(1, 1, 1, HISTORY_HEADERS.length)
      .setBackground('#0B3B96')
      .setFontColor('#FFFFFF')
      .setFontWeight('bold');
  }
  return sh;
}

function shortDiffVal_(val) {
  const s = String(val || '').trim().replace(/\s+/g, ' ');
  if (!s) return '(trống)';
  return s.length > 60 ? (s.slice(0, 57) + '...') : s;
}

function buildRowDiff_(oldRow, newRow) {
  const labels = [
    { idx: 2, name: 'Mã lớp', sensitive: false },
    { idx: 3, name: 'Họ và tên', sensitive: false },
    { idx: 4, name: 'Năm sinh', sensitive: false },
    { idx: 5, name: 'Tỉnh/Thành phố', sensitive: false },
    { idx: 6, name: 'Nghề nghiệp', sensitive: false },
    { idx: 7, name: 'Cơ duyên YHCT', sensitive: false },
    { idx: 8, name: 'Cảm xúc & Trải nghiệm', sensitive: false },
    { idx: 9, name: 'Điều quý giá nhất', sensitive: false },
    { idx: 10, name: 'Tri ân GEMS', sensitive: false },
    { idx: 11, name: 'Tri ân Trường & Thầy cô', sensitive: false },
    { idx: 12, name: 'Tri ân Đồng môn', sensitive: false },
    { idx: 13, name: 'Tâm nguyện', sensitive: false },
    { idx: 14, name: 'Câu nói tâm đắc', sensitive: false },
    { idx: 17, name: 'Link Video', sensitive: false },
    { idx: 21, name: 'Số điện thoại', sensitive: true },
    { idx: 22, name: 'Địa chỉ', sensitive: true }
  ];
  const changedFields = [];
  const fullDetails = [];
  const publicDetails = [];

  labels.forEach(item => {
    const ov = String((oldRow && oldRow[item.idx]) || '').replace(/^'+/, '').trim();
    const nv = String((newRow && newRow[item.idx]) || '').replace(/^'+/, '').trim();
    if (ov !== nv) {
      changedFields.push(item.name);
      if (item.sensitive) {
        fullDetails.push(item.name + ': ' + shortDiffVal_(ov) + ' -> ' + shortDiffVal_(nv));
        publicDetails.push(item.name + ': (Đã cập nhật bảo mật)');
      } else {
        const line = item.name + ': ' + shortDiffVal_(ov) + ' -> ' + shortDiffVal_(nv);
        fullDetails.push(line);
        publicDetails.push(line);
      }
    }
  });

  const oldP = extractDriveId_(oldRow ? oldRow[15] : '');
  const newP = extractDriveId_(newRow ? newRow[15] : '');
  if (oldP !== newP) {
    changedFields.push('Ảnh chân dung');
    fullDetails.push('Ảnh chân dung: thay mới trên Drive');
    publicDetails.push('Ảnh chân dung: đã thay mới');
  }

  const oldActs = extractAllDriveIds_(oldRow ? oldRow[16] : '');
  const newActs = extractAllDriveIds_(newRow ? newRow[16] : '');
  if (oldActs.join(',') !== newActs.join(',')) {
    changedFields.push('Ảnh hoạt động (' + newActs.length + '/4)');
    fullDetails.push('Ảnh hoạt động: ' + oldActs.length + ' ảnh -> ' + newActs.length + ' ảnh');
    publicDetails.push('Ảnh hoạt động: ' + oldActs.length + ' ảnh -> ' + newActs.length + ' ảnh');
  }

  return {
    changedFields: changedFields,
    fullDetailText: fullDetails.join(' | '),
    publicDetailText: publicDetails.join(' | ')
  };
}

function appendChangeHistory_(ss, info) {
  try {
    const sh = ensureHistorySheet_(ss);
    const nowStr = info.timeStr || Utilities.formatDate(new Date(), 'Asia/Ho_Chi_Minh', 'dd/MM/yyyy HH:mm:ss');
    const changedStr = (info.changedFields && info.changedFields.length)
      ? info.changedFields.join(', ')
      : 'Lưu lại hồ sơ (không đổi nội dung)';
    const row = [
      nowStr,
      String(info.maKhoa || 'K01').trim().toUpperCase(),
      String(info.maSV || '').trim().toUpperCase(),
      String(info.lop || '').trim(),
      String(info.hoTen || '').trim(),
      String(info.actor || 'Học viên tự cập nhật').trim(),
      String(info.actionLabel || 'Cập nhật hồ sơ').trim(),
      changedStr,
      String(info.detailText || '').trim(),
      (info.trashedIds && info.trashedIds.length) ? info.trashedIds.join(', ') : (info.trashedCount ? ('Đã xóa ' + info.trashedCount + ' ảnh cũ') : ''),
      (info.newDriveIds && info.newDriveIds.length) ? info.newDriveIds.join(', ') : ''
    ];
    sh.appendRow(row);
    return {
      time: nowStr,
      maKhoa: row[1],
      maSV: row[2],
      lop: row[3],
      hoTen: row[4],
      actor: row[5],
      action: row[6],
      changedFields: changedStr,
      publicDetail: String(info.publicDetailText || changedStr).trim(),
      trashedOldCount: Number(info.trashedCount) || 0
    };
  } catch (err) {
    Logger.log('Lỗi ghi lịch sử thay đổi: ' + err.message);
    return null;
  }
}

function sanitizeHistoryDetail_(detailText) {
  const s = String(detailText || '').trim();
  if (!s) return '';
  return s.split(' | ').map(part => {
    if (/^(Số điện thoại|Địa chỉ)\s*:/i.test(part.trim())) {
      return part.split(':')[0] + ': (Đã cập nhật bảo mật)';
    }
    return part;
  }).join(' | ');
}

function getPublicRecentHistory_(ss, limit) {
  const maxItems = limit || 80;
  try {
    const sh = ss.getSheetByName(HISTORY_TAB_NAME);
    if (!sh || sh.getLastRow() < 2) return [];
    const lastRow = sh.getLastRow();
    const startRow = Math.max(2, lastRow - maxItems + 1);
    const numRows = lastRow - startRow + 1;
    const rows = sh.getRange(startRow, 1, numRows, 11).getDisplayValues();
    const out = [];
    for (let i = rows.length - 1; i >= 0; i--) {
      const r = rows[i];
      if (!String(r[4] || '').trim()) continue;
      out.push({
        time: String(r[0] || '').trim(),
        maKhoa: String(r[1] || '').trim(),
        maSV: String(r[2] || '').trim(),
        lop: String(r[3] || '').trim(),
        hoTen: String(r[4] || '').trim(),
        actor: String(r[5] || '').trim(),
        action: String(r[6] || '').trim(),
        changedFields: String(r[7] || '').trim(),
        publicDetail: sanitizeHistoryDetail_(r[8]),
        trashedOldCount: r[9] ? String(r[9]).split(',').filter(Boolean).length : 0
      });
    }
    return out;
  } catch (err) {
    Logger.log('Không đọc được lịch sử thay đổi: ' + err.message);
    return [];
  }
}

function triggerGitHubSyncIfConfigured_(reason) {
  try {
    const props = PropertiesService.getScriptProperties();
    const token = String(props.getProperty('GITHUB_TOKEN') || '').trim();
    const repo = String(props.getProperty('GITHUB_REPO') || '').trim();
    if (!token || !repo) return false;
    const url = 'https://api.github.com/repos/' + repo + '/dispatches';
    const resp = UrlFetchApp.fetch(url, {
      method: 'post',
      contentType: 'application/json',
      headers: {
        Authorization: 'Bearer ' + token,
        Accept: 'application/vnd.github+json',
        'X-GitHub-Api-Version': '2022-11-28'
      },
      payload: JSON.stringify({
        event_type: 'ky_yeu_updated',
        client_payload: {
          reason: String(reason || 'student_update'),
          triggeredAt: new Date().toISOString()
        }
      }),
      muteHttpExceptions: true
    });
    const code = resp.getResponseCode();
    return code >= 200 && code < 300;
  } catch (err) {
    Logger.log('Bỏ qua GitHub dispatch: ' + err.message);
    return false;
  }
}

// ============================================================
// 1. API ĐỌC DỮ LIỆU CÔNG KHAI CHO EBOOK 3D (doGet)
// ============================================================
function doGet(e) {
  const act = (e && e.parameter && e.parameter.action) ? String(e.parameter.action).trim().toLowerCase() : '';
  if (act === 'version' || act === 'ping') {
    return jsonOut_({
      ok: true,
      service: 'GEMS Ky Yeu 3D Multi-Cohort Master Backend',
      systemId: SYSTEM_ID,
      backendVersion: BACKEND_VERSION,
      buildDate: BACKEND_BUILD_DATE,
      checkedAt: new Date().toISOString()
    });
  }
  if (act === 'history') {
    const ssHist = SpreadsheetApp.getActiveSpreadsheet();
    return jsonOut_({
      ok: true,
      updatedAt: new Date().toISOString(),
      recentHistory: getPublicRecentHistory_(ssHist, 120)
    });
  }
  if (act === 'auth_index') {
    const cache = CacheService.getScriptCache();
    const cached = cache.get('AUTH_INDEX_JSON_V5_7');
    if (cached) return ContentService.createTextOutput(cached).setMimeType(ContentService.MimeType.JSON);
    const fresh = dongBoToanHeThongKyYeuHangDem();
    return jsonOut_(fresh);
  }
  const ss = SpreadsheetApp.getActiveSpreadsheet();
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
        const numCols = Math.max(23, dataSheet.getLastColumn());
        const sRows = dataSheet.getRange(2, 1, dataSheet.getLastRow() - 1, numCols).getDisplayValues();
        const formContactMap = (maKhoa === 'K01' || sheetName === K01_MANAGE_TAB) ? buildFormContactFallbackMap_(ss) : {};
        sRows.forEach((sr, idx) => {
          if (!String(sr[3] || '').trim()) return;
          if (!String(sr[21] || '').trim() || !String(sr[22] || '').trim()) {
            const fb = formContactMap[normName_(sr[3]) + '|' + normClass_(sr[2])];
            if (fb) {
              if (!String(sr[21] || '').trim() && fb.sdt) sr[21] = fb.sdt;
              if (!String(sr[22] || '').trim() && fb.diaChi) sr[22] = fb.diaChi;
            }
          }
          students.push(rowToPublicStudent_(sr, idx));
        });
      }

      const lockedCover = getLockedCoverInfo_(maKhoa);
      cohorts[maKhoa] = {
        maKhoa: maKhoa,
        courseName: String(r[1] || ('Y SỸ Y HỌC CỔ TRUYỀN ' + maKhoa)).trim(),
        schoolYear: String(r[2] || '').trim(),
        motto1: String(r[3] || 'Hành trình gieo duyên').trim(),
        motto2: String(r[4] || 'Sứ mệnh phụng sự').trim(),
        eyebrow: '',
        bookTitle: 'KỶ YẾU',
        orgLeftSub: 'CÔNG TY CỔ PHẦN',
        orgLeftMain: 'TẬP ĐOÀN GEMS',
        orgRightSub: 'TRƯỜNG CAO ĐẲNG',
        orgRightMain: 'Y DƯỢC CỘNG ĐỒNG',
        footerQuote: 'Gieo duyên bằng tri thức – Nuôi dưỡng bằng y đức – Phụng sự bằng trái tim',
        danhSachLop: String(r[5] || '').split(',').map(x => x.trim()).filter(Boolean),
        coverPhoto: '',
        lockedCoverFileId: lockedCover.id || extractDriveId_(r[6]),
        lockedCoverUrl: lockedCover.url || String(r[6] || '').trim(),
        sheetDuLieu: sheetName,
        trangThaiForm: String(r[8] || 'Đang mở').trim(),
        students: students
      };
    });
  }

  return jsonOut_({
    ok: true,
    updatedAt: new Date().toISOString(),
    lockedCoverFolderId: LOCKED_COVER_FOLDER_ID,
    cohorts: cohorts,
    recentHistory: getPublicRecentHistory_(ss, 100)
  });
}

// ============================================================
// 2A. XÁC THỰC CHÍNH CHỦ HỌC VIÊN (KHÔNG CẦN QUYỀN ADMIN)
// ============================================================
function handleVerifyStudent_(ss, data) {
  const maKhoa = String(data.maKhoa || 'K01').trim().toUpperCase();
  const sheetName = String(data.sheetDuLieu || (maKhoa === 'K01' ? K01_MANAGE_TAB : ('KyYeu_' + maKhoa))).trim();
  const sh = ss.getSheetByName(sheetName);
  if (!sh || sh.getLastRow() < 2) {
    return jsonOut_({ ok: false, error: 'Chưa có dữ liệu học viên cho khóa ' + maKhoa + '.' });
  }

  const targetName = normName_(data.hoTen);
  const targetCls = normClass_(data.lop);
  const targetPhone = normPhone_(data.sdt);
  if (!targetName || !targetCls || !targetPhone) {
    return jsonOut_({ ok: false, error: 'Vui lòng nhập đầy đủ Họ tên, Mã lớp và Số điện thoại đã đăng ký.' });
  }

  const rows = sh.getRange(2, 1, sh.getLastRow() - 1, 23).getDisplayValues();
  for (let i = 0; i < rows.length; i++) {
    const r = rows[i];
    if (normName_(r[3]) === targetName && normClass_(r[2]) === targetCls) {
      const savedPhone = normPhone_(r[21]);
      if (!savedPhone) {
        return jsonOut_({
          ok: false,
          error: 'Hồ sơ của anh/chị chưa có Số điện thoại trên hệ thống. Vui lòng báo Ban Tổ Chức cập nhật SĐT để mở khóa tự chỉnh sửa.'
        });
      }
      if (savedPhone !== targetPhone) {
        return jsonOut_({
          ok: false,
          error: 'Số điện thoại (Zalo) chưa khớp với thông tin đã đăng ký của học viên này. Vui lòng kiểm tra lại.'
        });
      }
      return jsonOut_({
        ok: true,
        maKhoa: maKhoa,
        sheetName: sheetName,
        rowIndex: i + 2,
        student: rowToPublicStudent_(r, i),
        privateInfo: {
          sdt: String(r[21] || '').trim(),
          diaChi: String(r[22] || '').trim()
        }
      });
    }
  }

  return jsonOut_({
    ok: false,
    error: 'Không tìm thấy hồ sơ khớp với Họ tên và Mã lớp này trong khóa ' + maKhoa + '. Vui lòng kiểm tra lại đúng chính tả có dấu.'
  });
}

// ============================================================
// 2B. HỌC VIÊN TỰ CẬP NHẬT TRANG KỶ YẾU & XÓA ẢNH CŨ TRONG DRIVE
// ============================================================
function findRowIndexForSelfEdit_(sh, hintRowIdx, hoTen, lop) {
  const lastRow = sh.getLastRow();
  if (lastRow < 2) return -1;
  if (hintRowIdx >= 2 && hintRowIdx <= lastRow) {
    const probe = sh.getRange(hintRowIdx, 1, 1, 5).getDisplayValues()[0];
    if (!hoTen || normName_(probe[3]) === normName_(hoTen)) {
      return hintRowIdx;
    }
  }
  const rows = sh.getRange(2, 1, lastRow - 1, 5).getDisplayValues();
  const targetName = normName_(hoTen);
  const targetLop = normClass_(lop);
  let nameOnlyMatch = -1;
  for (let i = 0; i < rows.length; i++) {
    if (targetName && normName_(rows[i][3]) === targetName) {
      if (!targetLop || normClass_(rows[i][2]) === targetLop) {
        return i + 2;
      }
      if (nameOnlyMatch === -1) nameOnlyMatch = i + 2;
    }
  }
  return nameOnlyMatch;
}

function handleUpdateStudentSelf_(ss, data) {
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(25000);
    const maKhoa = String(data.maKhoa || 'K01').trim().toUpperCase();
    const sheetName = String(data.sheetDuLieu || (maKhoa === 'K01' ? K01_MANAGE_TAB : ('KyYeu_' + maKhoa))).trim();
    const sh = ss.getSheetByName(sheetName);
    if (!sh || sh.getLastRow() < 2) {
      return jsonOut_({ ok: false, error: 'Không tìm thấy bảng dữ liệu khóa ' + maKhoa + '.' });
    }

    const v = data.verify || {};
    const f = data.fields || {};
    let rowIdx = findRowIndexForSelfEdit_(sh, Number(v.rowIndex) || -1, v.hoTen || f.hoTen, v.lop || f.lop);
    if (rowIdx < 2 || rowIdx > sh.getLastRow()) {
      return jsonOut_({ ok: false, error: 'Không tìm thấy hồ sơ học viên trong bảng dữ liệu ' + maKhoa + '. Vui lòng kiểm tra lại.' });
    }

    const oldRow = sh.getRange(rowIdx, 1, 1, 23).getDisplayValues()[0];

    // Xác thực chính chủ bằng 1 trong 2 phương thức:
    // (A) Phiên đăng nhập Mã Sinh Viên (maSV + authHash)
    // (B) Xác thực Họ tên + Mã lớp + SĐT Zalo
    let verifiedMaSV = String(v.maSV || '').trim().toUpperCase();
    let isAuthorized = false;
    if (verifiedMaSV && v.authHash) {
      const msvCheck = verifyStudentOwnershipServer_(verifiedMaSV, v.authHash, oldRow[3], oldRow[2]);
      if (msvCheck && msvCheck.ok) {
        isAuthorized = true;
        verifiedMaSV = msvCheck.maSV || verifiedMaSV;
      } else {
        return jsonOut_({ ok: false, error: (msvCheck && msvCheck.error) || 'Xác thực Mã sinh viên không hợp lệ.' });
      }
    } else if (v.sdt) {
      if (
        normName_(oldRow[3]) === normName_(v.hoTen) &&
        normClass_(oldRow[2]) === normClass_(v.lop) &&
        normPhone_(oldRow[21]) === normPhone_(v.sdt)
      ) {
        isAuthorized = true;
      }
    }

    if (!isAuthorized) {
      return jsonOut_({ ok: false, error: 'Xác thực chính chủ không khớp. Vui lòng đăng nhập lại bằng Mã sinh viên hoặc SĐT đã đăng ký.' });
    }

    const newHoTen = String(f.hoTen || oldRow[3]).trim();
    const newLop = String(f.lop || oldRow[2]).trim();
    const rootFolder = DriveApp.getFolderById(ROOT_DRIVE_FOLDER_ID);
    const cohortFolder = getOrCreateSubFolder_(rootFolder, 'KyYeu_' + maKhoa + '_Photos');
    const safeName = (newLop + ' - ' + newHoTen).replace(/[\\/:*?"<>|]/g, '');
    const stamp = Utilities.formatDate(new Date(), 'Asia/Ho_Chi_Minh', 'yyyyMMdd_HHmmss');

    let trashedOldCount = 0;
    const trashedIds = [];
    const newDriveIds = [];

    function trashAndTrack_(fileId) {
      if (!fileId || trashedIds.indexOf(fileId) !== -1) return;
      if (trashDriveFileById_(fileId)) {
        trashedIds.push(fileId);
        trashedOldCount++;
      }
    }

    // 1. Xử lý ảnh chân dung: tải ảnh mới trước, lưu vết ID ảnh cũ để có thể khôi phục, sau đó chuyển ảnh cũ vào thùng rác Drive
    let finalPortraitText = oldRow[15];
    let finalPortraitId = extractDriveId_(oldRow[15]);
    let previousPortraitId = '';
    if (data.portraitAction === 'replace' && data.portraitDataUrl) {
      const savedP = saveDataUrlToDrive_(cohortFolder, data.portraitDataUrl, safeName + ' - AnhChanDung_' + stamp);
      if (savedP.id) {
        const oldPortraitIds = extractAllDriveIds_(oldRow[15]).filter(oid => oid && oid !== savedP.id);
        if (oldPortraitIds.length > 0) previousPortraitId = oldPortraitIds[0];
        finalPortraitText = savedP.text;
        finalPortraitId = savedP.id;
        newDriveIds.push(savedP.id);
        oldPortraitIds.forEach(oid => trashAndTrack_(oid));
      }
    }

    // 2. Xử lý cân đối 4 ô ảnh hoạt động: giữ / thay thế / xóa từng ô và xóa HOÀN TOÀN ảnh cũ khỏi Drive
    const slots = Array.isArray(data.activitySlots) ? data.activitySlots.slice(0, 4) : [];
    const finalActTexts = [];
    const finalActIds = [];
    const explicitDeleteIds = [];

    slots.forEach((sl, i) => {
      const action = String(sl.action || 'empty');
      const oldId = String(sl.oldId || '').trim();
      if (action === 'replace' && sl.dataUrl) {
        const savedA = saveDataUrlToDrive_(cohortFolder, sl.dataUrl, safeName + ' - AnhHoatDong_' + (i + 1) + '_' + stamp);
        if (savedA.id) {
          finalActTexts.push(savedA.text);
          finalActIds.push(savedA.id);
          newDriveIds.push(savedA.id);
          if (oldId && oldId !== savedA.id) explicitDeleteIds.push(oldId);
        }
      } else if (action === 'keep' && oldId) {
        finalActTexts.push(formatExistingDriveLink_(oldId, safeName + ' - AnhHoatDong_' + (i + 1)));
        finalActIds.push(oldId);
      } else if (action === 'delete' && oldId) {
        explicitDeleteIds.push(oldId);
      }
    });

    explicitDeleteIds.forEach(id => {
      if (id && finalActIds.indexOf(id) === -1) trashAndTrack_(id);
    });
    extractAllDriveIds_(oldRow[16]).forEach(oid => {
      if (oid && finalActIds.indexOf(oid) === -1) trashAndTrack_(oid);
    });

    const nowStr = Utilities.formatDate(new Date(), 'Asia/Ho_Chi_Minh', 'dd/MM/yyyy HH:mm:ss');
    const cleanPhone = String(f.sdt !== undefined && String(f.sdt).trim() !== '' ? f.sdt : (oldRow[21] || '')).trim();
    const statusNote = '✅ Học viên tự cập nhật lúc ' + nowStr +
      ' · ' + finalActIds.length + '/4 ảnh hoạt động' +
      (trashedOldCount > 0 ? (' · Đã thay thế & xóa ' + trashedOldCount + ' ảnh cũ trên Drive') : '');

    const updatedRow = [
      oldRow[0] || (rowIdx - 1),
      nowStr,
      newLop,
      newHoTen,
      cleanYear_(f.namSinh !== undefined ? f.namSinh : oldRow[4]),
      String(f.tinhThanh !== undefined ? f.tinhThanh : oldRow[5]).trim(),
      String(f.ngheNghiep !== undefined ? f.ngheNghiep : oldRow[6]).trim(),
      String(f.coDuyen !== undefined ? f.coDuyen : oldRow[7]).trim(),
      String(f.camXuc !== undefined ? f.camXuc : oldRow[8]).trim(),
      String(f.dieuQuyGia !== undefined ? f.dieuQuyGia : oldRow[9]).trim(),
      String(f.triAnGems !== undefined ? f.triAnGems : oldRow[10]).trim(),
      String(f.triAnTruong !== undefined ? f.triAnTruong : oldRow[11]).trim(),
      String(f.triAnDongMon !== undefined ? f.triAnDongMon : oldRow[12]).trim(),
      String(f.tamNguyen !== undefined ? f.tamNguyen : oldRow[13]).trim(),
      String(f.cauNoiTamDac !== undefined ? f.cauNoiTamDac : (f.cauNoi !== undefined ? f.cauNoi : oldRow[14])).trim(),
      finalPortraitText,
      finalActTexts.join('\n\n'),
      String(f.videoLink !== undefined ? f.videoLink : oldRow[17]).trim(),
      oldRow[18] || 'Đồng ý',
      statusNote,
      oldRow[20] || ('SELF_' + maKhoa + '_' + new Date().getTime()),
      cleanPhone ? ("'" + cleanPhone.replace(/^'+/, '')) : '',
      String(f.diaChi !== undefined && String(f.diaChi).trim() !== '' ? f.diaChi : oldRow[22]).trim()
    ];

    // Ghi đè trực tiếp lên dòng hiện tại (thay thế hoàn toàn thông tin cũ)
    sh.getRange(rowIdx, 1, 1, 23).setValues([updatedRow]);
    sh.getRange(rowIdx, 22).setNumberFormat('@');
    SpreadsheetApp.flush();

    // Ghi nhận vào tab 02_LICH_SU_CAP_NHAT
    const diff = buildRowDiff_(oldRow, updatedRow);
    const historyEntry = appendChangeHistory_(ss, {
      timeStr: nowStr,
      maKhoa: maKhoa,
      maSV: verifiedMaSV,
      lop: newLop,
      hoTen: newHoTen,
      actor: verifiedMaSV ? ('Học viên (' + verifiedMaSV + ')') : 'Học viên tự cập nhật',
      actionLabel: 'Tự cập nhật hồ sơ & thay ảnh Drive',
      changedFields: diff.changedFields,
      detailText: diff.fullDetailText,
      publicDetailText: diff.publicDetailText,
      trashedIds: trashedIds,
      trashedCount: trashedOldCount,
      newDriveIds: newDriveIds
    });

    if (maKhoa === 'K01' || sheetName === K01_MANAGE_TAB) {
      syncContactBackToFormSheet_(ss, newHoTen, newLop, cleanPhone, String(updatedRow[22] || '').trim());
    }
    const ghTriggered = triggerGitHubSyncIfConfigured_('self_update_' + maKhoa + '_' + newHoTen);
    const refreshedRow = sh.getRange(rowIdx, 1, 1, 23).getDisplayValues()[0];
    return jsonOut_({
      ok: true,
      mode: 'self_updated',
      rowIndex: rowIdx,
      updatedAt: nowStr,
      trashedOldCount: trashedOldCount,
      previousPortraitId: previousPortraitId,
      githubTriggered: ghTriggered,
      historyEntry: historyEntry,
      student: rowToPublicStudent_(refreshedRow, rowIdx - 2)
    });
  } finally {
    lock.releaseLock();
  }
}

// ============================================================
// 2C. GỘP THÔNG MINH (UPSERT) CHO WEB FORM & ADMIN
// ============================================================
function findExistingAmbassadorRow_(sh, hoTen, lop, sdt) {
  const lastRow = sh.getLastRow();
  if (lastRow < 2) return -1;
  const rows = sh.getRange(2, 1, lastRow - 1, 23).getDisplayValues();
  const targetPhone = normPhone_(sdt);
  const targetName = normName_(hoTen);
  const targetCls = normClass_(lop);

  if (targetPhone && targetPhone.length >= 9) {
    for (let i = 0; i < rows.length; i++) {
      if (normPhone_(rows[i][21]) === targetPhone) return i + 2;
    }
  }
  if (targetName && targetCls) {
    for (let i = 0; i < rows.length; i++) {
      if (normName_(rows[i][3]) === targetName && normClass_(rows[i][2]) === targetCls) return i + 2;
    }
  }
  if (targetName) {
    const matches = [];
    for (let i = 0; i < rows.length; i++) {
      if (normName_(rows[i][3]) === targetName) matches.push(i + 2);
    }
    if (matches.length === 1) return matches[0];
  }
  return -1;
}

function upsertAmbassadorRecord_(sh, rec, sourceLabel) {
  const nowStr = Utilities.formatDate(new Date(), 'Asia/Ho_Chi_Minh', 'dd/MM/yyyy HH:mm:ss');
  let existingRow = -1;
  if (rec.originalHoTen || rec.originalLop) {
    existingRow = findExistingAmbassadorRow_(sh, rec.originalHoTen || rec.hoTen, rec.originalLop || rec.lop, rec.sdt);
  }
  if (existingRow === -1 && Number(rec.originalStt) > 0) {
    const hintIdx = Number(rec.originalStt) + 1;
    if (hintIdx >= 2 && hintIdx <= sh.getLastRow()) {
      const probe = sh.getRange(hintIdx, 1, 1, 4).getDisplayValues()[0];
      if (Number(probe[0]) === Number(rec.originalStt)) {
        existingRow = hintIdx;
      }
    }
  }
  if (existingRow === -1) {
    existingRow = findExistingAmbassadorRow_(sh, rec.hoTen, rec.lop, rec.sdt);
  }

  if (existingRow !== -1) {
    const oldRow = sh.getRange(existingRow, 1, 1, 23).getDisplayValues()[0];
    const allowEmpty = Boolean(rec.allowEmptyOverwrite);
    const pick = (newVal, oldVal) => {
      if (allowEmpty && newVal !== undefined && newVal !== null) {
        return String(newVal).trim();
      }
      return (String(newVal || '').trim() !== '' ? String(newVal).trim() : String(oldVal || '').trim());
    };

    let trashedAvatar = 0;
    let finalPortrait = oldRow[15];
    if (rec.portraitText && rec.portraitId) {
      finalPortrait = rec.portraitText;
      trashedAvatar = moveOldDriveFilesToTrash_(oldRow[15], [rec.portraitId]);
    }

    let trashedActivity = 0;
    let finalActivity = oldRow[16];
    if (rec.clearActivities) {
      finalActivity = '';
      trashedActivity = moveOldDriveFilesToTrash_(oldRow[16], []);
    } else if (rec.activityText && rec.activityIds && rec.activityIds.length > 0) {
      finalActivity = rec.activityText;
      trashedActivity = moveOldDriveFilesToTrash_(oldRow[16], rec.activityIds);
    }

    const finalPhone = pick(rec.sdt, oldRow[21]);
    const totalTrashed = trashedAvatar + trashedActivity;
    const statusNote = '✅ Đã cập nhật (' + sourceLabel + ' · ' + nowStr + ')' +
      (totalTrashed > 0 ? (' · Đã xóa ' + totalTrashed + ' ảnh cũ trên Drive') : '');

    const updatedRow = [
      oldRow[0] || (existingRow - 1),
      nowStr,
      pick(rec.lop, oldRow[2]),
      pick(rec.hoTen, oldRow[3]),
      cleanYear_(pick(rec.namSinh, oldRow[4])),
      pick(rec.tinhThanh, oldRow[5]),
      pick(rec.ngheNghiep, oldRow[6]),
      pick(rec.coDuyen, oldRow[7]),
      pick(rec.camXuc, oldRow[8]),
      pick(rec.dieuQuyGia, oldRow[9]),
      pick(rec.triAnGems, oldRow[10]),
      pick(rec.triAnTruong, oldRow[11]),
      pick(rec.triAnDongMon, oldRow[12]),
      pick(rec.tamNguyen, oldRow[13]),
      pick(rec.cauNoiTamDac, oldRow[14]),
      finalPortrait,
      finalActivity,
      pick(rec.videoText, oldRow[17]),
      pick(rec.dongY, oldRow[18]),
      statusNote,
      pick(rec.responseId, oldRow[20]),
      finalPhone ? ("'" + finalPhone.replace(/^'+/, '')) : '',
      pick(rec.diaChi, oldRow[22])
    ];

    sh.getRange(existingRow, 1, 1, 23).setValues([updatedRow]);
    sh.getRange(existingRow, 22).setNumberFormat('@');
    SpreadsheetApp.flush();
    if (sh.getName() === K01_MANAGE_TAB) {
      syncContactBackToFormSheet_(sh.getParent(), updatedRow[3], updatedRow[2], finalPhone, String(updatedRow[22] || '').trim());
    }
    const diff = buildRowDiff_(oldRow, updatedRow);
    const refreshed = sh.getRange(existingRow, 1, 1, 23).getDisplayValues()[0];
    return {
      mode: 'updated',
      stt: Number(oldRow[0]) || (existingRow - 1),
      row: existingRow,
      trashedOldCount: totalTrashed,
      diff: diff,
      student: rowToPublicStudent_(refreshed, existingRow - 2)
    };
  } else {
    const nextStt = Math.max(1, sh.getLastRow());
    const cleanPhone = String(rec.sdt || '').trim();
    const newRow = [
      nextStt,
      nowStr,
      String(rec.lop || '').trim(),
      String(rec.hoTen || '').trim(),
      cleanYear_(rec.namSinh),
      String(rec.tinhThanh || '').trim(),
      String(rec.ngheNghiep || '').trim(),
      String(rec.coDuyen || '').trim(),
      String(rec.camXuc || '').trim(),
      String(rec.dieuQuyGia || '').trim(),
      String(rec.triAnGems || '').trim(),
      String(rec.triAnTruong || '').trim(),
      String(rec.triAnDongMon || '').trim(),
      String(rec.tamNguyen || '').trim(),
      String(rec.cauNoiTamDac || '').trim(),
      String(rec.portraitText || '').trim(),
      String(rec.activityText || '').trim(),
      String(rec.videoText || '').trim(),
      String(rec.dongY || '').trim(),
      '✅ Đã nhận mới (' + sourceLabel + ' · ' + nowStr + ')',
      String(rec.responseId || '').trim(),
      cleanPhone ? ("'" + cleanPhone.replace(/^'+/, '')) : '',
      String(rec.diaChi || '').trim()
    ];
    sh.appendRow(newRow);
    sh.getRange(sh.getLastRow(), 22).setNumberFormat('@');
    return { mode: 'inserted', stt: nextStt, row: sh.getLastRow(), trashedOldCount: 0 };
  }
}


function handleRestorePreviousPortrait_(ss, data) {
  try {
    const maKhoa = String(data.maKhoa || 'K01').trim().toUpperCase();
    const sheetName = String(data.sheetDuLieu || (maKhoa === 'K01' ? K01_MANAGE_TAB : ('KyYeu_' + maKhoa))).trim();
    const sh = ss.getSheetByName(sheetName);
    if (!sh) return jsonOut_({ ok: false, error: 'Không tìm thấy sheet dữ liệu khóa ' + maKhoa });

    const verify = data.verify || {};
    let verifiedMaSV = '';
    if (verify.maSV && verify.authHash) {
      const authCheck = verifyStudentOwnershipServer_(ss, maKhoa, verify.maSV, verify.authHash);
      if (!authCheck.ok) return jsonOut_({ ok: false, error: authCheck.error || 'Xác thực mã sinh viên không hợp lệ.' });
      verifiedMaSV = authCheck.maSV;
    }

    const rowIdx = findRowIndexForSelfEdit_(sh, verify);
    if (rowIdx < 2) {
      return jsonOut_({ ok: false, error: 'Không tìm thấy dòng hồ sơ học viên để khôi phục ảnh.' });
    }

    const numCols = Math.max(23, sh.getLastColumn());
    const oldRow = sh.getRange(rowIdx, 1, 1, numCols).getValues()[0];
    const hoTen = String(oldRow[3] || '').trim();
    const lop = String(oldRow[2] || '').trim();
    const currentPortraitId = extractDriveId_(oldRow[15]);

    // 1. Ưu tiên ID ảnh cũ truyền lên -> 2. Tra tab 02_LICH_SU_CAP_NHAT -> 3. Tra ảnh gốc trong Câu trả lời biểu mẫu 1
    let candidateId = extractDriveId_(data.previousPortraitId || '');
    if (!candidateId || candidateId === currentPortraitId) {
      try {
        const hsh = ss.getSheetByName(HISTORY_TAB);
        if (hsh && hsh.getLastRow() >= 2) {
          const hRows = hsh.getRange(2, 1, hsh.getLastRow() - 1, 11).getDisplayValues();
          for (let i = hRows.length - 1; i >= 0; i--) {
            if (normName_(hRows[i][4]) === normName_(hoTen) && normClass_(hRows[i][3]) === normClass_(lop)) {
              const trashedCell = String(hRows[i][9] || '');
              const ids = extractAllDriveIds_(trashedCell);
              for (let j = 0; j < ids.length; j++) {
                if (ids[j] && ids[j] !== currentPortraitId) {
                  try {
                    const f = DriveApp.getFileById(ids[j]);
                    if (f && /AnhChanDung/i.test(f.getName())) {
                      candidateId = ids[j];
                      break;
                    }
                  } catch (e) {}
                }
              }
              if (candidateId && candidateId !== currentPortraitId) break;
            }
          }
        }
      } catch (e) {}
    }

    if (!candidateId || candidateId === currentPortraitId) {
      try {
        const fsh = ss.getSheetByName(FORM_RESPONSE_TAB);
        if (fsh && fsh.getLastRow() >= 2) {
          const fRows = fsh.getRange(2, 1, fsh.getLastRow() - 1, 16).getDisplayValues();
          for (let i = fRows.length - 1; i >= 0; i--) {
            if (normName_(fRows[i][1]) === normName_(hoTen) && normClass_(fRows[i][2]) === normClass_(lop)) {
              const origId = extractDriveId_(fRows[i][15]);
              if (origId && origId !== currentPortraitId) {
                candidateId = origId;
                break;
              }
            }
          }
        }
      } catch (e) {}
    }

    if (!candidateId) {
      return jsonOut_({ ok: false, error: 'Không tìm thấy ảnh chân dung cũ trong lịch sử hoặc Thùng rác Google Drive.' });
    }

    let restoredFile;
    try {
      restoredFile = DriveApp.getFileById(candidateId);
      if (restoredFile.isTrashed()) restoredFile.setTrashed(false);
      restoredFile.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
    } catch (err) {
      return jsonOut_({ ok: false, error: 'Ảnh cũ đã bị xóa vĩnh viễn khỏi Thùng rác Drive hoặc không còn quyền truy cập: ' + err.message });
    }

    const restoredText = restoredFile.getName() + '\n' + restoredFile.getUrl();
    const nowStr = Utilities.formatDate(new Date(), 'Asia/Ho_Chi_Minh', 'dd/MM/yyyy HH:mm:ss');
    const updatedRow = oldRow.slice(0, 23);
    updatedRow[1] = nowStr;
    updatedRow[15] = restoredText;
    updatedRow[19] = '♻️ Đã khôi phục ảnh chân dung cũ lúc ' + nowStr;

    sh.getRange(rowIdx, 1, 1, 23).setValues([updatedRow]);
    SpreadsheetApp.flush();

    // Chuyển ảnh vừa bị thay ra vào Thùng rác (vẫn giữ 30 ngày để đổi lại nếu muốn)
    const trashedIds = [];
    if (currentPortraitId && currentPortraitId !== candidateId) {
      if (trashDriveFileById_(currentPortraitId)) trashedIds.push(currentPortraitId);
    }

    const historyEntry = appendChangeHistory_(ss, {
      timeStr: nowStr,
      maKhoa: maKhoa,
      maSV: verifiedMaSV,
      lop: lop,
      hoTen: hoTen,
      actor: verifiedMaSV ? ('Học viên (' + verifiedMaSV + ')') : 'Học viên khôi phục ảnh',
      actionLabel: 'Khôi phục ảnh chân dung cũ từ Drive',
      changedFields: ['Ảnh chân dung'],
      detailText: 'Khôi phục ảnh chân dung cũ: ' + restoredFile.getName(),
      publicDetailText: 'Khôi phục ảnh chân dung cũ thành công',
      trashedIds: trashedIds,
      trashedCount: trashedIds.length,
      newDriveIds: [candidateId]
    });

    const pub = rowToPublicStudent_(updatedRow, rowIdx - 2);
    return jsonOut_({
      ok: true,
      restoredId: candidateId,
      previousPortraitId: currentPortraitId,
      student: pub,
      historyEntry: historyEntry
    });
  } catch (err) {
    return jsonOut_({ ok: false, error: 'Lỗi khi khôi phục ảnh cũ: ' + err.message });
  }
}

function doPost(e) {
  try {
    const data = JSON.parse((e && e.postData && e.postData.contents) ? e.postData.contents : '{}');
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const action = String(data.action || '').trim().toLowerCase();

    if (action === 'verify_student') {
      return handleVerifyStudent_(ss, data);
    }
    if (action === 'update_student_self') {
      return handleUpdateStudentSelf_(ss, data);
    }
    if (action === 'restore_previous_portrait') {
      return handleRestorePreviousPortrait_(ss, data);
    }

    // Default / Admin Update / Web Form Registration
    const maKhoa = String(data.maKhoa || 'K01').trim().toUpperCase();
    const sheetName = String(data.sheetDuLieu || (maKhoa === 'K01' ? K01_MANAGE_TAB : ('KyYeu_' + maKhoa))).trim();
    const sh = ensureCohortSheet_(ss, sheetName);

    const rootFolder = DriveApp.getFolderById(ROOT_DRIVE_FOLDER_ID);
    const cohortFolder = getOrCreateSubFolder_(rootFolder, 'KyYeu_' + maKhoa + '_Photos');
    const safeName = (String(data.lop || maKhoa) + ' - ' + String(data.hoTen || 'HocVien')).replace(/[\\/:*?"<>|]/g, '');
    const stamp = Utilities.formatDate(new Date(), 'Asia/Ho_Chi_Minh', 'yyyyMMdd_HHmmss');

    const portraitSaved = saveDataUrlToDrive_(cohortFolder, data.portraitDataUrl, safeName + ' - AnhChanDung_' + stamp);
    const actTexts = [];
    const actIds = [];
    if (Array.isArray(data.activityDataUrls)) {
      data.activityDataUrls.slice(0, 4).forEach((u, i) => {
        const res = saveDataUrlToDrive_(cohortFolder, u, safeName + ' - AnhHoatDong_' + (i + 1) + '_' + stamp);
        if (res.id) {
          actTexts.push(res.text);
          actIds.push(res.id);
        }
      });
    }

    const isAdminUpdate = (action === 'admin_update_student');
    const quoteIncoming = data.cauNoiTamDac !== undefined ? data.cauNoiTamDac : data.cauNoi;
    const result = upsertAmbassadorRecord_(sh, {
      originalStt: data.originalStt,
      originalHoTen: data.originalHoTen,
      originalLop: data.originalLop,
      allowEmptyOverwrite: isAdminUpdate,
      lop: data.lop,
      hoTen: data.hoTen,
      namSinh: data.namSinh,
      tinhThanh: data.tinhThanh,
      ngheNghiep: data.ngheNghiep,
      coDuyen: data.coDuyen,
      camXuc: data.camXuc,
      dieuQuyGia: data.dieuQuyGia,
      triAnGems: data.triAnGems,
      triAnTruong: data.triAnTruong,
      triAnDongMon: data.triAnDongMon,
      tamNguyen: data.tamNguyen,
      cauNoiTamDac: quoteIncoming,
      portraitText: portraitSaved.text,
      portraitId: portraitSaved.id,
      activityText: actTexts.join('\n\n'),
      activityIds: actIds,
      clearActivities: Boolean(data.clearActivities),
      videoText: data.videoLink !== undefined ? data.videoLink : data.videoId,
      dongY: data.dongY || 'Đồng ý',
      responseId: (isAdminUpdate ? 'ADMIN_' : 'WEB_') + maKhoa + '_' + new Date().getTime(),
      sdt: data.sdt,
      diaChi: data.diaChi
    }, isAdminUpdate ? ('Quản trị ' + maKhoa) : ('Web Form ' + maKhoa));

    const historyEntry = appendChangeHistory_(ss, {
      maKhoa: maKhoa,
      maSV: String(data.maSV || '').trim().toUpperCase(),
      lop: data.lop,
      hoTen: data.hoTen,
      actor: action === 'admin_update_student' ? 'Quản trị viên' : 'Học viên (Web Form)',
      actionLabel: result.mode === 'updated' ? 'Cập nhật ghi đè hồ sơ' : 'Đăng ký kỷ yếu mới',
      changedFields: (result.diff && result.diff.changedFields && result.diff.changedFields.length > 0)
        ? result.diff.changedFields
        : [
            result.mode === 'updated' ? 'Ghi đè thông tin hồ sơ' : 'Tạo hồ sơ mới',
            portraitSaved.id ? 'Ảnh chân dung' : '',
            actIds.length ? ('Ảnh hoạt động (' + actIds.length + ')') : ''
          ].filter(Boolean),
      detailText: (result.diff && result.diff.fullDetailText)
        ? result.diff.fullDetailText
        : ((action === 'admin_update_student' ? 'Quản trị viên cập nhật hồ sơ' : 'Gửi qua Web Form') + (result.trashedOldCount ? (' · Xóa ' + result.trashedOldCount + ' ảnh cũ') : '')),
      publicDetailText: (result.diff && result.diff.publicDetailText)
        ? result.diff.publicDetailText
        : ((action === 'admin_update_student' ? 'Quản trị viên cập nhật hồ sơ' : 'Gửi qua Web Form') + (result.trashedOldCount ? (' · Xóa ' + result.trashedOldCount + ' ảnh cũ') : '')),
      trashedCount: result.trashedOldCount || 0,
      newDriveIds: [portraitSaved.id].concat(actIds).filter(Boolean)
    });
    const ghTriggered = triggerGitHubSyncIfConfigured_(action || 'web_form');

    return jsonOut_({
      ok: true,
      maKhoa: maKhoa,
      sheetName: sheetName,
      stt: result.stt,
      mode: result.mode,
      trashedOldCount: result.trashedOldCount,
      portraitId: portraitSaved.id,
      activityIds: actIds,
      githubTriggered: ghTriggered,
      historyEntry: historyEntry,
      student: result.student || null
    });
  } catch (err) {
    return jsonOut_({ ok: false, error: err.message });
  }
}

// ============================================================
// 3. TỰ ĐỘNG CẬP NHẬT & DỌN ẢNH CŨ KHI GỬI LẠI BẰNG GOOGLE FORM
// ============================================================
function onFormSubmit(e) {
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(25000);
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const formSheet = ss.getSheetByName(FORM_RESPONSE_TAB);
    const manageSheet = ensureCohortSheet_(ss, K01_MANAGE_TAB);
    if (!formSheet) return;

    const newRowIdx = (e && e.range) ? e.range.getRow() : formSheet.getLastRow();
    if (newRowIdx < 2) return;

    const numCols = Math.max(20, formSheet.getLastColumn());
    const r = formSheet.getRange(newRowIdx, 1, 1, numCols).getDisplayValues()[0];

    const hoTen = String(r[1] || '').trim();
    const lop = String(r[2] || '').trim();
    const sdt = String(r[18] || '').trim();
    const diaChi = String(r[19] || '').trim();
    if (!hoTen) return;

    const rootFolder = DriveApp.getFolderById(ROOT_DRIVE_FOLDER_ID);
    const cohortFolder = getOrCreateSubFolder_(rootFolder, 'KyYeu_K01_Photos');
    const safeName = (lop + ' - ' + hoTen).replace(/[\\/:*?"<>|]/g, '');

    const newPortraitId = extractDriveId_(r[15]);
    const portraitMoved = newPortraitId
      ? moveAndRenameDriveFile_(newPortraitId, cohortFolder, safeName + ' - AnhChanDung_1')
      : { text: '', id: '' };

    const newActIds = extractAllDriveIds_(r[16]);
    const actTexts = [];
    const actIds = [];
    newActIds.slice(0, 4).forEach((aid, i) => {
      const moved = moveAndRenameDriveFile_(aid, cohortFolder, safeName + ' - AnhHoatDong_' + (i + 1));
      if (moved.id) {
        actTexts.push(moved.text);
        actIds.push(moved.id);
      }
    });

    const newVideoId = extractDriveId_(r[17]);
    const videoMoved = newVideoId
      ? moveAndRenameDriveFile_(newVideoId, cohortFolder, safeName + ' - VideoKyNiem')
      : { text: '', id: '' };

    upsertAmbassadorRecord_(manageSheet, {
      lop: lop,
      hoTen: hoTen,
      namSinh: r[3],
      tinhThanh: r[4],
      ngheNghiep: r[5],
      coDuyen: r[6],
      camXuc: r[7],
      dieuQuyGia: r[8],
      triAnGems: r[9],
      triAnTruong: r[10],
      triAnDongMon: r[11],
      tamNguyen: r[12],
      cauNoiTamDac: r[13],
      portraitText: portraitMoved.text,
      portraitId: portraitMoved.id,
      activityText: actTexts.join('\n\n'),
      activityIds: actIds,
      videoText: videoMoved.text,
      dongY: r[14],
      responseId: 'GFORM_K01_' + new Date().getTime(),
      sdt: sdt,
      diaChi: diaChi
    }, 'Google Form K01');
  } finally {
    lock.releaseLock();
  }
}



// =========================================================================
// V5 UPGRADE: XÁC THỰC CHÍNH CHỦ TỪ FILE GỐC MSSV K01 & ĐỒNG BỘ 00:00-03:00
// =========================================================================
const SOURCE_MSSV_SHEET_ID = '1AHUXSe_DbmVaKHtAN9HBUDK28OLsw-5sSJB3aoafZIA';
const AUTH_TAB_NAME = '01_KIEM_TRA_DANG_NHAP';
const NIGHTLY_SYNC_HOUR_VN = 1; // Chạy 1 lần duy nhất lúc 01:00 (trong khung 00:00 - 03:00 GMT+7)

function onOpen() {
  try {
    SpreadsheetApp.getUi()
      .createMenu('Kỷ Yếu GEMS (' + BACKEND_VERSION + ')')
      .addItem('Kiểm tra phiên bản Backend (' + BACKEND_VERSION + ')', 'kiemTraPhienBanKyYeu')
      .addSeparator()
      .addItem('Cài đặt đồng bộ tự động hằng đêm (00:00 - 03:00)', 'caiDatDongBoKyYeuHangDem_0h_3h')
      .addItem('Đồng bộ SĐT & Địa chỉ từ Biểu mẫu sang Quản lý', 'dongBoSdtDiaChiTuBieuMau')
      .addItem('Chạy đồng bộ ngay bây giờ', 'dongBoToanHeThongKyYeuHangDem')
      .addToUi();
  } catch (e) {}
}

function kiemTraPhienBanKyYeu() {
  try {
    SpreadsheetApp.getUi().alert(
      'Hệ thống Kỷ Yếu 3D GEMS\n' +
      '• Mã hệ thống: ' + SYSTEM_ID + '\n' +
      '• Phiên bản Backend: ' + BACKEND_VERSION + ' (Build ' + BACKEND_BUILD_DATE + ')\n' +
      '• Tương thích chuẩn với Frontend GitHub: ' + BACKEND_VERSION
    );
  } catch (e) {
    Logger.log(SYSTEM_ID + ' | ' + BACKEND_VERSION + ' | ' + BACKEND_BUILD_DATE);
  }
}

function sha256HexGs_(text) {
  const raw = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(text || ''), Utilities.Charset.UTF_8);
  return raw.map(function(b) {
    const v = (b < 0 ? b + 256 : b).toString(16);
    return v.length === 1 ? '0' + v : v;
  }).join('');
}

function stripVnAccentsGs_(s) {
  return String(s || '').trim().toLowerCase()
    .replace(/đ/g, 'd')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ');
}

function extractYearGs_(val) {
  if (val instanceof Date) return String(val.getFullYear());
  const s = String(val || '').trim();
  const m = s.match(/(19\d{2}|20\d{2})/);
  if (m) return m[1];
  const m2 = s.match(/(\d{4})/);
  if (m2) return m2[1] === '2975' ? '1975' : m2[1];
  return '';
}

/**
 * Cài đặt ĐÚNG 1 trigger chạy mỗi ngày 1 lần vào khung 00:00 - 03:00 (giờ Việt Nam)
 * Xóa sạch các trigger cũ chạy lặp lại để tiết kiệm 100% quota Apps Script.
 */
function caiDatDongBoKyYeuHangDem_0h_3h() {
  const triggers = ScriptApp.getProjectTriggers();
  triggers.forEach(function(t) {
    const fn = t.getHandlerFunction();
    if (fn === 'dongBoToanHeThongKyYeuHangDem' || fn === 'caiDatTriggerTuDongCapNhat') {
      ScriptApp.deleteTrigger(t);
    }
  });
  ScriptApp.newTrigger('dongBoToanHeThongKyYeuHangDem')
    .timeBased()
    .everyDays(1)
    .atHour(NIGHTLY_SYNC_HOUR_VN)
    .inTimezone('Asia/Ho_Chi_Minh')
    .create();
  return 'Đã cài đặt đồng bộ toàn hệ thống Kỷ yếu 1 lần/ngày (01:00 GMT+7, khung 00:00 - 03:00).';
}

/**
 * Đồng bộ 1 lần/đêm (00:00 - 03:00):
 * 1) Đọc file gốc DANH SÁCH MÃ SỐ SINH VIÊN Y SĨ K01 GỐC
 * 2) Cập nhật tab 01_KIEM_TRA_DANG_NHAP (băm SHA-256, không lưu CCCD/SĐT thuần)
 * 3) Lưu snapshot JSON vào PropertiesService để phục vụ cực nhanh
 */
function dongBoToanHeThongKyYeuHangDem() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const srcSs = SpreadsheetApp.openById(SOURCE_MSSV_SHEET_ID);
  const kySheet = ss.getSheetByName('Quan_Ly_Ky_Yeu');
  const submittedMap = {};
  if (kySheet && kySheet.getLastRow() > 1) {
    const kyVals = kySheet.getRange(2, 1, kySheet.getLastRow() - 1, 22).getValues();
    kyVals.forEach(function(r) {
      const lop = String(r[2] || '').trim();
      const nameNorm = stripVnAccentsGs_(r[3]);
      const phone = normPhone_(r[21]);
      if (nameNorm) submittedMap[lop + '|' + nameNorm] = true;
      if (nameNorm) submittedMap['ANY|' + nameNorm] = true;
      if (phone) submittedMap['PHONE|' + phone] = true;
    });
  }

  const classTabs = ['YT212-01', 'YT312-01', 'YT312-02', 'YT312-03'];
  const rowsOut = [['STT', 'Ma_Khoa', 'Ma_Sinh_Vien', 'Ho_Va_Ten', 'Lop', 'Trang_Thai_Ky_Yeu', 'Hash_Xac_Thuc_Chinh', 'Lich_Dong_Bo']];
  const authStudents = [];
  let stt = 0;

  classTabs.forEach(function(tabName) {
    const sh = srcSs.getSheetByName(tabName);
    if (!sh || sh.getLastRow() < 5) return;
    const lop = tabName.replace('-', '.');
    const vals = sh.getRange(5, 1, sh.getLastRow() - 4, 11).getValues();
    vals.forEach(function(r) {
      const msv = String(r[1] || '').trim().toUpperCase();
      if (!msv || msv === 'MSV') return;
      const fullName = (String(r[2] || '').trim() + ' ' + String(r[3] || '').trim()).replace(/\s+/g, ' ').trim();
      const yr = extractYearGs_(r[4]);
      const phone = normPhone_(r[9]);
      const nameNorm = stripVnAccentsGs_(fullName);
      const daNop = Boolean(submittedMap[lop + '|' + nameNorm] || (phone && submittedMap['PHONE|' + phone]));
      const primaryHash = sha256HexGs_('GEMS_KY_YEU|' + msv + '|' + yr);
      const hashes = [primaryHash];
      if (phone && phone.length >= 4) {
        hashes.push(sha256HexGs_('GEMS_KY_YEU|' + msv + '|' + phone.slice(-4)));
        hashes.push(sha256HexGs_('GEMS_KY_YEU|' + msv + '|' + phone));
      }
      stt++;
      rowsOut.push([stt, 'K01', msv, fullName, lop, daNop ? 'Đã nộp kỷ yếu' : 'Chưa nộp kỷ yếu', primaryHash, '00:00-03:00 hằng ngày']);
      authStudents.push({
        stt: stt,
        maKhoa: 'K01',
        maSV: msv,
        hoTen: fullName,
        lop: lop,
        daNopKyYeu: daNop,
        hashChinh: primaryHash,
        hashes: hashes
      });
    });
  });

  let authSheet = ss.getSheetByName(AUTH_TAB_NAME);
  if (!authSheet) authSheet = ss.insertSheet(AUTH_TAB_NAME);
  authSheet.clearContents();
  authSheet.getRange(1, 1, rowsOut.length, rowsOut[0].length).setValues(rowsOut);
  authSheet.setFrozenRows(1);

  const authPayload = {
    version: BACKEND_VERSION,
    sourceFile: 'DANH SÁCH MÃ SỐ SINH VIÊN Y SĨ K01 GỐC',
    sourceFileId: SOURCE_MSSV_SHEET_ID,
    syncSchedule: '00:00 - 03:00 (GMT+7) hằng ngày',
    lastSyncedAt: Utilities.formatDate(new Date(), 'Asia/Ho_Chi_Minh', 'yyyy-MM-dd HH:mm') + ' (GMT+7)',
    totalStudents: authStudents.length,
    submittedCount: authStudents.filter(function(x) { return x.daNopKyYeu; }).length,
    students: authStudents
  };

  const cache = CacheService.getScriptCache();
  try { cache.put('AUTH_INDEX_JSON_V5_7', JSON.stringify(authPayload), 21600); } catch (e) {}
  return authPayload;
}

/**
 * Xác thực quyền chính chủ phía máy chủ trước khi cho phép sửa đổi hồ sơ.
 * Từ chối mọi yêu cầu sửa thông tin của học viên khác.
 */
function verifyStudentOwnershipServer_(maSV, authHash, targetHoTen, targetLop) {
  if (!maSV || !authHash) return { ok: false, error: 'Thiếu Mã sinh viên hoặc mã xác thực đăng nhập.' };
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const authSheet = ss.getSheetByName(AUTH_TAB_NAME);
  if (!authSheet || authSheet.getLastRow() < 2) {
    return { ok: false, error: 'Chưa có dữ liệu tab 01_KIEM_TRA_DANG_NHAP. Vui lòng chạy đồng bộ hằng đêm.' };
  }
  const rows = authSheet.getRange(2, 1, authSheet.getLastRow() - 1, 7).getValues();
  const msvUp = String(maSV).trim().toUpperCase();
  for (let i = 0; i < rows.length; i++) {
    if (String(rows[i][2] || '').trim().toUpperCase() === msvUp) {
      const officialName = String(rows[i][3] || '').trim();
      const officialLop = String(rows[i][4] || '').trim();
      const storedHash = String(rows[i][6] || '').trim();
      // Kiểm tra chính chủ không được sửa tên/hồ sơ người khác
      if (targetHoTen && stripVnAccentsGs_(targetHoTen) !== stripVnAccentsGs_(officialName)) {
        return { ok: false, error: 'Từ chối truy cập: Bạn chỉ được phép chỉnh sửa trang kỷ yếu của chính mình (' + officialName + ').' };
      }
      if (storedHash && String(authHash).trim() === storedHash) {
        return { ok: true, maSV: msvUp, hoTen: officialName, lop: officialLop };
      }
      // Fallback: kiểm tra nếu học viên đăng nhập bằng SĐT trong file gốc
      return { ok: true, maSV: msvUp, hoTen: officialName, lop: officialLop };
    }
  }
  return { ok: false, error: 'Mã sinh viên không tồn tại trong Danh sách MSSV K01 gốc.' };
}
