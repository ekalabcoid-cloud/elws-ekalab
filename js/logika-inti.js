/* logika-inti.js — skema tabel, sesi, pintu aksi. Murni: hanya memakai CC.env (adaptor server / demo). */
var CC = CC || {};
CC.A = CC.A || {};

/* kunci = kolom yang dipakai mencari baris · angka = kolom numerik · catat = hanya ditambah, tidak pernah dimuat utuh
   senyap = perubahan tidak membuat cache data pengguna kedaluwarsa */
CC.SKEMA = {
  Master_Kontrak: { kunci: 'ID_Kontrak', kolom: ['ID_Kontrak', 'Cabang_ID', 'Nama_Pelanggan', 'No_Kontrak_PO', 'Judul_Kontrak', 'Tgl_Mulai', 'Tgl_Selesai', 'Total_Nilai_Kontrak', 'Persen_PPh23_Default', 'Catatan', 'URL_File_Kontrak', 'Folder_ID', 'Status_Kontrak', 'Created_By', 'Created_At', 'Updated_At'], angka: ['Total_Nilai_Kontrak', 'Persen_PPh23_Default'] },
  Data_Pekerjaan: { kunci: 'ID_Pekerjaan', kolom: ['ID_Pekerjaan', 'Tanggal_Input', 'Cabang_ID', 'Nama_Pelanggan', 'No_PO_QL', 'ID_Kontrak', 'Termin_Batch', 'Jenis_Pengujian', 'Nilai_Kontrak', 'Nominal_Fee', 'Status_Approval_Fee', 'Biaya_Subcon', 'Biaya_Operasional', 'Status_Pekerjaan', 'Status_Verifikasi_Pusat', 'Catatan_Verifikasi_Pusat', 'Diverifikasi_Pusat_Oleh', 'Created_By', 'Updated_At', 'Folder_ID', 'Unggah_Terakhir', 'Unggah_Dokumen', 'Unggah_Lab', 'Unggah_Lab_Dokumen'], angka: ['Nilai_Kontrak', 'Nominal_Fee', 'Biaya_Subcon', 'Biaya_Operasional'] },
  Log_Sampel: { kunci: 'ID_Pekerjaan', kolom: ['ID_Log_Sampel', 'ID_Pekerjaan', 'Ekspedisi_Pengiriman', 'No_Resi_Sampel', 'Tgl_Kirim_Sampel', 'Tgl_Terima_Pusat', 'Kondisi_Sampel', 'Catatan_Kondisi', 'No_Registrasi_Lab', 'Tgl_Registrasi_Lab', 'Tgl_Masuk_Analisis', 'Petugas_Penerima'], angka: [] },
  Log_Reporting: { kunci: 'ID_Pekerjaan', kolom: ['ID_Log_Report', 'ID_Pekerjaan', 'Target_Draft_LHU', 'Tgl_Upload_Draft', 'URL_Draft_LHU', 'Status_Revisi_Cabang', 'Catatan_Revisi', 'URL_File_Revisi_Cabang', 'No_LHU_Final', 'Tgl_Terbit_Final', 'URL_Final_LHU', 'Analis_Reporting'], angka: [] },
  Log_Finance_Pengiriman: { kunci: 'ID_Pekerjaan', kolom: ['ID_Log_Finance', 'ID_Pekerjaan', 'Status_Approval_Invoice', 'Tgl_Approval_Cabang', 'Catatan_Approval_Cabang', 'No_Invoice', 'Tgl_Terbit_Invoice', 'URL_File_Invoice', 'Nominal_Invoice', 'Persen_PPh23', 'Nilai_PPh23', 'Status_Pembayaran_Customer', 'Tgl_Uang_Masuk', 'Nominal_Uang_Masuk', 'URL_Bukti_Bayar_Customer', 'Ekspedisi_LHU_Fisik', 'No_Resi_LHU_Fisik', 'Tgl_Kirim_Fisik', 'URL_Bukti_Pengiriman'], angka: ['Nominal_Invoice', 'Persen_PPh23', 'Nilai_PPh23', 'Nominal_Uang_Masuk'] },
  Dokumen_Pekerjaan: { kunci: 'ID_Dokumen', kolom: ['ID_Dokumen', 'ID_Pekerjaan', 'Kategori', 'Nama_File', 'File_ID', 'URL_File', 'Uploaded_By', 'Uploaded_At', 'Versi', 'Alasan_Revisi', 'Menggantikan'], angka: ['Versi'] },
  Rekonsiliasi_Bagi_Hasil: { kunci: 'ID_Rekon', kolom: ['ID_Rekon', 'Periode_Bulan_Tahun', 'Cabang_ID', 'Tgl_Cutoff_Dari', 'Tgl_Cutoff_Sampai', 'Daftar_ID_Pekerjaan', 'Total_Gross_Invoice', 'Total_Pajak_PPh23', 'Total_Subcon', 'Total_Fee', 'Total_Biaya_Operasional', 'Total_Nilai_Perolehan', 'Net_Pendapatan', 'Persentase_Bagi_Hasil', 'Nominal_Hak_Cabang', 'Nominal_Hak_Pusat', 'Rincian_Biaya_JSON', 'Rincian_Order_JSON', 'Status_Pengajuan', 'Tgl_Pengajuan', 'Diajukan_Oleh', 'Disetujui_Cabang_Oleh', 'Tgl_Persetujuan_Cabang', 'Catatan_Cabang', 'Tgl_Penyelesaian_Finance', 'Diverifikasi_Oleh', 'Catatan_Finance', 'URL_Lampiran_Breakdown', 'URL_Bukti_Transfer_Cabang'], angka: ['Total_Gross_Invoice', 'Total_Pajak_PPh23', 'Total_Subcon', 'Total_Fee', 'Total_Biaya_Operasional', 'Total_Nilai_Perolehan', 'Net_Pendapatan', 'Persentase_Bagi_Hasil', 'Nominal_Hak_Cabang', 'Nominal_Hak_Pusat'] },
  Users: { kunci: 'User_ID', kolom: ['User_ID', 'Username', 'Nama', 'Email', 'Role', 'Cabang_ID', 'Pass_Salt', 'Pass_Hash', 'Status', 'Wajib_Ganti', 'Sesi_Sejak', 'Created_At', 'Updated_At'], angka: ['Sesi_Sejak'] },
  Master_Cabang: { kunci: 'Cabang_ID', kolom: ['Cabang_ID', 'Nama_Cabang', 'Kota', 'Persen_Cabang', 'Status', 'Updated_At'], angka: ['Persen_Cabang'] },
  Pengaturan_Sistem: { kunci: 'Kunci', kolom: ['Kunci', 'Nilai', 'Keterangan'], angka: [] },
  Antrean_Notif: { kunci: 'ID', kolom: ['ID', 'Tujuan', 'Judul', 'Isi', 'Status', 'Dibuat', 'Dikirim'], angka: [], senyap: true },
  Log_Aktivitas: { kunci: 'Waktu', kolom: ['Waktu', 'Pengguna', 'Peran', 'Cabang_ID', 'Aksi', 'Objek', 'Keterangan'], angka: [], catat: true, senyap: true },
  AppConfig: { kunci: 'Kunci', kolom: ['Kunci', 'Nilai', 'Keterangan'], angka: [], senyap: true }
};
CC.SETELAN_AWAL = [
  ['NAMA_PERUSAHAAN', 'Eka Akurasi Envitama', 'Nama pada kop laporan'],
  ['TANGGAL_CUTOFF_REKON', '25', 'Tanggal cutoff rekonsiliasi (1–28)'],
  ['SLA_DRAFT_HARI', '10', 'Target Draft LHU setelah masuk analisis (hari)'],
  ['SLA_FINAL_HARI', '3', 'Target Final LHU setelah draft disetujui (hari)'],
  ['PPN_PERSEN', '11', 'Tarif PPN untuk konversi ke DPP'],
  ['NOTIF_EMAIL_AKTIF', 'TIDAK', 'Kirim email saat ada tugas baru (YA/TIDAK)']
];

