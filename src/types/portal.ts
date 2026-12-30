export type PortalTabId =
  | 'dashboard'
  | 'perbaikan'
  | 'inspeksi_mobil'
  | 'inspeksi_pengemudi'
  | 'evaluasi_pengemudi'
  | 'master_armada'
  | 'master_supir'
  | 'kecelakaan'
  | 'log_aktivitas'
  | 'hak_akses'
  | 'backup_sync';

export interface VehicleRecord {
  rowIndex: number;
  idKendaraan: string;
  noPolisi: string;
  noBody: string;
  merk: string;
  tipe: string;
  tahun: string;
  noRangka: string;
  kmTerakhir: number;
  statusKendaraan: 'AKTIF' | 'PERBAIKAN' | string;
  tanggalInput: string;
  noMesin?: string;
  masaBerlakuStnk?: string;
  masaBerlakuKir?: string;
  masaBerlakuKp?: string;
}

export interface DriverRecord {
  rowIndex: number;
  idSupir: string;
  namaSupir: string;
  noHp: string;
  noSim: string;
  jenisSim: string;
  masaBerlakuSim: string;
  alamat: string;
  statusSupir: 'AKTIF' | 'NONAKTIF' | string;
  tanggalInput: string;
  tanggalLahir?: string;
  mulaiBekerja?: string;
  fotoSim?: string;
  fotoKtp?: string;
  fotoProfil?: string;
}

export interface RepairRecord {
  rowIndex: number;
  idPerbaikan: string;
  tanggalMasuk: string;
  noBody: string;
  kmKendaraan: number;
  jenisPerbaikan: string;
  keluhan: string;
  kerusakan: string;
  tindakan: string;
  namaBengkel: string;
  biayaSparepart: number;
  biayaJasa: number;
  totalBiaya: number;
  tanggalSelesai: string;
  status: 'PROSES' | 'SELESAI' | string;
  linkDokumentasi: string;
  keterangan: string;
  createdByEmail?: string;
  createdByName?: string;
}

export interface AccidentRecord {
  rowIndex: number;
  idKecelakaan: string;
  tanggalKejadian: string;
  noBody: string;
  namaSupir: string;
  lokasiKejadian: string;
  kronologiKejadian: string;
  jenisKecelakaan: string;
  kerusakanKendaraan: string;
  kerusakanPihakKetiga: string;
  estimasiBiaya: number;
  statusInvestigasi: string;
  linkDokumentasi: string;
  keterangan: string;
  createdByEmail?: string;
  createdByName?: string;
}

export interface InvestigationRecord {
  rowIndex: number;
  idInvestigasi: string;
  idKecelakaan: string;
  tanggalInvestigasi: string;
  petugasInvestigasi: string;
  faktaKejadian: string;
  buktiPendukung: string;
  keteranganSupir: string;
  keteranganSaksi: string;
  hasilInvestigasi: string;
  faktorPenyebab: string;
  rekomendasi: string;
  linkDokumen: string;
  createdByEmail?: string;
  createdByName?: string;
}

export interface ResponsibilityRecord {
  rowIndex: number;
  idTanggungJawab: string;
  idKecelakaan: string;
  idSupir: string;
  tanggalKeputusan: string;
  hasilPenetapan: string;
  pihakBertanggungJawab: string;
  persentaseTanggungJawab: number;
  nilaiTanggungJawab: number;
  alasanPenetapan: string;
  statusKesepakatan: string;
  linkBeritaAcara: string;
  keterangan: string;
  createdByEmail?: string;
  createdByName?: string;
}

export interface PaymentRecord {
  rowIndex: number;
  idPembayaran: string;
  idTanggungJawab: string;
  tanggalPembayaran: string;
  jumlahPembayaran: number;
  metodePembayaran: string;
  buktiPembayaran: string;
  penerimaPembayaran: string;
  sisaTanggungan: number;
  keterangan: string;
  createdByEmail?: string;
  createdByName?: string;
}

export interface VehicleInspectionRecord {
  rowIndex: number;
  idInspeksi: string;
  tanggal: string;
  mingguKe: string;
  noBody: string;
  noPolisi: string;
  kmKendaraan: number;
  aspek: string[]; // 9 items: 'BAIK' | 'PERLU PERBAIKAN'
  hasilAkhir: string;
  petugas: string;
  keterangan: string;
  createdByEmail?: string;
  createdByName?: string;
}

export interface DriverInspectionRecord {
  rowIndex: number;
  idInspeksi: string;
  tanggal: string;
  idSupir: string;
  namaSupir: string;
  parameter: string[]; // 18 items: 'YA' | 'TIDAK'
  totalSkor: number;
  statusKelaikan: string;
  petugas: string;
  keterangan: string;
  createdByEmail?: string;
  createdByName?: string;
}

export interface DriverEvaluationRecord {
  rowIndex: number;
  idEvaluasi: string;
  tanggal: string;
  idSupir: string;
  namaSupir: string;
  parameter: string[]; // 31 items: 'YA' | 'TIDAK'
  totalSkor: number;
  persentase: number;
  kategori: string;
  evaluator: string;
  keterangan: string;
  createdByEmail?: string;
  createdByName?: string;
}

export interface UserLogRecord {
  rowIndex: number;
  idLog: string;
  tanggalAktivitas: string;
  emailUser: string;
  namaUser: string;
  aktivitas: string;
  modul: string;
  idData: string;
  keterangan: string;
}

export type RoleName =
  | 'SUPER_ADMIN'
  | 'MANAGER_OPS'
  | 'KEPALA_SUPIR'
  | 'MEKANIK'
  | 'PETUGAS_INSPEKSI'
  | 'SUPIR'
  | 'VIEWER';

export interface AuthUser {
  id: string;
  email: string;
  displayName: string;
  role: RoleName;
  allowedTabs: PortalTabId[];
  status: 'AKTIF' | 'NONAKTIF';
  loginAt: string;
}

export interface UserAccessRecord {
  rowIndex: number;
  email: string;
  nama: string;
  role: RoleName;
  allowedTabs: PortalTabId[];
  status: 'AKTIF' | 'NONAKTIF';
  updatedAt: string;
  hasPassword?: boolean;
}

export interface PortalData {
  spreadsheetTitle: string;
  existingSheets: string[];
  missingSheets: string[];
  kendaraan: VehicleRecord[];
  supir: DriverRecord[];
  perbaikan: RepairRecord[];
  kecelakaan: AccidentRecord[];
  investigasi: InvestigationRecord[];
  tanggungJawab: ResponsibilityRecord[];
  pembayaran: PaymentRecord[];
  inspeksiMobil: VehicleInspectionRecord[];
  inspeksiPengemudi: DriverInspectionRecord[];
  evaluasiPengemudi: DriverEvaluationRecord[];
  userLog: UserLogRecord[];
  hakAkses: UserAccessRecord[];
  lastSyncedAt: string | null;
}

export interface ConfirmRequest {
  title: string;
  description: string;
  details?: string[];
  confirmLabel?: string;
  tone?: 'primary' | 'danger';
  onConfirm: () => Promise<void>;
}

export interface ToastItem {
  id: string;
  type: 'success' | 'error' | 'info';
  title: string;
  message?: string;
}
