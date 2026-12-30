import {
  DEFAULT_SPREADSHEET_ID,
  INSPEKSI_MOBIL_ASPEK,
  INSPEKSI_PENGEMUDI_PARAMS,
  EVALUASI_PENGEMUDI_PARAMS,
} from '../constants/schema';

export function generateCodeGs(spreadsheetId = DEFAULT_SPREADSHEET_ID): string {
  return `/**
 * ============================================================================
 * PORTAL MAINTENANCE KPM TRANS - GOOGLE APPS SCRIPT BACKEND (Code.gs)
 * Database: DATABASE MAINTENANCE KPM TRANS (BARU - LENGKAP)
 * Zona Waktu: Asia/Jakarta | Mata Uang: Rupiah (Rp)
 * Siap di-deploy sebagai Web App & di-embed ke Google Sites
 * ============================================================================
 */

var SPREADSHEET_ID = '${spreadsheetId}';
var TZ = 'Asia/Jakarta';
var CURRENT_ACTOR_OVERRIDE = null;

var SHEETS = {
  DASHBOARD: 'DASHBOARD',
  KPI_VIEW: 'KPI_VIEW',
  MASTER_KENDARAAN: 'MASTER_KENDARAAN',
  MASTER_SUPIR: 'MASTER_SUPIR',
  DATA_PERBAIKAN: 'DATA_PERBAIKAN',
  DATA_KECELAKAAN: 'DATA_KECELAKAAN',
  INVESTIGASI: 'INVESTIGASI',
  TANGGUNG_JAWAB: 'TANGGUNG_JAWAB',
  PEMBAYARAN: 'PEMBAYARAN',
  INSPEKSI_MOBIL: 'INSPEKSI_MOBIL',
  INSPEKSI_PENGEMUDI: 'INSPEKSI_PENGEMUDI',
  EVALUASI_PENGEMUDI: 'EVALUASI_PENGEMUDI',
  USER_LOG: 'USER_LOG',
  HAK_AKSES: 'HAK_AKSES'
};

var REQUIRED_13_SHEETS = [
  SHEETS.DASHBOARD,
  SHEETS.KPI_VIEW,
  SHEETS.MASTER_KENDARAAN,
  SHEETS.MASTER_SUPIR,
  SHEETS.DATA_PERBAIKAN,
  SHEETS.DATA_KECELAKAAN,
  SHEETS.INVESTIGASI,
  SHEETS.TANGGUNG_JAWAB,
  SHEETS.PEMBAYARAN,
  SHEETS.INSPEKSI_MOBIL,
  SHEETS.INSPEKSI_PENGEMUDI,
  SHEETS.EVALUASI_PENGEMUDI,
  SHEETS.USER_LOG
];

function getDb_() {
  try {
    if (SPREADSHEET_ID) return SpreadsheetApp.openById(SPREADSHEET_ID);
  } catch (e) {}
  return SpreadsheetApp.getActiveSpreadsheet();
}

function jsonOutput_(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

/**
 * Opsional: jika Anda mengisi Script Property bernama SYNC_TOKEN,
 * setiap request GET/POST dari portal eksternal wajib mengirim token yang sama.
 * Jika SYNC_TOKEN kosong, endpoint tetap menerima request tanpa token.
 */
function checkSyncToken_(providedToken) {
  var expected = '';
  try {
    expected = String(PropertiesService.getScriptProperties().getProperty('SYNC_TOKEN') || '').trim();
  } catch (e) {
    expected = '';
  }
  if (!expected) return true;
  var actual = String(providedToken || '').trim();
  if (actual.length !== expected.length) return false;
  var diff = 0;
  for (var i = 0; i < expected.length; i++) {
    diff |= expected.charCodeAt(i) ^ actual.charCodeAt(i);
  }
  return diff === 0;
}

function doGet(e) {
  var params = (e && e.parameter) ? e.parameter : {};
  if (params.action === 'syncAll') {
    if (!checkSyncToken_(params.token)) {
      return jsonOutput_({ ok: false, error: 'Sync Token tidak valid atau belum diisi.' });
    }
    try {
      return jsonOutput_({ ok: true, data: getPortalData() });
    } catch (err) {
      return jsonOutput_({ ok: false, error: (err && err.message) ? err.message : String(err) });
    }
  }
  return HtmlService.createHtmlOutputFromFile('Index')
    .setTitle('Portal Maintenance KPM Trans')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1.0')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

/**
 * Endpoint API JSON dua arah untuk portal web (Vercel / domain eksternal)
 * tanpa memerlukan Google OAuth Sign-In di sisi browser.
 */
function doPost(e) {
  var body = {};
  try {
    var raw = (e && e.postData && e.postData.contents) ? e.postData.contents : '{}';
    body = JSON.parse(raw);
  } catch (err) {
    return jsonOutput_({ ok: false, error: 'Format payload JSON tidak valid.' });
  }

  if (!checkSyncToken_(body.token)) {
    return jsonOutput_({ ok: false, error: 'Sync Token tidak valid atau belum diisi.' });
  }

  var action = String(body.action || '').trim();
  var payload = body.payload || {};
  CURRENT_ACTOR_OVERRIDE = (body.actor && body.actor.email)
    ? {
        email: String(body.actor.email),
        name: String(body.actor.name || body.actor.email.split('@')[0])
      }
    : null;

  try {
    var result = null;
    if (action === 'syncAll') {
      result = { ok: true };
    } else if (action === 'setupDatabase') {
      result = setupDatabase(payload.includeSeed !== false);
    } else if (action === 'addPerbaikan') {
      result = addPerbaikan(payload);
    } else if (action === 'updateStatusPerbaikan') {
      result = updateStatusPerbaikan(payload.idPerbaikan);
    } else if (action === 'addKendaraan') {
      result = addKendaraan(payload);
    } else if (action === 'updateKendaraan') {
      result = updateKendaraan(payload);
    } else if (action === 'deleteKendaraan') {
      result = deleteKendaraan(payload.idKendaraan);
    } else if (action === 'updateVehicleStatus') {
      result = updateVehicleStatus(payload.idKendaraan, payload.newStatus);
    } else if (action === 'addSupir') {
      result = addSupir(payload);
    } else if (action === 'updateSupir') {
      result = updateSupir(payload);
    } else if (action === 'deleteSupir') {
      result = deleteSupir(payload.idSupir);
    } else if (action === 'updateSupirStatus') {
      result = updateSupirStatus(payload.idSupir, payload.newStatus);
    } else if (action === 'addKecelakaan') {
      result = addKecelakaan(payload);
    } else if (action === 'addInvestigasi') {
      result = addInvestigasi(payload);
    } else if (action === 'addTanggungJawab') {
      result = addTanggungJawab(payload);
    } else if (action === 'addPembayaran') {
      result = addPembayaran(payload);
    } else if (action === 'addInspeksiMobil') {
      result = addInspeksiMobil(payload);
    } else if (action === 'addInspeksiPengemudi') {
      result = addInspeksiPengemudi(payload);
    } else if (action === 'addEvaluasiPengemudi') {
      result = addEvaluasiPengemudi(payload);
    } else if (action === 'saveAccessControl') {
      result = saveAccessControl(payload);
    } else if (action === 'deleteAccessControl') {
      result = deleteAccessControl(payload.email);
    } else if (action === 'importBackupJson') {
      result = importBackupJson(typeof payload === 'string' ? payload : JSON.stringify(payload));
    } else {
      return jsonOutput_({ ok: false, error: 'Aksi tidak dikenali: ' + action });
    }

    return jsonOutput_({ ok: true, result: result, data: getPortalData() });
  } catch (err) {
    return jsonOutput_({ ok: false, error: (err && err.message) ? err.message : String(err) });
  } finally {
    CURRENT_ACTOR_OVERRIDE = null;
  }
}

function fmtDate_(d) {
  return Utilities.formatDate(d || new Date(), TZ, 'dd/MM/yyyy');
}

function fmtDateTime_(d) {
  return Utilities.formatDate(d || new Date(), TZ, 'dd/MM/yyyy HH:mm:ss');
}

function getCurrentUser_() {
  if (CURRENT_ACTOR_OVERRIDE && CURRENT_ACTOR_OVERRIDE.email) {
    return CURRENT_ACTOR_OVERRIDE;
  }
  var email = '';
  try {
    email = Session.getActiveUser().getEmail() || Session.getEffectiveUser().getEmail() || 'operator@kpmtrans.co.id';
  } catch (e) {
    email = 'operator@kpmtrans.co.id';
  }
  return { email: email, name: email.split('@')[0] };
}

/**
 * Anti-baris kosong: menemukan baris kosong pertama berdasarkan kolom kunci (default kolom 1)
 */
function findNextEmptyRow_(sheet, colIndex) {
  var col = colIndex || 1;
  var lastRow = Math.max(sheet.getLastRow(), 1);
  var vals = sheet.getRange(1, col, lastRow, 1).getValues();
  var lastFilled = 1;
  for (var i = 1; i < vals.length; i++) {
    if (String(vals[i][0] || '').trim() !== '') {
      lastFilled = i + 1;
    }
  }
  return lastFilled + 1;
}

function nextId_(sheet, prefix, padLen) {
  var lastRow = Math.max(sheet.getLastRow(), 1);
  var vals = sheet.getRange(2, 1, Math.max(lastRow - 1, 1), 1).getValues();
  var maxNum = 0;
  var re = new RegExp('^' + prefix + '-(\\\\d+)$', 'i');
  for (var i = 0; i < vals.length; i++) {
    var m = String(vals[i][0] || '').trim().match(re);
    if (m) {
      var n = parseInt(m[1], 10);
      if (n > maxNum) maxNum = n;
    }
  }
  var next = String(maxNum + 1);
  while (next.length < padLen) next = '0' + next;
  return prefix + '-' + next;
}

function logActivity_(aktivitas, modul, idData, keterangan) {
  try {
    var ss = getDb_();
    var sh = ss.getSheetByName(SHEETS.USER_LOG);
    if (!sh) return;
    var u = getCurrentUser_();
    var r = findNextEmptyRow_(sh, 1);
    var idLog = nextId_(sh, 'LOG', 4);
    sh.getRange(r, 1, 1, 8).setValues([[
      idLog, fmtDateTime_(), u.email, u.name, aktivitas, modul, idData, keterangan
    ]]);
  } catch (e) {
    // Log error tidak boleh menggagalkan transaksi utama
  }
}

/**
 * Jalankan sekali dari editor Apps Script untuk membuat 13 tab + HAK_AKSES,
 * rumus dinamis DASHBOARD & KPI_VIEW, serta data awal 20 armada & 28 supir.
 */
function setupDatabase(includeSeed) {
  var shouldSeed = includeSeed !== false;
  var ss = getDb_();
  var headers = {};
  headers[SHEETS.MASTER_KENDARAAN] = ['ID_KENDARAAN','NO_POLISI','NO_BODY','MERK','TIPE','TAHUN','NO_RANGKA','KM_TERAKHIR','STATUS_KENDARAAN','TANGGAL_INPUT','NO_MESIN','MASA_BERLAKU_STNK','MASA_BERLAKU_KIR','MASA_BERLAKU_KP'];
  headers[SHEETS.MASTER_SUPIR] = ['ID_SUPIR','NAMA_SUPIR','NO_HP','NO_SIM','JENIS_SIM','MASA_BERLAKU_SIM','ALAMAT','STATUS_SUPIR','TANGGAL_INPUT','TGL_LAHIR','MULAI_BEKERJA','FOTO_SIM','FOTO_KTP','FOTO_PROFIL'];
  headers[SHEETS.DATA_PERBAIKAN] = ['ID_PERBAIKAN','TANGGAL_MASUK','NO_BODY','KM_KENDARAAN','JENIS_PERBAIKAN','KELUHAN','KERUSAKAN','TINDAKAN','NAMA_BENGKEL','BIAYA_SPAREPART','BIAYA_JASA','TOTAL_BIAYA','TANGGAL_SELESAI','STATUS','LINK_DOKUMENTASI','KETERANGAN'];
  headers[SHEETS.DATA_KECELAKAAN] = ['ID_KECELAKAAN','TANGGAL_KEJADIAN','NO_BODY','NAMA_SUPIR','LOKASI_KEJADIAN','KRONOLOGI_KEJADIAN','JENIS_KECELAKAAN','KERUSAKAN_KENDARAAN','KERUSAKAN_PIHAK_KETIGA','ESTIMASI_BIAYA','STATUS_INVESTIGASI','LINK_DOKUMENTASI','KETERANGAN'];
  headers[SHEETS.INVESTIGASI] = ['ID_INVESTIGASI','ID_KECELAKAAN','TANGGAL_INVESTIGASI','PETUGAS_INVESTIGASI','FAKTA_KEJADIAN','BUKTI_PENDUKUNG','KETERANGAN_SUPIR','KETERANGAN_SAKSI','HASIL_INVESTIGASI','FAKTOR_PENYEBAB','REKOMENDASI','LINK_DOKUMEN'];
  headers[SHEETS.TANGGUNG_JAWAB] = ['ID_TANGGUNG_JAWAB','ID_KECELAKAAN','ID_SUPIR','TANGGAL_KEPUTUSAN','HASIL_PENETAPAN','PIHAK_BERTANGGUNG_JAWAB','PERSENTASE_TANGGUNG_JAWAB','NILAI_TANGGUNG_JAWAB','ALASAN_PENETAPAN','STATUS_KESEPAKATAN','LINK_BERITA_ACARA','KETERANGAN'];
  headers[SHEETS.PEMBAYARAN] = ['ID_PEMBAYARAN','ID_TANGGUNG_JAWAB','TANGGAL_PEMBAYARAN','JUMLAH_PEMBAYARAN','METODE_PEMBAYARAN','BUKTI_PEMBAYARAN','PENERIMA_PEMBAYARAN','SISA_TANGGUNGAN','KETERANGAN'];
  headers[SHEETS.INSPEKSI_MOBIL] = ['ID_INSPEKSI','TANGGAL','MINGGU_KE','NO_BODY','NO_POLISI','KM_KENDARAAN','ASPEK_1_BAN_REM','ASPEK_2_LAMPU_LISTRIK','ASPEK_3_MESIN_PENDINGIN','ASPEK_4_SABUK','ASPEK_5_WIPER','ASPEK_6_ACCU','ASPEK_7_CHECK_ENGINE','ASPEK_8_KEBERSIHAN_KABIN','ASPEK_9_DOKUMEN','HASIL_AKHIR','PETUGAS','KETERANGAN'];
  var inpH = ['ID_INSPEKSI','TANGGAL','ID_SUPIR','NAMA_SUPIR'];
  for (var i = 1; i <= 18; i++) inpH.push('PARAM_' + i);
  headers[SHEETS.INSPEKSI_PENGEMUDI] = inpH.concat(['TOTAL_SKOR','STATUS_KELAIKAN','PETUGAS','KETERANGAN']);
  var evpH = ['ID_EVALUASI','TANGGAL','ID_SUPIR','NAMA_SUPIR'];
  for (var j = 1; j <= 31; j++) evpH.push('EVAL_' + j);
  headers[SHEETS.EVALUASI_PENGEMUDI] = evpH.concat(['TOTAL_SKOR','PERSENTASE','KATEGORI','EVALUATOR','KETERANGAN']);
  headers[SHEETS.USER_LOG] = ['ID_LOG','TANGGAL_AKTIVITAS','EMAIL_USER','NAMA_USER','AKTIVITAS','MODUL','ID_DATA','KETERANGAN'];
  headers[SHEETS.HAK_AKSES] = ['EMAIL','NAMA','ROLE','ALLOWED_TABS','STATUS','UPDATED_AT'];

  var allNames = Object.keys(SHEETS).map(function(k){ return SHEETS[k]; });
  allNames.forEach(function(name) {
    var sh = ss.getSheetByName(name) || ss.insertSheet(name);
    if (headers[name] && sh.getLastRow() === 0) {
      sh.getRange(1, 1, 1, headers[name].length).setValues([headers[name]])
        .setBackground('#00338D').setFontColor('#FFFFFF').setFontWeight('bold');
      sh.setFrozenRows(1);
    }
  });

  // DASHBOARD rumus dinamis
  var dash = ss.getSheetByName(SHEETS.DASHBOARD);
  dash.clear();
  dash.getRange(1, 1, 11, 3).setValues([
    ['INDIKATOR KPI PORTAL MAINTENANCE KPM TRANS', 'NILAI', 'SUMBER'],
    ['Total Kendaraan', '=COUNTIF(MASTER_KENDARAAN!A2:A,"?*")', 'MASTER_KENDARAAN'],
    ['Kendaraan Aktif', '=COUNTIF(MASTER_KENDARAAN!I2:I,"AKTIF")', 'MASTER_KENDARAAN'],
    ['Sedang Perbaikan', '=COUNTIF(MASTER_KENDARAAN!I2:I,"PERBAIKAN")', 'MASTER_KENDARAAN'],
    ['Total Supir', '=COUNTIF(MASTER_SUPIR!A2:A,"?*")', 'MASTER_SUPIR'],
    ['Total Data Perbaikan', '=COUNTIF(DATA_PERBAIKAN!A2:A,"?*")', 'DATA_PERBAIKAN'],
    ['Total Kecelakaan', '=COUNTIF(DATA_KECELAKAAN!A2:A,"?*")', 'DATA_KECELAKAAN'],
    ['Total Biaya Perbaikan', '=SUM(DATA_PERBAIKAN!L2:L)', 'DATA_PERBAIKAN'],
    ['Total Inspeksi Mobil', '=COUNTIF(INSPEKSI_MOBIL!A2:A,"?*")', 'INSPEKSI_MOBIL'],
    ['Total Inspeksi Pengemudi', '=COUNTIF(INSPEKSI_PENGEMUDI!A2:A,"?*")', 'INSPEKSI_PENGEMUDI'],
    ['Total Evaluasi Pengemudi', '=COUNTIF(EVALUASI_PENGEMUDI!A2:A,"?*")', 'EVALUASI_PENGEMUDI']
  ]);

  // KPI_VIEW referensi DASHBOARD
  var kpi = ss.getSheetByName(SHEETS.KPI_VIEW);
  kpi.clear();
  kpi.getRange(1, 1, 11, 2).setValues([
    ['INDIKATOR', 'NILAI'],
    ['Total Kendaraan', '=DASHBOARD!B2'],
    ['Kendaraan Aktif', '=DASHBOARD!B3'],
    ['Sedang Perbaikan', '=DASHBOARD!B4'],
    ['Total Supir', '=DASHBOARD!B5'],
    ['Total Data Perbaikan', '=DASHBOARD!B6'],
    ['Total Kecelakaan', '=DASHBOARD!B7'],
    ['Total Biaya Perbaikan', '=DASHBOARD!B8'],
    ['Total Inspeksi Mobil', '=DASHBOARD!B9'],
    ['Total Inspeksi Pengemudi', '=DASHBOARD!B10'],
    ['Total Evaluasi Pengemudi', '=DASHBOARD!B11']
  ]);

  // Seed 20 armada (KPM107-KPM126; KPM112 & KPM114 PERBAIKAN) jika kosong
  var shKnd = ss.getSheetByName(SHEETS.MASTER_KENDARAAN);
  if (shouldSeed && shKnd.getLastRow() <= 1) {
    var today = fmtDate_();
    var kndRows = [];
    for (var u = 0; u < 20; u++) {
      var body = 'KPM' + (107 + u);
      var st = (body === 'KPM112' || body === 'KPM114') ? 'PERBAIKAN' : 'AKTIF';
      kndRows.push([
        'KND-' + ('00' + (u + 1)).slice(-3),
        'B ' + (1107 + u) + ' KPM',
        body,
        u % 2 === 0 ? 'Toyota' : 'Isuzu',
        u % 2 === 0 ? 'HiAce Commuter' : 'ELF Long NLR',
        String(2021 + (u % 4)),
        'MHKM1BA3JNK' + (107000 + u * 137),
        48500 + u * 2150,
        st,
        today
      ]);
    }
    shKnd.getRange(2, 1, kndRows.length, 10).setValues(kndRows);
  }

  // Seed 28 supir (SPR-001 - SPR-028) jika kosong
  var shSpr = ss.getSheetByName(SHEETS.MASTER_SUPIR);
  if (shouldSeed && shSpr.getLastRow() <= 1) {
    var today2 = fmtDate_();
    var names = [
      'Ahmad Fauzi','Budi Santoso','Candra Wijaya','Dedi Kurniawan','Eko Prasetyo',
      'Fajar Nugroho','Gunawan Saputra','Hendra Kusuma','Irfan Hakim','Joko Susilo',
      'Kurnia Ramadhan','Lukman Hidayat','Mulyono Wibowo','Nugroho Adi','Oki Setiawan',
      'Purnomo Hadi','Rahmat Hidayat','Slamet Riyadi','Taufik Ismail','Umar Bakri',
      'Wahyu Pratama','Yusuf Maulana','Zainal Abidin','Agus Salim','Bambang Pamungkas',
      'Darmawan Putra','Endra Gunawan','Firmansyah Akbar'
    ];
    var sprRows = names.map(function(nm, idx) {
      return [
        'SPR-' + ('00' + (idx + 1)).slice(-3),
        nm,
        '0812' + String(10000000 + idx * 314159).slice(0, 8),
        '8904' + String(12000000 + idx * 97531).slice(0, 8),
        idx % 3 === 0 ? 'B1 Umum' : 'B2 Umum',
        '15/08/2028',
        'Pool KPM Trans Wilayah ' + (1 + (idx % 4)),
        'AKTIF',
        today2,
        '',
        '',
        '',
        ''
      ];
    });
    shSpr.getRange(2, 1, sprRows.length, 13).setValues(sprRows);
  }

  logActivity_('SETUP DATABASE', 'SISTEM', 'SCHEMA-13', 'Inisialisasi 13 tab & rumus KPI selesai');
  return { ok: true, message: 'Struktur 13 tab KPM Trans berhasil diinisialisasi.' };
}

function readSheetRows_(ss, name) {
  var sh = ss.getSheetByName(name);
  if (!sh || sh.getLastRow() <= 1) return [];
  var values = sh.getDataRange().getDisplayValues();
  return values.slice(1).filter(function(r){ return String(r[0] || '').trim() !== ''; });
}

function getPortalData() {
  var ss = getDb_();
  var u = getCurrentUser_();
  var existingSheets = ss.getSheets().map(function(s){ return s.getName(); });
  var missingSheets = REQUIRED_13_SHEETS.filter(function(name){
    return existingSheets.indexOf(name) === -1;
  });
  return {
    spreadsheetId: ss.getId(),
    spreadsheetUrl: ss.getUrl(),
    spreadsheetName: ss.getName(),
    existingSheets: existingSheets,
    missingSheets: missingSheets,
    currentUser: u,
    syncedAt: fmtDateTime_(),
    kendaraan: readSheetRows_(ss, SHEETS.MASTER_KENDARAAN),
    supir: readSheetRows_(ss, SHEETS.MASTER_SUPIR),
    perbaikan: readSheetRows_(ss, SHEETS.DATA_PERBAIKAN),
    kecelakaan: readSheetRows_(ss, SHEETS.DATA_KECELAKAAN),
    investigasi: readSheetRows_(ss, SHEETS.INVESTIGASI),
    tanggungJawab: readSheetRows_(ss, SHEETS.TANGGUNG_JAWAB),
    pembayaran: readSheetRows_(ss, SHEETS.PEMBAYARAN),
    inspeksiMobil: readSheetRows_(ss, SHEETS.INSPEKSI_MOBIL),
    inspeksiPengemudi: readSheetRows_(ss, SHEETS.INSPEKSI_PENGEMUDI),
    evaluasiPengemudi: readSheetRows_(ss, SHEETS.EVALUASI_PENGEMUDI),
    userLog: readSheetRows_(ss, SHEETS.USER_LOG).slice(-50).reverse(),
    hakAkses: readSheetRows_(ss, SHEETS.HAK_AKSES)
  };
}

function syncVehicleByBody_(ss, noBody, newKm, newStatus) {
  var sh = ss.getSheetByName(SHEETS.MASTER_KENDARAAN);
  if (!sh || sh.getLastRow() <= 1) return null;
  var vals = sh.getDataRange().getValues();
  for (var i = 1; i < vals.length; i++) {
    if (String(vals[i][2]).toUpperCase() === String(noBody).toUpperCase()) {
      var rowNum = i + 1;
      if (newKm && Number(newKm) > Number(vals[i][7] || 0)) {
        sh.getRange(rowNum, 8).setValue(Number(newKm));
      }
      if (newStatus) {
        sh.getRange(rowNum, 9).setValue(newStatus);
      }
      return { noPolisi: String(vals[i][1] || ''), rowNum: rowNum };
    }
  }
  return null;
}

function addPerbaikan(form) {
  var ss = getDb_();
  var sh = ss.getSheetByName(SHEETS.DATA_PERBAIKAN);
  var r = findNextEmptyRow_(sh, 1);
  var id = nextId_(sh, 'PRB', 4);
  var status = form.status || 'PROSES';
  var tglSelesai = status === 'SELESAI' ? fmtDate_() : '';
  var formulaTotal = '=IF(AND(J' + r + '="",K' + r + '=""),"",N(J' + r + ')+N(K' + r + '))';

  sh.getRange(r, 1, 1, 16).setValues([[
    id, form.tanggalMasuk || fmtDate_(), form.noBody, Number(form.kmKendaraan || 0),
    form.jenisPerbaikan, form.keluhan, form.kerusakan, form.tindakan, form.namaBengkel,
    Number(form.biayaSparepart || 0), Number(form.biayaJasa || 0), formulaTotal,
    tglSelesai, status, form.linkDokumentasi || '', form.keterangan || ''
  ]]);

  syncVehicleByBody_(ss, form.noBody, form.kmKendaraan, status === 'PROSES' ? 'PERBAIKAN' : null);
  logActivity_('TAMBAH PERBAIKAN', 'DATA_PERBAIKAN', id, 'Unit ' + form.noBody + ' (' + status + ')');
  return { ok: true, id: id };
}

function updateStatusPerbaikan(idPerbaikan) {
  var ss = getDb_();
  var sh = ss.getSheetByName(SHEETS.DATA_PERBAIKAN);
  var vals = sh.getDataRange().getValues();
  for (var i = 1; i < vals.length; i++) {
    if (String(vals[i][0]) === String(idPerbaikan)) {
      var r = i + 1;
      sh.getRange(r, 13, 1, 2).setValues([[fmtDate_(), 'SELESAI']]);
      syncVehicleByBody_(ss, vals[i][2], null, 'AKTIF');
      logActivity_('SELESAIKAN PERBAIKAN', 'DATA_PERBAIKAN', idPerbaikan, 'Unit ' + vals[i][2] + ' kembali AKTIF');
      return { ok: true };
    }
  }
  throw new Error('ID Perbaikan tidak ditemukan: ' + idPerbaikan);
}

function addKendaraan(form) {
  var ss = getDb_();
  var sh = ss.getSheetByName(SHEETS.MASTER_KENDARAAN);
  var r = findNextEmptyRow_(sh, 1);
  var id = nextId_(sh, 'KND', 3);
  sh.getRange(r, 1, 1, 14).setValues([[
    id, String(form.noPolisi || '').toUpperCase(), String(form.noBody || '').toUpperCase(),
    form.merk, form.tipe, form.tahun, form.noRangka, Number(form.kmTerakhir || 0),
    form.statusKendaraan || 'AKTIF', fmtDate_(),
    form.noMesin || '', form.masaBerlakuStnk || '', form.masaBerlakuKir || '', form.masaBerlakuKp || ''
  ]]);
  logActivity_('TAMBAH ARMADA', 'MASTER_KENDARAAN', id, form.noBody);
  return { ok: true, id: id };
}

function updateKendaraan(form) {
  var ss = getDb_();
  var sh = ss.getSheetByName(SHEETS.MASTER_KENDARAAN);
  var vals = sh.getDataRange().getValues();
  for (var i = 1; i < vals.length; i++) {
    if (String(vals[i][0]) === String(form.idKendaraan)) {
      var r = i + 1;
      var oldBody = String(vals[i][2] || '');
      var newBody = String(form.noBody || oldBody).toUpperCase();
      sh.getRange(r, 2, 1, 13).setValues([[
        String(form.noPolisi || vals[i][1]).toUpperCase(),
        newBody,
        form.merk != null ? form.merk : vals[i][3],
        form.tipe != null ? form.tipe : vals[i][4],
        form.tahun != null ? form.tahun : vals[i][5],
        form.noRangka != null ? form.noRangka : vals[i][6],
        Number(form.kmTerakhir != null ? form.kmTerakhir : vals[i][7] || 0),
        form.statusKendaraan || vals[i][8] || 'AKTIF',
        vals[i][9] || fmtDate_(),
        form.noMesin != null ? form.noMesin : (vals[i][10] || ''),
        form.masaBerlakuStnk != null ? form.masaBerlakuStnk : (vals[i][11] || ''),
        form.masaBerlakuKir != null ? form.masaBerlakuKir : (vals[i][12] || ''),
        form.masaBerlakuKp != null ? form.masaBerlakuKp : (vals[i][13] || '')
      ]]);
      if (oldBody && newBody && oldBody.toUpperCase() !== newBody) {
        var shPrb = ss.getSheetByName(SHEETS.DATA_PERBAIKAN);
        if (shPrb && shPrb.getLastRow() > 1) {
          var pVals = shPrb.getRange(2, 3, shPrb.getLastRow() - 1, 1).getValues();
          for (var p = 0; p < pVals.length; p++) {
            if (String(pVals[p][0]).toUpperCase() === oldBody.toUpperCase()) {
              shPrb.getRange(p + 2, 3).setValue(newBody);
            }
          }
        }
      }
      logActivity_('EDIT ARMADA', 'MASTER_KENDARAAN', form.idKendaraan, newBody);
      return { ok: true };
    }
  }
  throw new Error('Kendaraan tidak ditemukan: ' + form.idKendaraan);
}

function deleteKendaraan(idKendaraan) {
  var ss = getDb_();
  var sh = ss.getSheetByName(SHEETS.MASTER_KENDARAAN);
  var vals = sh.getDataRange().getValues();
  for (var i = vals.length - 1; i >= 1; i--) {
    if (String(vals[i][0]) === String(idKendaraan)) {
      var noBody = String(vals[i][2] || '');
      sh.deleteRow(i + 1);
      logActivity_('HAPUS ARMADA', 'MASTER_KENDARAAN', idKendaraan, 'Hapus unit ' + noBody);
      return { ok: true };
    }
  }
  throw new Error('Kendaraan tidak ditemukan: ' + idKendaraan);
}

function updateVehicleStatus(idKendaraan, newStatus) {
  var ss = getDb_();
  var sh = ss.getSheetByName(SHEETS.MASTER_KENDARAAN);
  var vals = sh.getDataRange().getValues();
  for (var i = 1; i < vals.length; i++) {
    if (String(vals[i][0]) === String(idKendaraan)) {
      sh.getRange(i + 1, 9).setValue(newStatus);
      logActivity_('UBAH STATUS ARMADA', 'MASTER_KENDARAAN', idKendaraan, 'Status -> ' + newStatus);
      return { ok: true };
    }
  }
  throw new Error('Kendaraan tidak ditemukan.');
}

function ensureSupirHeaders_(sh) {
  var extra = ['TGL_LAHIR','MULAI_BEKERJA','FOTO_SIM','FOTO_KTP','FOTO_PROFIL'];
  if (sh.getLastColumn() < 14) {
    sh.getRange(1, 10, 1, 5).setValues([extra]);
  }
}

function addSupir(form) {
  var ss = getDb_();
  var sh = ss.getSheetByName(SHEETS.MASTER_SUPIR);
  ensureSupirHeaders_(sh);
  var r = findNextEmptyRow_(sh, 1);
  var id = nextId_(sh, 'SPR', 3);
  sh.getRange(r, 1, 1, 14).setValues([[
    id, form.namaSupir, form.noHp, form.noSim, form.jenisSim,
    form.masaBerlakuSim, form.alamat, form.statusSupir || 'AKTIF', fmtDate_(),
    form.tanggalLahir || '', form.mulaiBekerja || '', form.fotoSim || '', form.fotoKtp || '', form.fotoProfil || ''
  ]]);
  logActivity_('TAMBAH SUPIR', 'MASTER_SUPIR', id, form.namaSupir);
  return { ok: true, id: id };
}

function updateSupir(form) {
  var ss = getDb_();
  var sh = ss.getSheetByName(SHEETS.MASTER_SUPIR);
  ensureSupirHeaders_(sh);
  var vals = sh.getDataRange().getValues();
  for (var i = 1; i < vals.length; i++) {
    if (String(vals[i][0]) === String(form.idSupir)) {
      var r = i + 1;
      sh.getRange(r, 2, 1, 7).setValues([[
        form.namaSupir != null ? form.namaSupir : vals[i][1],
        form.noHp != null ? form.noHp : vals[i][2],
        form.noSim != null ? form.noSim : vals[i][3],
        form.jenisSim != null ? form.jenisSim : vals[i][4],
        form.masaBerlakuSim != null ? form.masaBerlakuSim : vals[i][5],
        form.alamat != null ? form.alamat : vals[i][6],
        form.statusSupir || vals[i][7] || 'AKTIF'
      ]]);
      sh.getRange(r, 10, 1, 5).setValues([[
        form.tanggalLahir != null ? form.tanggalLahir : (vals[i][9] || ''),
        form.mulaiBekerja != null ? form.mulaiBekerja : (vals[i][10] || ''),
        form.fotoSim != null ? form.fotoSim : (vals[i][11] || ''),
        form.fotoKtp != null ? form.fotoKtp : (vals[i][12] || ''),
        form.fotoProfil != null ? form.fotoProfil : (vals[i][13] || '')
      ]]);
      logActivity_('EDIT SUPIR', 'MASTER_SUPIR', form.idSupir, form.namaSupir || vals[i][1]);
      return { ok: true };
    }
  }
  throw new Error('Supir tidak ditemukan: ' + form.idSupir);
}

function deleteSupir(idSupir) {
  var ss = getDb_();
  var sh = ss.getSheetByName(SHEETS.MASTER_SUPIR);
  var vals = sh.getDataRange().getValues();
  for (var i = vals.length - 1; i >= 1; i--) {
    if (String(vals[i][0]) === String(idSupir)) {
      var nm = String(vals[i][1] || '');
      sh.deleteRow(i + 1);
      logActivity_('HAPUS SUPIR', 'MASTER_SUPIR', idSupir, 'Hapus supir ' + nm);
      return { ok: true };
    }
  }
  throw new Error('Supir tidak ditemukan: ' + idSupir);
}

function updateSupirStatus(idSupir, newStatus) {
  var ss = getDb_();
  var sh = ss.getSheetByName(SHEETS.MASTER_SUPIR);
  var vals = sh.getDataRange().getValues();
  for (var i = 1; i < vals.length; i++) {
    if (String(vals[i][0]) === String(idSupir)) {
      sh.getRange(i + 1, 8).setValue(newStatus);
      logActivity_('UBAH STATUS SUPIR', 'MASTER_SUPIR', idSupir, 'Status -> ' + newStatus);
      return { ok: true };
    }
  }
  throw new Error('Supir tidak ditemukan.');
}

function addKecelakaan(form) {
  var ss = getDb_();
  var sh = ss.getSheetByName(SHEETS.DATA_KECELAKAAN);
  var r = findNextEmptyRow_(sh, 1);
  var id = nextId_(sh, 'KCL', 4);
  sh.getRange(r, 1, 1, 13).setValues([[
    id, form.tanggalKejadian || fmtDate_(), form.noBody, form.namaSupir,
    form.lokasiKejadian, form.kronologiKejadian, form.jenisKecelakaan,
    form.kerusakanKendaraan, form.kerusakanPihakKetiga, Number(form.estimasiBiaya || 0),
    form.statusInvestigasi || 'MENUNGGU INVESTIGASI', form.linkDokumentasi || '', form.keterangan || ''
  ]]);
  logActivity_('LAPOR KECELAKAAN', 'DATA_KECELAKAAN', id, form.noBody + ' - ' + form.lokasiKejadian);
  return { ok: true, id: id };
}

function addInvestigasi(form) {
  var ss = getDb_();
  var sh = ss.getSheetByName(SHEETS.INVESTIGASI);
  var r = findNextEmptyRow_(sh, 1);
  var id = nextId_(sh, 'INV', 4);
  sh.getRange(r, 1, 1, 12).setValues([[
    id, form.idKecelakaan, form.tanggalInvestigasi || fmtDate_(), form.petugasInvestigasi,
    form.faktaKejadian, form.buktiPendukung, form.keteranganSupir, form.keteranganSaksi,
    form.hasilInvestigasi, form.faktorPenyebab, form.rekomendasi, form.linkDokumen || ''
  ]]);
  var shKcl = ss.getSheetByName(SHEETS.DATA_KECELAKAAN);
  var kVals = shKcl.getDataRange().getValues();
  for (var i = 1; i < kVals.length; i++) {
    if (String(kVals[i][0]) === String(form.idKecelakaan)) {
      shKcl.getRange(i + 1, 11).setValue('SELESAI INVESTIGASI');
      break;
    }
  }
  logActivity_('TAMBAH INVESTIGASI', 'INVESTIGASI', id, form.idKecelakaan);
  return { ok: true, id: id };
}

function addTanggungJawab(form) {
  var ss = getDb_();
  var sh = ss.getSheetByName(SHEETS.TANGGUNG_JAWAB);
  var r = findNextEmptyRow_(sh, 1);
  var id = nextId_(sh, 'TJ', 4);
  sh.getRange(r, 1, 1, 12).setValues([[
    id, form.idKecelakaan, form.idSupir, form.tanggalKeputusan || fmtDate_(),
    form.hasilPenetapan, form.pihakBertanggungJawab, Number(form.persentaseTanggungJawab || 0),
    Number(form.nilaiTanggungJawab || 0), form.alasanPenetapan, form.statusKesepakatan,
    form.linkBeritaAcara || '', form.keterangan || ''
  ]]);
  logActivity_('TETAPKAN TANGGUNG JAWAB', 'TANGGUNG_JAWAB', id, form.idKecelakaan);
  return { ok: true, id: id };
}

function addPembayaran(form) {
  var ss = getDb_();
  var shTj = ss.getSheetByName(SHEETS.TANGGUNG_JAWAB);
  var shByr = ss.getSheetByName(SHEETS.PEMBAYARAN);
  var tjVals = shTj.getDataRange().getValues();
  var nilaiTj = 0;
  for (var i = 1; i < tjVals.length; i++) {
    if (String(tjVals[i][0]) === String(form.idTanggungJawab)) {
      nilaiTj = Number(tjVals[i][7] || 0);
      break;
    }
  }
  var byrVals = shByr.getDataRange().getValues();
  var prevPaid = 0;
  for (var j = 1; j < byrVals.length; j++) {
    if (String(byrVals[j][1]) === String(form.idTanggungJawab)) {
      prevPaid += Number(byrVals[j][3] || 0);
    }
  }
  var jumlah = Number(form.jumlahPembayaran || 0);
  var sisa = Math.max(0, nilaiTj - (prevPaid + jumlah));
  var r = findNextEmptyRow_(shByr, 1);
  var id = nextId_(shByr, 'BYR', 4);
  shByr.getRange(r, 1, 1, 9).setValues([[
    id, form.idTanggungJawab, form.tanggalPembayaran || fmtDate_(), jumlah,
    form.metodePembayaran, form.buktiPembayaran || '', form.penerimaPembayaran || '',
    sisa, form.keterangan || ''
  ]]);
  logActivity_('PEMBAYARAN TJ', 'PEMBAYARAN', id, form.idTanggungJawab + ' Sisa Rp ' + sisa);
  return { ok: true, id: id, sisaTanggungan: sisa };
}

function addInspeksiMobil(form) {
  var ss = getDb_();
  var sh = ss.getSheetByName(SHEETS.INSPEKSI_MOBIL);
  var r = findNextEmptyRow_(sh, 1);
  var id = nextId_(sh, 'INM', 4);
  var aspek = form.aspek || [];
  var adaMasalah = aspek.some(function(a){ return a === 'PERLU PERBAIKAN'; });
  var hasil = adaMasalah ? 'PERLU TINDAK LANJUT' : 'LAIK OPERASIONAL';
  var vInfo = syncVehicleByBody_(ss, form.noBody, form.kmKendaraan, adaMasalah ? 'PERBAIKAN' : null);
  var noPolisi = vInfo ? vInfo.noPolisi : '-';

  var row = [id, form.tanggal || fmtDate_(), form.mingguKe, form.noBody, noPolisi, Number(form.kmKendaraan || 0)]
    .concat(aspek.slice(0, 9))
    .concat([hasil, form.petugas || getCurrentUser_().name, form.keterangan || '']);
  sh.getRange(r, 1, 1, row.length).setValues([row]);
  logActivity_('INSPEKSI MOBIL', 'INSPEKSI_MOBIL', id, form.noBody + ' -> ' + hasil);
  return { ok: true, id: id, hasilAkhir: hasil };
}

function addInspeksiPengemudi(form) {
  var ss = getDb_();
  var sh = ss.getSheetByName(SHEETS.INSPEKSI_PENGEMUDI);
  var r = findNextEmptyRow_(sh, 1);
  var id = nextId_(sh, 'INP', 4);
  var params = form.parameter || [];
  var skor = params.filter(function(p){ return p === 'YA'; }).length;
  var status = skor === 18 ? 'SIAP OPERASIONAL' : (skor >= 15 ? 'CATATAN RINGAN' : 'PERLU PEMERIKSAAN');

  var row = [id, form.tanggal || fmtDate_(), form.idSupir, form.namaSupir]
    .concat(params.slice(0, 18))
    .concat([skor, status, form.petugas || getCurrentUser_().name, form.keterangan || '']);
  sh.getRange(r, 1, 1, row.length).setValues([row]);
  logActivity_('INSPEKSI PENGEMUDI', 'INSPEKSI_PENGEMUDI', id, form.namaSupir + ' (' + skor + '/18)');
  return { ok: true, id: id, totalSkor: skor, statusKelaikan: status };
}

function addEvaluasiPengemudi(form) {
  var ss = getDb_();
  var sh = ss.getSheetByName(SHEETS.EVALUASI_PENGEMUDI);
  var r = findNextEmptyRow_(sh, 1);
  var id = nextId_(sh, 'EVP', 4);
  var params = form.parameter || [];
  var skor = params.filter(function(p){ return p === 'YA'; }).length;
  var persen = Math.round((skor / 31) * 100);
  var kategori = persen >= 90 ? 'SANGAT BAIK' : (persen >= 75 ? 'BAIK' : 'PERLU PEMBINAAN');

  var row = [id, form.tanggal || fmtDate_(), form.idSupir, form.namaSupir]
    .concat(params.slice(0, 31))
    .concat([skor, persen, kategori, form.evaluator || getCurrentUser_().name, form.keterangan || '']);
  sh.getRange(r, 1, 1, row.length).setValues([row]);
  logActivity_('EVALUASI PENGEMUDI', 'EVALUASI_PENGEMUDI', id, form.namaSupir + ' (' + persen + '% - ' + kategori + ')');
  return { ok: true, id: id, totalSkor: skor, persentase: persen, kategori: kategori };
}

function saveAccessControl(entry) {
  var ss = getDb_();
  var sh = ss.getSheetByName(SHEETS.HAK_AKSES) || ss.insertSheet(SHEETS.HAK_AKSES);
  if (sh.getLastRow() === 0) {
    sh.getRange(1, 1, 1, 6).setValues([['EMAIL','NAMA','ROLE','ALLOWED_TABS','STATUS','UPDATED_AT']]);
  }
  var matchKey = String(entry.previousEmail || entry.email || '').trim().toLowerCase();
  var allowedStr = Array.isArray(entry.allowedTabs)
    ? entry.allowedTabs.join(',')
    : String(entry.allowedTabs || 'ALL');
  var rowVals = [[
    String(entry.email || '').trim().toLowerCase(),
    entry.nama,
    entry.role,
    allowedStr,
    entry.status || 'AKTIF',
    fmtDateTime_()
  ]];

  var targetRow = -1;
  if (sh.getLastRow() > 1 && matchKey) {
    var existing = sh.getRange(2, 1, sh.getLastRow() - 1, 1).getValues();
    for (var i = 0; i < existing.length; i++) {
      if (String(existing[i][0] || '').trim().toLowerCase() === matchKey) {
        targetRow = i + 2;
        break;
      }
    }
  }
  if (targetRow === -1) {
    targetRow = findNextEmptyRow_(sh, 1);
  }
  sh.getRange(targetRow, 1, 1, 6).setValues(rowVals);
  logActivity_('UBAH HAK AKSES', 'HAK_AKSES', entry.email, entry.role);
  return { ok: true };
}

function deleteAccessControl(email) {
  var ss = getDb_();
  var sh = ss.getSheetByName(SHEETS.HAK_AKSES);
  if (!sh || sh.getLastRow() <= 1) return { ok: true };
  var target = String(email || '').trim().toLowerCase();
  var existing = sh.getRange(2, 1, sh.getLastRow() - 1, 1).getValues();
  for (var i = existing.length - 1; i >= 0; i--) {
    if (String(existing[i][0] || '').trim().toLowerCase() === target) {
      sh.deleteRow(i + 2);
      logActivity_('HAPUS HAK AKSES', 'HAK_AKSES', email, 'Akun dihapus');
      return { ok: true };
    }
  }
  return { ok: true };
}

function exportBackupJson() {
  var ss = getDb_();
  var tabs = [
    SHEETS.MASTER_KENDARAAN, SHEETS.MASTER_SUPIR, SHEETS.DATA_PERBAIKAN,
    SHEETS.DATA_KECELAKAAN, SHEETS.INVESTIGASI, SHEETS.TANGGUNG_JAWAB,
    SHEETS.PEMBAYARAN, SHEETS.INSPEKSI_MOBIL, SHEETS.INSPEKSI_PENGEMUDI,
    SHEETS.EVALUASI_PENGEMUDI, SHEETS.HAK_AKSES
  ];
  var out = { exportedAt: fmtDateTime_(), spreadsheetId: ss.getId(), tabs: {} };
  tabs.forEach(function(t){ out.tabs[t] = readSheetRows_(ss, t); });
  return JSON.stringify(out, null, 2);
}

function importBackupJson(jsonStr) {
  var ss = getDb_();
  var parsed = JSON.parse(jsonStr);
  var tabs = parsed.tabs || {};
  Object.keys(tabs).forEach(function(name) {
    var sh = ss.getSheetByName(name);
    var rows = tabs[name];
    if (!sh || !Array.isArray(rows)) return;
    if (sh.getLastRow() > 1) sh.getRange(2, 1, sh.getLastRow() - 1, sh.getLastColumn()).clearContent();
    if (rows.length > 0) sh.getRange(2, 1, rows.length, rows[0].length).setValues(rows);
  });
  logActivity_('RESTORE BACKUP', 'SISTEM', 'BACKUP', 'Restore database JSON berhasil');
  return { ok: true };
}
`;
}