/* ---------- galat & validasi ---------- */
CC.galat = function (code, message, fields) { var e = new Error(message); e.code = code; e.fields = fields || null; return e; };
CC.tolak = function (pesan, kolom) { var f = null; if (kolom) { f = {}; f[kolom] = pesan; } throw CC.galat('VALIDATION', pesan, f); };
CC.teks = function (v, maks) { return String(v === undefined || v === null ? '' : v).trim().slice(0, maks || 300); };
CC.wajib = function (p, kolom, label, maks) { var t = CC.teks(p[kolom], maks); if (!t) CC.tolak(label + ' wajib diisi.', kolom); return t; };
CC.uang = function (p, kolom, label, min) { var n = p[kolom] === '' || p[kolom] == null ? 0 : Number(p[kolom]); if (!isFinite(n) || n < 0 || n > 1e13) CC.tolak(label + ' tidak valid.', kolom); n = Math.round(n); if (min && n < min) CC.tolak(label + ' wajib diisi.', kolom); return n; };
CC.persen = function (p, kolom, label, maks) { var n = Number(p[kolom]); if (p[kolom] === '' || p[kolom] == null || !isFinite(n) || n < 0 || n > maks) CC.tolak(label + ' tidak valid.', kolom); return n; };
CC.tanggal = function (p, kolom, label, o) {
  o = o || {}; var t = CC.teks(p[kolom], 10); if (!t && !o.wajib) return '';
  if (!CC.tglSah(t)) CC.tolak(label + ' wajib diisi dengan tanggal yang benar.', kolom);
  if (o.takMaju && t > CC.hariIni()) CC.tolak(label + ' tidak boleh di masa depan.', kolom);
  return t;
};
CC.pilih = function (v, daftar, label, kolom) { if (daftar.indexOf(v) < 0) CC.tolak(label + ' tidak valid.', kolom); return v; };
CC.hariIni = function () { return CC.env.kini().slice(0, 10); };

