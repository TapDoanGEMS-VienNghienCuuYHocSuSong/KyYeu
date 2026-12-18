/**
 * HỆ THỐNG KỶ YẾU 3D ĐA NIÊN GEMS & TRƯỜNG CAO ĐẲNG Y DƯỢC CỘNG ĐỒNG (v2.0)
 * Kiến trúc Zero-Code: Thêm khóa mới (K02, K03, K04...) chỉ cần thêm 1 dòng trong tab 00_QUAN_LY_CAC_KHOA.
 * Hỗ trợ đầy đủ: Mã sinh viên (MSV), Số điện thoại, Địa chỉ chi tiết, ảnh Drive & xác minh 3 yếu tố SHA-256.
 */

const KY_YEU_ROOT_FOLDER_ID = '1gt-C79TqSYQR5LOTd_SBf8Ql2RUfqo12';
const AUTH_SALT = 'GEMS_KY_YEU_YHCT_2026_V2';

function doGet(e) {
  try {
    const action = (e && e.parameter && e.parameter.action) ? String(e.parameter.action) : 'get_all';
    if (action === 'ping') {
      return jsonOut_({ ok: true, service: 'GEMS Ky Yeu Multi-Cohort Master v2.0', time: new Date().toISOString() });
    }
    const payload = buildMasterPayload_();
    return jsonOut_(payload);
  } catch (err) {
    return jsonOut_({ ok: false, error: String(err) });
  }
}

function doPost(e) {
  try {
    const raw = (e && e.postData && e.postData.contents) ? e.postData.contents : '{}';
    const body = JSON.parse(raw);
    const maKhoa = String(body.maKhoa || 'K01').trim().toUpperCase();
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const cfg = getCohortConfigMap_(ss)[maKhoa];
    const sheetName = (cfg && cfg.sheetName) ? cfg.sheetName : ('KyYeu_' + maKhoa);

    let sh = ss.getSheetByName(sheetName);
    if (!sh) {
      sh = ss.insertSheet(sheetName);
      sh.appendRow([
        'STT', 'Thời gian nộp', 'Mã lớp', 'Họ và tên đầy đủ', 'Năm sinh', 'Tỉnh/Thành phố',
        'Nghề nghiệp', 'Cơ duyên đến với YHCT', 'Cảm xúc & Trải nghiệm', 'Điều quý giá nhất',
        'Tri ân Tập đoàn GEMS', 'Tri ân Trường & Thầy cô', 'Tri ân Đồng môn',
        'Tâm nguyện sau tốt nghiệp', 'Câu nói tâm đắc', 'Link Ảnh chân dung',
        'Link Ảnh hoạt động', 'Link Video', 'Xác nhận bản quyền', 'Trạng thái xử lý file',
        'ID Phản hồi', 'Số điện thoại', 'Địa chỉ', 'Mã sinh viên'
      ]);
    }

    const hoTen = String(body.hoTen || '').trim();
    if (!hoTen) return jsonOut_({ ok: false, error: 'Thiếu Họ và tên học viên.' });

    // Tải ảnh lên Google Drive nếu có dữ liệu base64 mới
    let portraitLink = String(body.anhChanDung || '').trim();
    if (body.portraitBase64) {
      portraitLink = saveBase64ToDrive_(body.portraitBase64, maKhoa + '_ChanDung_' + safeFileName_(hoTen) + '.jpg', maKhoa);
    }
    let actLinks = Array.isArray(body.anhHoatDong) ? body.anhHoatDong.slice() : [];
    if (Array.isArray(body.activityBase64List) && body.activityBase64List.length > 0) {
      const uploaded = body.activityBase64List.map(function(b64, idx) {
        return saveBase64ToDrive_(b64, maKhoa + '_HoatDong_' + (idx + 1) + '_' + safeFileName_(hoTen) + '.jpg', maKhoa);
      }).filter(Boolean);
      if (uploaded.length > 0) actLinks = uploaded;
    }

    // Kiểm tra trùng tên để cập nhật ghi đè, tránh tạo dòng trùng
    const lastRow = sh.getLastRow();
    const normTarget = normName_(hoTen);
    let existingRow = -1;
    if (lastRow >= 2) {
      const names = sh.getRange(2, 4, lastRow - 1, 1).getValues();
      for (let i = 0; i < names.length; i++) {
        if (normName_(names[i][0]) === normTarget) {
          existingRow = i + 2;
          break;
        }
      }
    }

    const stt = existingRow > 0 ? sh.getRange(existingRow, 1).getValue() : Math.max(1, lastRow);
    const nowStr = Utilities.formatDate(new Date(), 'Asia/Ho_Chi_Minh', 'dd/MM/yyyy HH:mm:ss');
    const rowValues = [
      stt,
      nowStr,
      String(body.lop || '').trim(),
      hoTen,
      String(body.namSinh || '').trim(),
      String(body.tinhThanh || '').trim(),
      String(body.ngheNghiep || '').trim(),
      String(body.coDuyen || '').trim(),
      String(body.camXuc || '').trim(),
      String(body.dieuQuyGia || '').trim(),
      String(body.triAnGems || '').trim(),
      String(body.triAnTruong || '').trim(),
      String(body.triAnDongMon || '').trim(),
      String(body.tamNguyen || '').trim(),
      String(body.cauNoiTamDac || '').trim(),
      portraitLink,
      actLinks.join(', '),
      String(body.videoId || '').trim(),
      'Đồng ý',
      'Đã đồng bộ Web',
      'WEB_' + Date.now(),
      "'" + cleanPhone_(body.sdt),
      String(body.diaChi || '').trim(),
      String(body.msv || '').trim().toUpperCase()
    ];

    if (existingRow > 0) {
      sh.getRange(existingRow, 1, 1, rowValues.length).setValues([rowValues]);
    } else {
      sh.appendRow(rowValues);
    }

    return jsonOut_({ ok: true, mode: existingRow > 0 ? 'updated' : 'created', maKhoa: maKhoa, hoTen: hoTen });
  } catch (err) {
    return jsonOut_({ ok: false, error: String(err) });
  }
}