export function generateIndexHtml(): string {
  const aspekJson = JSON.stringify(INSPEKSI_MOBIL_ASPEK);
  const inpJson = JSON.stringify(INSPEKSI_PENGEMUDI_PARAMS);
  const evpJson = JSON.stringify(EVALUASI_PENGEMUDI_PARAMS);

  return `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Portal Maintenance KPM Trans</title>
  <script src="https://cdn.tailwindcss.com"></script>
  <link href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;600&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap" rel="stylesheet" />
  <style>
    body { font-family: 'Plus Jakarta Sans', sans-serif; background: #F4F7FB; color: #0F172A; }
    .mono { font-family: 'JetBrains Mono', monospace; font-variant-numeric: tabular-nums; }
    .tab-active { background: #00338D; color: #FFFFFF; }
  </style>
</head>
<body class="min-h-screen">
  <header class="sticky top-0 z-30 shadow-sm">
    <div class="bg-[#00338D] text-white px-4 py-3">
      <div class="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 class="text-lg font-extrabold tracking-tight">Portal Maintenance KPM Trans</h1>
          <p id="syncStatus" class="text-xs text-blue-100 mono">Menghubungkan ke Google Sheets...</p>
        </div>
        <div class="flex items-center gap-2">
          <a id="sheetLink" href="#" target="_blank" class="px-3 py-1.5 text-xs font-semibold bg-white/10 hover:bg-white/20 rounded-lg border border-white/20">Buka Spreadsheet</a>
          <button onclick="loadData()" class="px-3 py-1.5 text-xs font-semibold bg-white text-[#00338D] hover:bg-blue-50 rounded-lg">Refresh</button>
        </div>
      </div>
    </div>
    <nav id="navTabs" class="bg-white text-slate-700 border-b border-slate-200 overflow-x-auto">
      <div class="max-w-7xl mx-auto px-4 py-2 flex items-center gap-1.5 whitespace-nowrap text-xs font-semibold"></div>
    </nav>
  </header>

  <main id="appContent" class="max-w-7xl mx-auto px-4 py-6"></main>
  <div id="toast" class="fixed bottom-4 right-4 z-50 hidden px-4 py-3 rounded-lg text-sm font-semibold text-white shadow-lg"></div>

  <script>
    const ASPEK_MOBIL = ${aspekJson};
    const PARAM_PENGEMUDI = ${inpJson};
    const PARAM_EVALUASI = ${evpJson};
    const TABS = [
      ['dashboard','Dashboard'],
      ['perbaikan','Perbaikan'],
      ['inspeksi_mobil','Inspeksi Mobil (9)'],
      ['inspeksi_pengemudi','Inspeksi Pengemudi (18)'],
      ['evaluasi_pengemudi','Evaluasi Pengemudi (31)'],
      ['master_armada','Master Armada'],
      ['master_supir','Master Supir'],
      ['kecelakaan','Kecelakaan & TJ'],
      ['log_aktivitas','Log Aktivitas'],
      ['hak_akses','Hak Akses'],
      ['backup','Backup & Sync']
    ];
    let STATE = null;
    let ACTIVE_TAB = 'dashboard';

    function rp(n){ return 'Rp ' + Number(n || 0).toLocaleString('id-ID'); }
    function esc(s){ return String(s || '').replace(/[&<>"']/g, m => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m])); }
    function toast(msg, ok = true){
      const el = document.getElementById('toast');
      el.textContent = msg;
      el.className = 'fixed bottom-4 right-4 z-50 px-4 py-3 rounded-lg text-sm font-semibold text-white shadow-lg ' + (ok ? 'bg-emerald-600' : 'bg-red-600');
      setTimeout(() => el.classList.add('hidden'), 3500);
    }

    function renderNav(){
      const wrap = document.querySelector('#navTabs > div');
      wrap.innerHTML = TABS.map(([id, label]) =>
        '<button onclick="switchTab(\\''+id+'\\')" class="px-3 py-1.5 rounded-md transition ' +
        (ACTIVE_TAB === id ? 'tab-active' : 'hover:bg-slate-100 text-slate-600') + '">' + label + '</button>'
      ).join('');
    }

    function switchTab(id){ ACTIVE_TAB = id; renderNav(); renderView(); }

    function loadData(){
      document.getElementById('syncStatus').textContent = 'Menyinkronkan data...';
      google.script.run.withSuccessHandler(function(data){
        STATE = data;
        document.getElementById('syncStatus').textContent = 'Tersinkron Live: ' + data.syncedAt + ' WIB · ' + data.spreadsheetName;
        document.getElementById('sheetLink').href = data.spreadsheetUrl;
        renderNav();
        renderView();
      }).withFailureHandler(function(err){
        document.getElementById('syncStatus').textContent = 'Gagal sinkron: ' + (err.message || err);
        toast(err.message || 'Gagal memuat data', false);
      }).getPortalData();
    }

    function kpiCard(title, val, sub){
      return '<div class="bg-white border border-slate-200 rounded-xl p-4">' +
        '<p class="text-xs font-semibold text-slate-500">' + title + '</p>' +
        '<p class="text-2xl font-extrabold text-slate-900 mt-1 mono">' + val + '</p>' +
        '<p class="text-xs text-slate-500 mt-1">' + sub + '</p></div>';
    }

    function vehicleOptions(){
      return (STATE.kendaraan || []).map(v => '<option value="'+esc(v[2])+'">'+esc(v[2])+' — '+esc(v[1])+' ('+esc(v[8])+')</option>').join('');
    }
    function driverOptions(valIdx = 0){
      return (STATE.supir || []).map(s => '<option value="'+esc(s[valIdx])+'">'+esc(s[0])+' — '+esc(s[1])+'</option>').join('');
    }

    function renderView(){
      const root = document.getElementById('appContent');
      if (!STATE){ root.innerHTML = '<p class="text-sm text-slate-500">Memuat data Google Sheets...</p>'; return; }

      if (ACTIVE_TAB === 'dashboard') {
        const totalArmada = STATE.kendaraan.length;
        const aktif = STATE.kendaraan.filter(r => r[8] === 'AKTIF').length;
        const perbaikan = STATE.kendaraan.filter(r => r[8] === 'PERBAIKAN').length;
        const totalBiaya = STATE.perbaikan.reduce((s, r) => s + Number(String(r[11]||'0').replace(/[^0-9]/g,'')), 0);
        root.innerHTML =
          '<div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">' +
            kpiCard('Total Armada', totalArmada, aktif + ' Aktif · ' + perbaikan + ' Perbaikan') +
            kpiCard('Total Supir', STATE.supir.length, 'Data Master Supir') +
            kpiCard('Total Biaya Perbaikan', rp(totalBiaya), STATE.perbaikan.length + ' riwayat perbaikan') +
            kpiCard('Inspeksi & Kecelakaan', STATE.inspeksiMobil.length + ' / ' + STATE.kecelakaan.length, 'Inspeksi Mobil / Kecelakaan') +
          '</div>' +
          '<div class="bg-white border border-slate-200 rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">' +
            '<div><h2 class="text-base font-bold text-[#00338D]">Portal Maintenance KPM Trans Aktif</h2>' +
            '<p class="text-xs text-slate-600 mt-1">Sinkron dua arah otomatis dengan <strong>' + esc(STATE.spreadsheetName) + '</strong> setiap 60 detik.</p></div>' +
            '<button onclick="doSetup()" class="px-4 py-2 bg-[#00338D] text-white text-xs font-semibold rounded-lg">Verifikasi / Setup 13 Tab</button>' +
          '</div>';
      } else if (ACTIVE_TAB === 'perbaikan') {
        root.innerHTML =
          '<form onsubmit="submitPerbaikan(event)" class="bg-white border border-slate-200 rounded-xl p-5 mb-6 grid grid-cols-1 md:grid-cols-4 gap-3 text-xs">' +
            '<div class="md:col-span-4 font-bold text-sm text-[#00338D]">Input Perbaikan Armada</div>' +
            '<select name="noBody" required class="border rounded-lg px-3 py-2">' + vehicleOptions() + '</select>' +
            '<input name="kmKendaraan" type="number" placeholder="KM Kendaraan" required class="border rounded-lg px-3 py-2" />' +
            '<input name="jenisPerbaikan" placeholder="Jenis Perbaikan" required class="border rounded-lg px-3 py-2" />' +
            '<input name="namaBengkel" placeholder="Nama Bengkel" required class="border rounded-lg px-3 py-2" />' +
            '<input name="keluhan" placeholder="Keluhan" required class="border rounded-lg px-3 py-2 md:col-span-2" />' +
            '<input name="kerusakan" placeholder="Kerusakan" required class="border rounded-lg px-3 py-2" />' +
            '<input name="tindakan" placeholder="Tindakan" required class="border rounded-lg px-3 py-2" />' +
            '<input name="biayaSparepart" type="number" value="0" placeholder="Biaya Sparepart" class="border rounded-lg px-3 py-2" />' +
            '<input name="biayaJasa" type="number" value="0" placeholder="Biaya Jasa" class="border rounded-lg px-3 py-2" />' +
            '<select name="status" class="border rounded-lg px-3 py-2"><option value="PROSES">PROSES</option><option value="SELESAI">SELESAI</option></select>' +
            '<button type="submit" class="bg-[#00338D] text-white font-semibold rounded-lg px-4 py-2">Simpan Perbaikan</button>' +
          '</form>' +
          renderTable('Riwayat Perbaikan', ['ID','Tanggal','Unit','Jenis','Bengkel','Total','Status','Aksi'],
            STATE.perbaikan.slice().reverse().map(r => [r[0],r[1],r[2],r[4],r[8],r[11],r[13],
              r[13] !== 'SELESAI' ? '<button onclick="completeRepair(\\''+esc(r[0])+'\\')" class="px-2.5 py-1 bg-emerald-600 text-white rounded text-xs font-semibold">Selesai</button>' : '—'
            ]));
      } else if (ACTIVE_TAB === 'inspeksi_mobil') {
        root.innerHTML =
          '<form onsubmit="submitInspeksiMobil(event)" class="bg-white border border-slate-200 rounded-xl p-5 mb-6 space-y-4 text-xs">' +
            '<div class="font-bold text-sm text-[#00338D]">Inspeksi Mobil (9 Aspek — Minggu 1–5)</div>' +
            '<div class="grid grid-cols-1 md:grid-cols-4 gap-3">' +
              '<select name="mingguKe" class="border rounded-lg px-3 py-2"><option>Minggu 1</option><option>Minggu 2</option><option>Minggu 3</option><option>Minggu 4</option><option>Minggu 5</option></select>' +
              '<select name="noBody" required class="border rounded-lg px-3 py-2">' + vehicleOptions() + '</select>' +
              '<input name="kmKendaraan" type="number" placeholder="KM Kendaraan" required class="border rounded-lg px-3 py-2" />' +
              '<input name="petugas" placeholder="Petugas" class="border rounded-lg px-3 py-2" />' +
            '</div>' +
            '<div class="grid grid-cols-1 md:grid-cols-3 gap-2">' +
              ASPEK_MOBIL.map((lbl, i) => '<div class="border rounded-lg p-2.5 flex items-center justify-between gap-2"><span>'+(i+1)+'. '+esc(lbl)+'</span><select name="aspek_'+i+'" class="border rounded px-2 py-1"><option value="BAIK">BAIK</option><option value="PERLU PERBAIKAN">PERLU PERBAIKAN</option></select></div>').join('') +
            '</div>' +
            '<button type="submit" class="bg-[#00338D] text-white font-semibold rounded-lg px-4 py-2">Simpan Inspeksi Mobil</button>' +
          '</form>' +
          renderTable('Riwayat Inspeksi Mobil', ['ID','Tanggal','Minggu','Unit','No Polisi','KM','Hasil','Petugas'],
            STATE.inspeksiMobil.slice().reverse().map(r => [r[0],r[1],r[2],r[3],r[4],r[5],r[15],r[16]]));
      } else if (ACTIVE_TAB === 'inspeksi_pengemudi') {
        root.innerHTML =
          '<form onsubmit="submitInspeksiSupir(event)" class="bg-white border border-slate-200 rounded-xl p-5 mb-6 space-y-4 text-xs">' +
            '<div class="font-bold text-sm text-[#00338D]">Inspeksi Pengemudi (18 Parameter)</div>' +
            '<div class="grid grid-cols-1 md:grid-cols-3 gap-3">' +
              '<select name="idSupir" required class="border rounded-lg px-3 py-2">' + driverOptions(0) + '</select>' +
              '<input name="petugas" placeholder="Petugas" class="border rounded-lg px-3 py-2" />' +
              '<input name="keterangan" placeholder="Keterangan" class="border rounded-lg px-3 py-2" />' +
            '</div>' +
            '<div class="grid grid-cols-1 md:grid-cols-2 gap-2">' +
              PARAM_PENGEMUDI.map((lbl, i) => '<div class="border rounded-lg p-2 flex items-center justify-between gap-2"><span>'+(i+1)+'. '+esc(lbl)+'</span><select name="p_'+i+'" class="border rounded px-2 py-1"><option value="YA">YA</option><option value="TIDAK">TIDAK</option></select></div>').join('') +
            '</div>' +
            '<button type="submit" class="bg-[#00338D] text-white font-semibold rounded-lg px-4 py-2">Simpan Inspeksi Pengemudi</button>' +
          '</form>' +
          renderTable('Riwayat Inspeksi Pengemudi', ['ID','Tanggal','ID Supir','Nama Supir','Skor','Status','Petugas'],
            STATE.inspeksiPengemudi.slice().reverse().map(r => [r[0],r[1],r[2],r[3],r[22]+'/18',r[23],r[24]]));
      } else if (ACTIVE_TAB === 'evaluasi_pengemudi') {
        root.innerHTML =
          '<form onsubmit="submitEvaluasiSupir(event)" class="bg-white border border-slate-200 rounded-xl p-5 mb-6 space-y-4 text-xs">' +
            '<div class="font-bold text-sm text-[#00338D]">Evaluasi Pengemudi (31 Parameter)</div>' +
            '<div class="grid grid-cols-1 md:grid-cols-3 gap-3">' +
              '<select name="idSupir" required class="border rounded-lg px-3 py-2">' + driverOptions(0) + '</select>' +
              '<input name="evaluator" placeholder="Evaluator" class="border rounded-lg px-3 py-2" />' +
              '<input name="keterangan" placeholder="Catatan Pembinaan" class="border rounded-lg px-3 py-2" />' +
            '</div>' +
            '<div class="grid grid-cols-1 md:grid-cols-2 gap-2">' +
              PARAM_EVALUASI.map((lbl, i) => '<div class="border rounded-lg p-2 flex items-center justify-between gap-2"><span>'+(i+1)+'. '+esc(lbl)+'</span><select name="e_'+i+'" class="border rounded px-2 py-1"><option value="YA">YA</option><option value="TIDAK">TIDAK</option></select></div>').join('') +
            '</div>' +
            '<button type="submit" class="bg-[#00338D] text-white font-semibold rounded-lg px-4 py-2">Simpan Evaluasi Pengemudi</button>' +
          '</form>' +
          renderTable('Riwayat Evaluasi Pengemudi', ['ID','Tanggal','ID Supir','Nama','Skor','Persentase','Kategori'],
            STATE.evaluasiPengemudi.slice().reverse().map(r => [r[0],r[1],r[2],r[3],r[35]+'/31',r[36]+'%',r[37]]));
      } else if (ACTIVE_TAB === 'master_armada') {
        root.innerHTML =
          '<form onsubmit="submitArmada(event)" class="bg-white border border-slate-200 rounded-xl p-5 mb-6 grid grid-cols-1 md:grid-cols-4 gap-3 text-xs">' +
            '<div class="md:col-span-4 font-bold text-sm text-[#00338D]">Tambah Master Armada</div>' +
            '<input name="noBody" placeholder="No Body (KPM127)" required class="border rounded-lg px-3 py-2" />' +
            '<input name="noPolisi" placeholder="No Polisi" required class="border rounded-lg px-3 py-2" />' +
            '<input name="merk" value="Toyota" placeholder="Merk" required class="border rounded-lg px-3 py-2" />' +
            '<input name="tipe" value="HiAce Commuter" placeholder="Tipe" required class="border rounded-lg px-3 py-2" />' +
            '<input name="tahun" value="2024" placeholder="Tahun" class="border rounded-lg px-3 py-2" />' +
            '<input name="noRangka" placeholder="No Rangka" class="border rounded-lg px-3 py-2" />' +
            '<input name="noMesin" placeholder="No Mesin" class="border rounded-lg px-3 py-2" />' +
            '<input name="masaBerlakuStnk" placeholder="Masa Berlaku STNK (DD/MM/YYYY)" class="border rounded-lg px-3 py-2" />' +
            '<input name="masaBerlakuKir" placeholder="Masa Berlaku KIR (DD/MM/YYYY)" class="border rounded-lg px-3 py-2" />' +
            '<input name="masaBerlakuKp" placeholder="Masa Berlaku KP (DD/MM/YYYY)" class="border rounded-lg px-3 py-2" />' +
            '<input name="kmTerakhir" type="number" value="0" placeholder="KM Terakhir" class="border rounded-lg px-3 py-2" />' +
            '<button type="submit" class="bg-[#00338D] text-white font-semibold rounded-lg px-4 py-2">Tambah Armada</button>' +
          '</form>' +
          renderTable('Master Armada', ['ID','No Body','No Polisi','Merk/Tipe','KM','Status','Aksi'],
            STATE.kendaraan.map(v => [v[0],v[2],v[1],v[3]+' '+v[4],v[7],v[8],
              '<button onclick="toggleVehicle(\\''+esc(v[0])+'\\',\\''+(v[8]==='AKTIF'?'PERBAIKAN':'AKTIF')+'\\')" class="px-2.5 py-1 border rounded text-xs font-semibold">Set '+(v[8]==='AKTIF'?'PERBAIKAN':'AKTIF')+'</button>'
            ]));
      } else if (ACTIVE_TAB === 'master_supir') {
        root.innerHTML =
          '<form onsubmit="submitSupir(event)" class="bg-white border border-slate-200 rounded-xl p-5 mb-6 grid grid-cols-1 md:grid-cols-4 gap-3 text-xs">' +
            '<div class="md:col-span-4 font-bold text-sm text-[#00338D]">Tambah Master Supir</div>' +
            '<input name="namaSupir" placeholder="Nama Supir" required class="border rounded-lg px-3 py-2" />' +
            '<input name="noHp" placeholder="No HP" required class="border rounded-lg px-3 py-2" />' +
            '<input name="noSim" placeholder="No SIM" required class="border rounded-lg px-3 py-2" />' +
            '<input name="jenisSim" value="B1 Umum" placeholder="Jenis SIM" class="border rounded-lg px-3 py-2" />' +
            '<input name="masaBerlakuSim" value="31/12/2028" placeholder="Berlaku SIM" class="border rounded-lg px-3 py-2" />' +
            '<input name="alamat" placeholder="Alamat" class="border rounded-lg px-3 py-2 md:col-span-2" />' +
            '<button type="submit" class="bg-[#00338D] text-white font-semibold rounded-lg px-4 py-2">Tambah Supir</button>' +
          '</form>' +
          renderTable('Master Supir', ['ID','Nama','No HP','SIM','Berlaku','Status','Aksi'],
            STATE.supir.map(s => [s[0],s[1],s[2],s[3]+' ('+s[4]+')',s[5],s[7],
              '<button onclick="toggleSupir(\\''+esc(s[0])+'\\',\\''+(s[7]==='AKTIF'?'NONAKTIF':'AKTIF')+'\\')" class="px-2.5 py-1 border rounded text-xs font-semibold">Set '+(s[7]==='AKTIF'?'NONAKTIF':'AKTIF')+'</button>'
            ]));
      } else if (ACTIVE_TAB === 'kecelakaan') {
        root.innerHTML =
          '<form onsubmit="submitKecelakaan(event)" class="bg-white border border-slate-200 rounded-xl p-5 mb-6 grid grid-cols-1 md:grid-cols-4 gap-3 text-xs">' +
            '<div class="md:col-span-4 font-bold text-sm text-[#00338D]">Laporan Kecelakaan Baru</div>' +
            '<select name="noBody" required class="border rounded-lg px-3 py-2">' + vehicleOptions() + '</select>' +
            '<select name="namaSupir" required class="border rounded-lg px-3 py-2">' + driverOptions(1) + '</select>' +
            '<input name="lokasiKejadian" placeholder="Lokasi Kejadian" required class="border rounded-lg px-3 py-2" />' +
            '<input name="jenisKecelakaan" value="Tabrakan Ringan" placeholder="Jenis" class="border rounded-lg px-3 py-2" />' +
            '<input name="kerusakanKendaraan" placeholder="Kerusakan Kendaraan" required class="border rounded-lg px-3 py-2 md:col-span-2" />' +
            '<input name="estimasiBiaya" type="number" value="0" placeholder="Estimasi Biaya" class="border rounded-lg px-3 py-2" />' +
            '<button type="submit" class="bg-[#00338D] text-white font-semibold rounded-lg px-4 py-2">Simpan Kecelakaan</button>' +
          '</form>' +
          renderTable('Riwayat Kecelakaan', ['ID','Tanggal','Unit','Supir','Lokasi','Estimasi','Status'],
            STATE.kecelakaan.slice().reverse().map(k => [k[0],k[1],k[2],k[3],k[4],k[9],k[10]]));
      } else if (ACTIVE_TAB === 'log_aktivitas') {
        root.innerHTML = renderTable('30 Log Aktivitas Terbaru (USER_LOG)', ['ID','Waktu','Email','Aktivitas','Modul','ID Data','Keterangan'],
          STATE.userLog.map(l => [l[0],l[1],l[2],l[4],l[5],l[6],l[7]]));
      } else if (ACTIVE_TAB === 'hak_akses') {
        root.innerHTML =
          '<form onsubmit="submitAkses(event)" class="bg-white border border-slate-200 rounded-xl p-5 mb-6 grid grid-cols-1 md:grid-cols-4 gap-3 text-xs">' +
            '<div class="md:col-span-4 font-bold text-sm text-[#00338D]">Pengaturan Hak Akses Pengguna</div>' +
            '<input name="email" type="email" placeholder="email@kpmtrans.co.id" required class="border rounded-lg px-3 py-2" />' +
            '<input name="nama" placeholder="Nama Lengkap" required class="border rounded-lg px-3 py-2" />' +
            '<select name="role" class="border rounded-lg px-3 py-2"><option>SUPER_ADMIN</option><option>MANAGER_OPS</option><option>MEKANIK</option><option>PETUGAS_INSPEKSI</option><option>VIEWER</option></select>' +
            '<button type="submit" class="bg-[#00338D] text-white font-semibold rounded-lg px-4 py-2">Simpan Hak Akses</button>' +
          '</form>' +
          renderTable('Daftar Hak Akses', ['Email','Nama','Role','Menu','Status','Diperbarui'], STATE.hakAkses);
      } else if (ACTIVE_TAB === 'backup') {
        root.innerHTML =
          '<div class="bg-white border border-slate-200 rounded-xl p-6 space-y-4">' +
            '<h2 class="text-base font-bold text-[#00338D]">Backup &amp; Pemulihan Data Spreadsheet</h2>' +
            '<div class="flex flex-wrap gap-3">' +
              '<button onclick="doExport()" class="px-4 py-2 bg-[#00338D] text-white text-xs font-semibold rounded-lg">Export Backup JSON</button>' +
              '<button onclick="doSetup()" class="px-4 py-2 border border-[#00338D] text-[#00338D] text-xs font-semibold rounded-lg">Verifikasi / Setup 13 Tab</button>' +
            '</div>' +
            '<textarea id="backupJson" rows="8" placeholder="Tempel JSON backup di sini untuk pemulihan..." class="w-full border border-slate-300 rounded-lg p-3 text-xs mono"></textarea>' +
            '<button onclick="doRestore()" class="px-4 py-2 bg-amber-600 text-white text-xs font-semibold rounded-lg">Pulihkan Data dari JSON</button>' +
          '</div>';
      }
    }

    function renderTable(title, headers, rows){
      return '<div class="bg-white border border-slate-200 rounded-xl overflow-hidden">' +
        '<div class="px-5 py-3.5 border-b border-slate-200 font-bold text-sm text-slate-900">' + title + ' (' + rows.length + ')</div>' +
        '<div class="overflow-x-auto"><table class="w-full text-xs text-left">' +
        '<thead class="bg-slate-50 border-b border-slate-200"><tr>' + headers.map(h => '<th class="px-3 py-2.5 font-semibold text-slate-600 whitespace-nowrap">'+h+'</th>').join('') + '</tr></thead>' +
        '<tbody class="divide-y divide-slate-100">' +
        (rows.length === 0 ? '<tr><td colspan="'+headers.length+'" class="p-6 text-center text-slate-500">Belum ada data.</td></tr>' :
          rows.map(r => '<tr class="hover:bg-slate-50">' + r.map(c => '<td class="px-3 py-2.5 whitespace-nowrap">' + (c || '-') + '</td>').join('') + '</tr>').join('')) +
        '</tbody></table></div></div>';
    }

    function formToObj(e){ e.preventDefault(); return Object.fromEntries(new FormData(e.target).entries()); }
    function submitPerbaikan(e){ const f = formToObj(e); google.script.run.withSuccessHandler(() => { toast('Perbaikan tersimpan'); loadData(); }).addPerbaikan(f); }
    function completeRepair(id){ if(!confirm('Selesaikan perbaikan '+id+'?')) return; google.script.run.withSuccessHandler(() => { toast('Perbaikan selesai & armada AKTIF'); loadData(); }).updateStatusPerbaikan(id); }
    function submitArmada(e){ const f = formToObj(e); google.script.run.withSuccessHandler(() => { toast('Armada ditambahkan'); loadData(); }).addKendaraan(f); }
    function toggleVehicle(id, st){ google.script.run.withSuccessHandler(() => { toast('Status armada diperbarui'); loadData(); }).updateVehicleStatus(id, st); }
    function submitSupir(e){ const f = formToObj(e); google.script.run.withSuccessHandler(() => { toast('Supir ditambahkan'); loadData(); }).addSupir(f); }
    function toggleSupir(id, st){ google.script.run.withSuccessHandler(() => { toast('Status supir diperbarui'); loadData(); }).updateSupirStatus(id, st); }
    function submitKecelakaan(e){ const f = formToObj(e); f.kronologiKejadian = f.kerusakanKendaraan; f.kerusakanPihakKetiga = '-'; google.script.run.withSuccessHandler(() => { toast('Kecelakaan tercatat'); loadData(); }).addKecelakaan(f); }
    function submitInspeksiMobil(e){
      const f = formToObj(e);
      f.aspek = ASPEK_MOBIL.map((_, i) => f['aspek_' + i] || 'BAIK');
      google.script.run.withSuccessHandler((res) => { toast('Inspeksi tersimpan: ' + res.hasilAkhir); loadData(); }).addInspeksiMobil(f);
    }
    function submitInspeksiSupir(e){
      const f = formToObj(e);
      const drv = STATE.supir.find(s => s[0] === f.idSupir);
      f.namaSupir = drv ? drv[1] : f.idSupir;
      f.parameter = PARAM_PENGEMUDI.map((_, i) => f['p_' + i] || 'YA');
      google.script.run.withSuccessHandler((res) => { toast('Skor ' + res.totalSkor + '/18: ' + res.statusKelaikan); loadData(); }).addInspeksiPengemudi(f);
    }
    function submitEvaluasiSupir(e){
      const f = formToObj(e);
      const drv = STATE.supir.find(s => s[0] === f.idSupir);
      f.namaSupir = drv ? drv[1] : f.idSupir;
      f.parameter = PARAM_EVALUASI.map((_, i) => f['e_' + i] || 'YA');
      google.script.run.withSuccessHandler((res) => { toast('Skor ' + res.persentase + '%: ' + res.kategori); loadData(); }).addEvaluasiPengemudi(f);
    }
    function submitAkses(e){ const f = formToObj(e); f.allowedTabs = 'ALL'; google.script.run.withSuccessHandler(() => { toast('Hak akses disimpan'); loadData(); }).saveAccessControl(f); }
    function doExport(){ google.script.run.withSuccessHandler(json => { document.getElementById('backupJson').value = json; toast('Backup JSON diekspor'); }).exportBackupJson(); }
    function doRestore(){ const raw = document.getElementById('backupJson').value.trim(); if (!raw) return toast('Masukkan JSON terlebih dahulu', false); if (!confirm('Pulihkan database dari JSON?')) return; google.script.run.withSuccessHandler(() => { toast('Database dipulihkan'); loadData(); }).importBackupJson(raw); }
    function doSetup(){ google.script.run.withSuccessHandler(res => { toast(res.message); loadData(); }).setupDatabase(); }

    loadData();
    setInterval(loadData, 60000);
  </script>
</body>
</html>`;
}