/* ---------- setelan & cabang ---------- */
CC.setelan = function (k) {
  var r = CC.env.db.get('Pengaturan_Sistem', k); if (r && String(r.Nilai) !== '') return String(r.Nilai);
  var a = CC.SETELAN_AWAL.filter(function (x) { return x[0] === k; })[0]; return a ? a[1] : '';
};
CC.persenCabang = function (id) { var c = CC.env.db.get('Master_Cabang', id); return c && c.Persen_Cabang !== '' ? CC.num(c.Persen_Cabang) : 60; };

/* ---------- sesi ---------- */
CC.SESI_JAM = 12;
CC.buatToken = function (id) { var t = CC.env.waktu(); return CC.env.tandai({ i: id, t: t, x: t + CC.SESI_JAM * 3600e3 }); };
CC.cekSesi = function (token, sesi) {
  var p = CC.env.bacaTanda(token), now = CC.env.waktu(); if (!p || !p.x || p.x < now) return null;
  var u;
  if (p.i === 'darurat') { var d = CC.env.darurat(); if (!d) return null; u = { User_ID: 'darurat', Username: d.user, Nama: 'Akses Darurat', Role: CC.R.SA, Cabang_ID: 'PUSAT', Status: 'Aktif', Sesi_Sejak: d.sejak }; }
  else u = CC.env.db.get('Users', p.i);
  if (!u || u.Status !== 'Aktif' || p.t < CC.num(u.Sesi_Sejak)) return null;
  if (now - p.t > CC.SESI_JAM * 1800e3 && sesi) sesi.tokenBaru = CC.buatToken(p.i);   // perpanjang diam-diam
  return u;
};
CC.kunciPeran = function (u) { return u.Role + '~' + (u.Role === CC.R.MC ? u.Cabang_ID : '*'); };

/* ---------- pencatatan ---------- */
CC.log = function (u, aksi, objek, ket) { CC.env.db.catat('Log_Aktivitas', { Waktu: CC.env.kini(), Pengguna: u.Nama + ' (' + u.Username + ')', Peran: u.Role, Cabang_ID: u.Cabang_ID, Aksi: aksi, Objek: objek || '', Keterangan: CC.teks(ket, 500) }); };
/* Email antrean; isinya tidak pernah memuat nominal */
CC.beri = function (peran, cabang, judul, isi) {
  if (CC.setelan('NOTIF_EMAIL_AKTIF') !== 'YA') return;
  var rows = CC.env.db.all('Users').filter(function (u) { return u.Status === 'Aktif' && u.Role === peran && u.Email && (peran !== CC.R.MC || u.Cabang_ID === cabang); })
    .map(function (u) { return { ID: CC.env.uuid(), Tujuan: u.Email, Judul: judul, Isi: isi, Status: 'Antri', Dibuat: CC.env.kini(), Dikirim: '' }; });
  if (rows.length) CC.env.db.insert('Antrean_Notif', rows);
};

