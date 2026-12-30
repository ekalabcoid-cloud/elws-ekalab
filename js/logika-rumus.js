/* logika-rumus.js — aturan murni ELWS yang dipakai bersama oleh server (Logika_Rumus.gs) dan peramban.
   Sumbernya hanya satu: frontend/js/logika-*.js. Berkas .gs dibuat otomatis oleh alat/bangun.js. */
var CC = CC || {};

/* ---------- peran ---------- */
CC.R = { MC: 'Marketing Cabang', MP: 'Marketing Pusat', PS: 'Penerima Sampel', RP: 'Reporting', FN: 'Finance', SA: 'Super Admin' };
CC.PERAN = [CC.R.MC, CC.R.MP, CC.R.PS, CC.R.RP, CC.R.FN, CC.R.SA];
CC.tanpaBiaya = function (peran) { return peran === CC.R.PS || peran === CC.R.RP; };

/* ---------- status pekerjaan (urut alur) ---------- */
CC.STATUS = ['Draft', 'Sampel Dikirim', 'Sampel Diterima', 'Analisis Lab', 'Draft LHU Diunggah', 'Revisi LHU',
  'Draft LHU Disetujui', 'Final LHU Terbit', 'Approved Cabang', 'Invoice Terbit', 'LHU Fisik Terkirim', 'Selesai'];
CC.urutStatus = function (s) { return CC.STATUS.indexOf(s); };

/* ---------- kategori dokumen ---------- */
/* unggah = peran yang boleh menambah · revisi = peran yang boleh mengganti dengan versi baru
   tunggal = satu rangkaian versi per order (v1, v2, …); selain itu tiap berkas punya rangkaian sendiri */
CC.KATEGORI = {
  'PO_QL': { nama: 'PO/QL', sub: '01_Dokumen_Awal', biaya: true, unggah: ['MC', 'MP', 'SA'], revisi: ['MC', 'MP', 'SA'] },
  'BA_Sampling': { nama: 'BA sampling', sub: '01_Dokumen_Awal', unggah: ['MC', 'MP', 'SA'], revisi: ['MC', 'MP', 'SA'] },
  'Data_Lapangan': { nama: 'Data lapangan', sub: '01_Dokumen_Awal', unggah: ['MC', 'MP', 'SA'], revisi: ['MC', 'MP', 'SA'] },
  'Dokumen_Pendukung': { nama: 'Pendukung', sub: '01_Dokumen_Awal', unggah: ['MC', 'MP', 'SA'], revisi: ['MC', 'MP', 'SA'] },
  'Draft LHU': { nama: 'Draft LHU', sub: '02_LHU_Reporting', unggah: [], revisi: ['RP', 'SA'], tunggal: true },
  'File Revisi Cabang': { nama: 'Koreksi cabang', sub: '02_LHU_Reporting', unggah: [], revisi: [] },
  'Final LHU': { nama: 'Final LHU', sub: '02_LHU_Reporting', unggah: [], revisi: ['RP', 'SA'], tunggal: true },
  'Invoice': { nama: 'Invoice', sub: '03_Finance_Pengiriman', biaya: true, unggah: [], revisi: ['FN', 'SA'], tunggal: true },
  'Bukti Bayar Customer': { nama: 'Bukti bayar', sub: '03_Finance_Pengiriman', biaya: true, unggah: [], revisi: ['FN', 'SA'], tunggal: true },
  'Bukti Pengiriman Fisik': { nama: 'Bukti kirim LHU', sub: '03_Finance_Pengiriman', biaya: true, unggah: [], revisi: ['FN', 'SA'], tunggal: true },
  'PO_Kontrak': { nama: 'PO kontrak', sub: '', biaya: true, unggah: ['MC', 'MP', 'SA'], revisi: ['MC', 'MP', 'SA'] },
  'Bukti Transfer Cabang': { nama: 'Bukti transfer', sub: '', biaya: true, unggah: [], revisi: ['FN', 'SA'], tunggal: true }
};
CC.bolehRevisi = function (peran, kategori) { return ((CC.KATEGORI[kategori] || {}).revisi || []).some(function (r) { return CC.R[r] === peran; }); };
CC.labelDok = function (kategori, versi) { return (CC.KATEGORI[kategori] || { nama: kategori }).nama + (versi > 1 ? ' v' + versi : ''); };
/* Susun daftar dokumen (urut unggah) menjadi rangkaian versi: [{ kini: terbaru, lama: [versi sebelumnya, terbaru dulu] }] */
CC.susunDok = function (daftar) {
  var a = [], per = {}, kat = {};
  daftar.forEach(function (d) {
    var r = per[d.ganti] || ((CC.KATEGORI[d.kategori] || {}).tunggal ? kat[d.kategori] : null);
    if (r) { r.lama.unshift(r.kini); r.kini = d; } else a.push(r = { kini: d, lama: [] });
    per[d.id] = r; kat[d.kategori] = r; d.versi = r.lama.length + 1;
  });
  return a;
};
/* Hanya jenis berkas aman; HTML/SVG/skrip ditolak agar tidak bisa dijalankan saat dibuka di peramban. */
CC.MIME = {
  pdf: 'application/pdf', jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', heic: 'image/heic',
  doc: 'application/msword', docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  xls: 'application/vnd.ms-excel', xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  csv: 'text/csv', txt: 'text/plain', zip: 'application/zip', rar: 'application/vnd.rar'
};
CC.MAKS_BERKAS = 20 * 1024 * 1024;
CC.ext = function (nama) { var m = String(nama || '').toLowerCase().match(/\.([a-z0-9]+)$/); return m ? m[1] : ''; };