function buildMasterPayload_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const cfgMap = getCohortConfigMap_(ss);
  const cohorts = {};
  const authHashes = {};

  Object.keys(cfgMap).forEach(function(code) {
    const cfg = cfgMap[code];
    const sh = ss.getSheetByName(cfg.sheetName);
    const students = [];
    const hashSet = {};
    if (sh && sh.getLastRow() >= 2) {
      const numCols = Math.max(24, sh.getLastColumn());
      const vals = sh.getRange(2, 1, sh.getLastRow() - 1, numCols).getValues();
      vals.forEach(function(r) {
        const hoTen = String(r[3] || '').trim();
        if (!hoTen) return;
        const msv = normMsv_(r[23] || '');
        const sdt = cleanPhone_(r[21]);
        const diaChi = String(r[22] || '').trim();
        const st = {
          stt: students.length + 1,
          msv: msv,
          lop: String(r[2] || '').trim(),
          hoTen: hoTen,
          namSinh: String(r[4] || '').trim(),
          tinhThanh: String(r[5] || '').trim(),
          ngheNghiep: String(r[6] || '').trim(),
          sdt: sdt,
          diaChi: diaChi,
          coDuyen: String(r[7] || '').trim(),
          camXuc: String(r[8] || '').trim(),
          dieuQuyGia: String(r[9] || '').trim(),
          triAnGems: String(r[10] || '').trim(),
          triAnTruong: String(r[11] || '').trim(),
          triAnDongMon: String(r[12] || '').trim(),
          tamNguyen: String(r[13] || '').trim(),
          cauNoiTamDac: String(r[14] || '').trim(),
          anhChanDung: extractFirstDriveId_(r[15]),
          anhHoatDong: extractAllDriveIds_(r[16]),
          videoId: extractFirstDriveId_(r[17])
        };
        students.push(st);
        if (msv && sdt) {
          hashSet[sha256Hex_(AUTH_SALT + '|' + code + '|' + msv + '|' + normName_(hoTen) + '|' + sdt)] = true;
        }
      });
    }
    cohorts[code] = {
      maKhoa: code,
      courseName: cfg.courseName,
      year: cfg.year,
      schoolYear: cfg.year,
      tagline1: cfg.tagline1,
      tagline2: cfg.tagline2,
      footerMotto: 'Gieo duyên bằng tri thức – Nuôi dưỡng bằng y đức – Phụng sự bằng trái tim',
      orgLeftTop: 'CÔNG TY CỔ PHẦN',
      orgLeftMain: 'TẬP ĐOÀN GEMS',
      orgRightTop: 'TRƯỜNG CAO ĐẲNG',
      orgRightMain: 'Y DƯỢC CỘNG ĐỒNG',
      danhSachLop: cfg.danhSachLop,
      coverPhotoUrl: cfg.coverPhotoUrl,
      sheetName: cfg.sheetName,
      formOpen: cfg.formOpen,
      students: students
    };
    authHashes[code] = Object.keys(hashSet).sort();
  });

  return {
    ok: true,
    version: '2.0',
    updatedAt: Utilities.formatDate(new Date(), 'Asia/Ho_Chi_Minh', 'yyyy-MM-dd HH:mm'),
    salt: AUTH_SALT,
    authHashes: authHashes,
    cohorts: cohorts
  };
}