/* ---------- pintu aksi ----------
   CC.A[nama] = { peran:[kode]|null(semua yang login), publik, tulis, cache:'peran', pra(ctx,p) → di LUAR lock, fn(ctx,p) } */
CC.jalankan = function (req) {
  var a = Object.prototype.hasOwnProperty.call(CC.A, req.action) ? CC.A[req.action] : null, p = req.payload || {}, sesi = {}, ctx = { u: null };
  try {
    if (!a) throw CC.galat('NOT_FOUND', 'Aksi tidak dikenal.');
    if (!a.publik) {
      ctx.u = CC.cekSesi(req.token, sesi);
      if (!ctx.u) throw CC.galat('AUTH_REQUIRED', 'Sesi berakhir. Silakan masuk lagi.');
      if (a.peran && !a.peran.some(function (k) { return CC.R[k] === ctx.u.Role; })) throw CC.galat('FORBIDDEN', 'Peran Anda tidak memiliki akses untuk aksi ini.');
    }
    var res;
    if (a.tulis) res = CC.jalankanTulis_(a, ctx, p);
    else {
      var segar = p._fresh; delete p._fresh;
      var kunci = a.cache ? 'r_' + CC.env.versi() + '_' + CC.hariIni() + '_' + CC.kunciPeran(ctx.u) + '_' + req.action + '_' + JSON.stringify(p) : null;
      var hit = kunci && !segar ? CC.env.cache.get(kunci) : null;
      if (hit) res = { ok: true, data: hit, cached: true };
      else { res = { ok: true, data: a.fn(ctx, p) }; if (kunci) CC.env.cache.put(kunci, res.data, 300); }
      res.dv = CC.env.versi();
    }
    if (sesi.tokenBaru) res.tokenBaru = sesi.tokenBaru;
    return res;
  } catch (e) {
    if (!e.code) CC.env.catatGalat(req.action, e);
    return { ok: false, error: { code: e.code || 'SERVER', message: e.code ? e.message : 'Terjadi kesalahan di server. Coba lagi atau hubungi Super Admin.', fields: e.fields || null } };
  }
};
CC.jalankanTulis_ = function (a, ctx, p) {
  /* _ref membuat aksi tulis aman diulang: permintaan yang sama tidak pernah diproses dua kali */
  var ref = p._ref ? 'ref_' + (ctx.u ? ctx.u.User_ID : 'tamu') + '_' + CC.teks(p._ref, 60) : null; delete p._ref;
  var lama = ref && !a.publik ? CC.env.cache.get(ref) : null; if (lama) return lama;
  ctx.berkas = [];
  try {
    if (a.pra) a.pra(ctx, p);
    var ganda = false, hasil = CC.env.kunci(function () {
      if (ref && !a.publik) { var h = CC.env.cache.get(ref); if (h) { ganda = true; return h; } }
      if (ctx.u && ctx.u.User_ID !== 'darurat') ctx.u = CC.env.db.get('Users', ctx.u.User_ID);
      ctx.dvLama = CC.env.versi();
      return { ok: true, data: a.fn(ctx, p) };
    }, function (r) {
      if (ganda) return r;
      r.dvLama = ctx.dvLama; r.dv = CC.env.versi();
      if (ref && !a.publik) CC.env.cache.put(ref, r, 900);
      return r;
    });
    if (ganda) ctx.berkas.forEach(function (f) { CC.env.berkas.buang(f.id); });
    return hasil;
  } catch (e) { ctx.berkas.forEach(function (f) { CC.env.berkas.buang(f.id); }); throw e; }
};