/* ---------- tanggal (selalu teks yyyy-MM-dd, zona Asia/Jakarta) ---------- */
CC.tglSah = function (s) { if (!/^\d{4}-\d{2}-\d{2}$/.test(s || '')) return false; var d = new Date(s + 'T00:00:00Z'); return !isNaN(d) && d.toISOString().slice(0, 10) === s; };
CC.tambahHari = function (ymd, n) { var d = new Date(ymd + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + Number(n || 0)); return d.toISOString().slice(0, 10); };
/* Rentang cutoff: tgl (cutoff+1) bulan lalu s/d tgl cutoff bulan periode. periode = 'yyyy-MM' */
CC.rentangCutoff = function (periode, cutoff) {
  var c = Math.min(28, Math.max(1, Number(cutoff) || 25)), y = +periode.slice(0, 4), m = +periode.slice(5, 7);
  var dd = function (n) { return ('0' + n).slice(-2); };
  var sampai = y + '-' + dd(m) + '-' + dd(c), my = m === 1 ? y - 1 : y, mm = m === 1 ? 12 : m - 1;
  return { dari: CC.tambahHari(my + '-' + dd(mm) + '-' + dd(c), 1), sampai: sampai };
};
/* Periode rekonsiliasi yang sedang berjalan untuk suatu tanggal */
CC.periodeCutoff = function (ymd, cutoff) {
  if (+ymd.slice(8, 10) <= (Number(cutoff) || 25)) return ymd.slice(0, 7);
  var y = +ymd.slice(0, 4), m = +ymd.slice(5, 7) + 1; if (m > 12) { m = 1; y++; }
  return y + '-' + ('0' + m).slice(-2);
};

/* ---------- uang ---------- */
CC.num = function (v) { var n = Number(v); return isFinite(n) ? n : 0; };
CC.pph = function (dpp, persen) { return Math.round(CC.num(dpp) * CC.num(persen) / 100); };
CC.dppDariBruto = function (bruto, ppn) { return Math.round(CC.num(bruto) / (1 + CC.num(ppn) / 100)); };
CC.feeSah = function (j) { return j.Status_Approval_Fee === 'Disetujui Pusat' ? CC.num(j.Nominal_Fee) : 0; };