function getCohortConfigMap_(ss) {
  const sh = ss.getSheetByName('00_QUAN_LY_CAC_KHOA');
  const map = {};
  if (!sh || sh.getLastRow() < 2) {
    map['K01'] = {
      courseName: 'KHÓA Y SỸ Y HỌC CỔ TRUYỀN K01',
      year: '2025 – 2026',
      tagline1: 'Hành trình gieo duyên',
      tagline2: 'Sứ mệnh phụng sự',
      danhSachLop: ['YT212.01', 'YT312.01', 'YT312.02', 'YT312.03'],
      coverPhotoUrl: '',
      sheetName: 'Quan_Ly_Ky_Yeu',
      formOpen: true
    };
    return map;
  }
  const vals = sh.getRange(2, 1, sh.getLastRow() - 1, 10).getValues();
  vals.forEach(function(r) {
    const code = String(r[0] || '').trim().toUpperCase();
    if (!code) return;
    map[code] = {
      courseName: String(r[1] || ('KHÓA Y SỸ Y HỌC CỔ TRUYỀN ' + code)).trim(),
      year: String(r[2] || '').trim(),
      tagline1: String(r[3] || 'Hành trình gieo duyên').trim(),
      tagline2: String(r[4] || 'Sứ mệnh phụng sự').trim(),
      danhSachLop: String(r[5] || '').split(',').map(function(x) { return x.trim(); }).filter(Boolean),
      coverPhotoUrl: String(r[6] || '').trim(),
      sheetName: String(r[7] || ('KyYeu_' + code)).trim(),
      formOpen: String(r[8] || 'Đang mở').toLowerCase().indexOf('đóng') === -1
    };
  });
  return map;
}

function saveBase64ToDrive_(dataUri, fileName, maKhoa) {
  try {
    const parts = String(dataUri).split(',');
    const b64 = parts.length > 1 ? parts[1] : parts[0];
    const blob = Utilities.newBlob(Utilities.base64Decode(b64), 'image/jpeg', fileName);
    const root = DriveApp.getFolderById(KY_YEU_ROOT_FOLDER_ID);
    const it = root.getFoldersByName(maKhoa);
    const folder = it.hasNext() ? it.next() : root.createFolder(maKhoa);
    const file = folder.createFile(blob);
    file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
    return file.getId();
  } catch (e) {
    return '';
  }
}

function normName_(s) {
  return String(s || '').trim().toLowerCase()
    .replace(/đ/g, 'd')
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ').trim();
}
function normMsv_(s) { return String(s || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, ''); }
function cleanPhone_(s) {
  let d = String(s || '').replace(/\D+/g, '');
  if (d.indexOf('84') === 0 && d.length >= 11) d = '0' + d.slice(2);
  if (d.length === 9 && d.charAt(0) !== '0') d = '0' + d;
  return d;
}
function safeFileName_(s) { return normName_(s).replace(/\s+/g, '_'); }
function extractFirstDriveId_(v) {
  const all = extractAllDriveIds_(v);
  return all.length ? all[0] : '';
}
function extractAllDriveIds_(v) {
  const txt = String(v || '').trim();
  if (!txt) return [];
  return txt.split(/[\n,;]+/).map(function(p) {
    p = p.trim();
    const m = p.match(/\/d\/([a-zA-Z0-9_-]{15,})/) || p.match(/[?&]id=([a-zA-Z0-9_-]{15,})/);
    if (m) return m[1];
    if (/^[a-zA-Z0-9_-]{20,}$/.test(p)) return p;
    return '';
  }).filter(Boolean);
}
function sha256Hex_(text) {
  const raw = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, text, Utilities.Charset.UTF_8);
  return raw.map(function(b) { const v = (b < 0 ? b + 256 : b); return (v < 16 ? '0' : '') + v.toString(16); }).join('');
}
function jsonOut_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