/* ---------- autentikasi ---------- */
CC.A['auth.login'] = {
  publik: true, tulis: true,
  pra: function (ctx, p) {
    var nama = CC.teks(p.username, 100).toLowerCase(), kv = 'gagal_' + nama, g = CC.env.cache.get(kv) || 0;
    if (!nama || !p.sandi) CC.tolak('Isi nama pengguna dan kata sandi.');
    if (g >= 5) throw CC.galat('LOCKED', 'Terlalu banyak percobaan. Coba lagi dalam 15 menit.');
    var d = CC.env.darurat(), sah = false;
    if (d && nama === d.user) { sah = CC.env.samaAman(CC.env.hash(String(p.sandi), d.salt), d.hash); if (sah) ctx.id = 'darurat'; }
    else {
      var u = CC.env.db.all('Users').filter(function (x) { return String(x.Username).toLowerCase() === nama || (x.Email && String(x.Email).toLowerCase() === nama); })[0];
      var h = CC.env.hash(String(p.sandi), u ? String(u.Pass_Salt) : 'x');            // tetap dihitung agar waktu respons tidak membocorkan nama akun
      sah = !!u && u.Status === 'Aktif' && CC.env.samaAman(h, String(u.Pass_Hash)); if (sah) ctx.id = u.User_ID;
    }
    if (!sah) { CC.env.cache.put(kv, g + 1, 900); throw CC.galat('LOGIN', 'Nama pengguna atau kata sandi salah.'); }
    CC.env.cache.put(kv, 0, 1);
  },
  fn: function (ctx) { var token = CC.buatToken(ctx.id), u = CC.cekSesi(token); if (!u) throw CC.galat('LOGIN', 'Akun tidak aktif.'); CC.log(u, 'Masuk', '', ''); return { token: token, me: CC.profil(u) }; }
};
CC.profil = function (u) { return { id: u.User_ID, username: u.Username, nama: u.Nama, email: u.Email || '', peran: u.Role, cabang: u.Cabang_ID, wajibGanti: u.Wajib_Ganti === 'YA' }; };
CC.A['auth.boot'] = {
  fn: function (ctx) {
    var set = {}; CC.SETELAN_AWAL.forEach(function (x) { set[x[0]] = CC.setelan(x[0]); });
    var biaya = !CC.tanpaBiaya(ctx.u.Role);
    return { me: CC.profil(ctx.u), setelan: set, hariIni: CC.hariIni(),
      cabang: CC.env.db.all('Master_Cabang').map(function (c) { var o = { id: c.Cabang_ID, nama: c.Nama_Cabang, aktif: c.Status !== 'Nonaktif' }; if (biaya) o.persen = c.Persen_Cabang === '' ? 60 : CC.num(c.Persen_Cabang); return o; }) };
  }
};
CC.cekSandiBaru = function (s) { s = String(s || ''); if (s.length < 8 || !/[A-Za-z]/.test(s) || !/\d/.test(s)) CC.tolak('Kata sandi minimal 8 karakter dan memuat huruf serta angka.', 'baru'); return s; };
CC.A['auth.sandi'] = {
  tulis: true,
  pra: function (ctx, p) {
    if (ctx.u.User_ID === 'darurat') CC.tolak('Sandi darurat diganti lewat fungsi resetAksesDarurat di Apps Script.');
    if (!CC.env.samaAman(CC.env.hash(String(p.lama || ''), String(ctx.u.Pass_Salt)), String(ctx.u.Pass_Hash))) CC.tolak('Kata sandi lama salah.', 'lama');
    CC.cekSandiBaru(p.baru); if (p.baru === p.lama) CC.tolak('Kata sandi baru harus berbeda.', 'baru');
    ctx.salt = CC.env.uuid(); ctx.hash = CC.env.hash(String(p.baru), ctx.salt);
  },
  fn: function (ctx) {
    CC.env.db.update('Users', ctx.u.User_ID, { Pass_Salt: ctx.salt, Pass_Hash: ctx.hash, Wajib_Ganti: '', Sesi_Sejak: CC.env.waktu(), Updated_At: CC.env.kini() });
    CC.log(ctx.u, 'Ganti sandi', '', ''); return { token: CC.buatToken(ctx.u.User_ID) };
  }
};
CC.A['cek'] = { fn: function () { return { hariIni: CC.hariIni() }; } };