/* Rumus resmi PT Ekalab untuk satu order. persenCabang bawaan 60. */
CC.hitungBagi = function (o, persenCabang) {
  var pc = persenCabang === undefined || persenCabang === '' ? 60 : CC.num(persenCabang);
  var dpp = CC.num(o.dpp), pph = CC.num(o.pph), sub = CC.num(o.subcon), ops = CC.num(o.ops), fee = CC.num(o.fee);
  var np = Math.max(0, dpp - pph - sub - fee);
  var pusat = Math.round((100 - pc) * np / 100 - ops / 2);
  return { analisa: dpp - ops, dpp: dpp, pph: pph, subcon: sub, ops: ops, fee: fee, perolehan: np, pusat: pusat, cabang: np - ops + fee - pusat };
};
CC.totalBagi = function (baris, persenCabang) {
  var t = { analisa: 0, dpp: 0, pph: 0, subcon: 0, ops: 0, fee: 0, perolehan: 0, pusat: 0, cabang: 0 };
  baris.forEach(function (b) { var r = CC.hitungBagi(b, persenCabang); Object.keys(t).forEach(function (k) { t[k] += r[k]; }); });
  return t;
};
/* Angka awal rekonsiliasi dari satu order Lunas */
CC.barisDariJob = function (j) {
  return { id: j.ID_Pekerjaan, dpp: CC.num(j.Nominal_Invoice) || CC.num(j.Nilai_Kontrak), pph: CC.num(j.Nilai_PPh23), subcon: CC.num(j.Biaya_Subcon), ops: CC.num(j.Biaya_Operasional), fee: CC.feeSah(j), tgl: j.Tgl_Uang_Masuk };
};
/* Rincian disimpan ringkas agar muat di satu sel (batas 50.000 huruf) */
CC.kemasBaris = function (b) { return JSON.stringify(b.map(function (x) { return [x.id, x.dpp, x.pph, x.subcon, x.ops, x.fee, x.tgl]; })); };
CC.bukaBaris = function (s) {
  var a = []; try { a = JSON.parse(s || '[]'); } catch (e) { a = []; }
  return a.map(function (x) { return Array.isArray(x) ? { id: x[0], dpp: x[1], pph: x[2], subcon: x[3], ops: x[4], fee: x[5], tgl: x[6] } : x; });
};

/* ---------- antrean kerja per peran (badge menu, lonceng, dan filter "perlu tindakan") ---------- */
CC.perlu = {
  verifikasi: function (j) { return j.Status_Verifikasi_Pusat !== 'Terverifikasi Pusat' || j.Status_Approval_Fee === 'Menunggu Approval Pusat'; },
  kirimSampel: function (j) { return j.Status_Pekerjaan === 'Draft'; },
  terima: function (j) { return j.Status_Pekerjaan === 'Draft' || j.Status_Pekerjaan === 'Sampel Dikirim'; },
  mulaiAnalisis: function (j) { return j.Status_Pekerjaan === 'Sampel Diterima'; },
  draft: function (j) { return j.Status_Pekerjaan === 'Analisis Lab' || j.Status_Pekerjaan === 'Revisi LHU'; },
  review: function (j) { return j.Status_Pekerjaan === 'Draft LHU Diunggah'; },
  final: function (j) { return j.Status_Pekerjaan === 'Draft LHU Disetujui'; },
  setujuInvoice: function (j) { return j.Status_Pekerjaan === 'Final LHU Terbit'; },
  terbitInvoice: function (j) { return j.Status_Pekerjaan === 'Approved Cabang'; },
  bayar: function (j) { return !!j.No_Invoice && j.Status_Pembayaran_Customer !== 'Lunas'; },
  kirimFisik: function (j) { return !!j.No_Invoice && !j.Tgl_Kirim_Fisik; },
  revisiFinal: function (j) { return j.Status_Revisi_Cabang === 'Minta Revisi Final'; }
};
/* Status akhir setelah invoice terbit bergantung pada dua hal: lunas dan LHU fisik terkirim */
CC.statusFinance = function (j) {
  if (!j.No_Invoice) return j.Status_Pekerjaan;
  if (j.Tgl_Kirim_Fisik) return j.Status_Pembayaran_Customer === 'Lunas' ? 'Selesai' : 'LHU Fisik Terkirim';
  return 'Invoice Terbit';
};
CC.semuaCabang = function (u) { return u.Role !== CC.R.MC; };
