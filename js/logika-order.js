/* logika-order.js — order, kontrak, sampel, reporting, finance, dokumen. */
var CC = CC || {}; CC.A = CC.A || {};

/* ---------- data gabungan ---------- */
CC.KOL_JOB = {
  Data_Pekerjaan: ['ID_Pekerjaan', 'Tanggal_Input', 'Cabang_ID', 'Nama_Pelanggan', 'No_PO_QL', 'Termin_Batch', 'Jenis_Pengujian', 'Status_Pekerjaan', 'Created_By', 'Updated_At', 'Unggah_Lab', 'Unggah_Lab_Dokumen', '$Unggah_Terakhir', '$Unggah_Dokumen', '$ID_Kontrak', '$Nilai_Kontrak', '$Nominal_Fee', '$Status_Approval_Fee', '$Biaya_Subcon', '$Biaya_Operasional', '$Status_Verifikasi_Pusat', '$Catatan_Verifikasi_Pusat', '$Diverifikasi_Pusat_Oleh'],
  Log_Sampel: ['Ekspedisi_Pengiriman', 'No_Resi_Sampel', 'Tgl_Kirim_Sampel', 'Tgl_Terima_Pusat', 'Kondisi_Sampel', 'Catatan_Kondisi', 'No_Registrasi_Lab', 'Tgl_Masuk_Analisis', 'Petugas_Penerima'],
  Log_Reporting: ['Target_Draft_LHU', 'Tgl_Upload_Draft', 'Status_Revisi_Cabang', 'Catatan_Revisi', 'No_LHU_Final', 'Tgl_Terbit_Final', 'Analis_Reporting'],
  Log_Finance_Pengiriman: ['$Status_Approval_Invoice', '$Tgl_Approval_Cabang', '$Catatan_Approval_Cabang', '$No_Invoice', '$Tgl_Terbit_Invoice', '$Nominal_Invoice', '$Persen_PPh23', '$Nilai_PPh23', '$Status_Pembayaran_Customer', '$Tgl_Uang_Masuk', '$Nominal_Uang_Masuk', '$Ekspedisi_LHU_Fisik', '$No_Resi_LHU_Fisik', '$Tgl_Kirim_Fisik']
};
/* Kolom bertanda $ = komersial: tidak pernah dikirim ke Penerima Sampel & Reporting */
CC.kolomJob = function (peran) {
  var sembunyi = CC.tanpaBiaya(peran), k = [];
  Object.keys(CC.KOL_JOB).forEach(function (t) { CC.KOL_JOB[t].forEach(function (c) { var b = c.charAt(0) === '$'; if (!(b && sembunyi)) k.push(b ? c.slice(1) : c); }); });
  return k;
};
CC.gabung = function (j) {
  var o = {}; ['Log_Finance_Pengiriman', 'Log_Reporting', 'Log_Sampel'].forEach(function (t) { var r = CC.env.db.get(t, j.ID_Pekerjaan); if (r) Object.keys(r).forEach(function (k) { o[k] = r[k]; }); });
  Object.keys(j).forEach(function (k) { o[k] = j[k]; });
  if (o.Persen_PPh23 === undefined || o.Persen_PPh23 === '') o.Persen_PPh23 = 2;
  if (!o.No_Invoice) o.Nilai_PPh23 = CC.pph(o.Nilai_Kontrak, o.Persen_PPh23);         // estimasi sampai invoice final
  return o;
};
CC.saringJob = function (o, u, kolom) {
  var lab = CC.tanpaBiaya(u.Role), r = {};
  (kolom || CC.kolomJob(u.Role)).forEach(function (k) { r[k] = o[k] === undefined || o[k] === null ? '' : o[k]; });
  if (lab && CC.urutStatus(r.Status_Pekerjaan) > CC.urutStatus('Final LHU Terbit')) r.Status_Pekerjaan = 'Final LHU Terbit';
  return r;
};
CC.bolehJob = function (u, j) { return CC.semuaCabang(u) || j.Cabang_ID === u.Cabang_ID; };
CC.ambilJob = function (ctx, id) { var j = CC.env.db.get('Data_Pekerjaan', CC.teks(id, 40)); if (!j || !CC.bolehJob(ctx.u, j)) throw CC.galat('NOT_FOUND', 'Order tidak ditemukan.'); return CC.gabung(j); };

CC.HARI_AKTIF = 400;
CC.A['job.list'] = {
  cache: 'peran',
  fn: function (ctx, p) {
    var k = CC.kolomJob(ctx.u.Role), batas = CC.tambahHari(CC.hariIni(), -CC.HARI_AKTIF), arsip = 0, b = [];
    CC.env.db.all('Data_Pekerjaan').forEach(function (j) {
      if (!CC.bolehJob(ctx.u, j)) return;
      if (!p.semua && j.Status_Pekerjaan === 'Selesai' && String(j.Tanggal_Input).slice(0, 10) < batas && String(j.Updated_At).slice(0, 10) < batas) { arsip++; return; }
      var o = CC.saringJob(CC.gabung(j), ctx.u, k); b.push(k.map(function (c) { return o[c]; }));
    });
    return { k: k, b: b, arsip: arsip };                                             // tabel ringkas: nama kolom dikirim sekali
  }
};
CC.dokBoleh = function (u, d) { return !(CC.tanpaBiaya(u.Role) && (CC.KATEGORI[d.Kategori] || { biaya: true }).biaya); };
CC.dokRingkas = function (d) { return { id: d.ID_Dokumen, kategori: d.Kategori, nama: d.Nama_File, oleh: d.Uploaded_By, pada: d.Uploaded_At, alasan: d.Alasan_Revisi || '', ganti: d.Menggantikan || '' }; };
CC.dokInduk = function (id) { return CC.env.db.all('Dokumen_Pekerjaan').filter(function (d) { return d.ID_Pekerjaan === id; }); };
CC.A['dok.list'] = {
  fn: function (ctx, p) {
    CC.cekInduk(ctx, p.id);
    return CC.dokInduk(p.id).filter(function (d) { return CC.dokBoleh(ctx.u, d); }).map(CC.dokRingkas);
  }
};
/* Induk dokumen bisa order, kontrak, atau rekonsiliasi */
CC.cekInduk = function (ctx, id) {
  id = CC.teks(id, 60); var t = id.indexOf('KTR-') === 0 ? 'Master_Kontrak' : id.indexOf('REKON-') === 0 ? 'Rekonsiliasi_Bagi_Hasil' : 'Data_Pekerjaan', r = CC.env.db.get(t, id);
  if (!r || !CC.bolehJob(ctx.u, r) || (t !== 'Data_Pekerjaan' && CC.tanpaBiaya(ctx.u.Role))) throw CC.galat('NOT_FOUND', 'Data tidak ditemukan.');
  return { tabel: t, baris: r };
};
CC.A['dok.ambil'] = {
  fn: function (ctx, p) {
    var d = CC.env.db.get('Dokumen_Pekerjaan', CC.teks(p.id, 60)); if (!d) throw CC.galat('NOT_FOUND', 'Berkas tidak ditemukan.');
    CC.cekInduk(ctx, d.ID_Pekerjaan); if (!CC.dokBoleh(ctx.u, d)) throw CC.galat('FORBIDDEN', 'Peran Anda tidak memiliki akses ke berkas ini.');
    return { nama: d.Nama_File, b64: CC.env.berkas.ambil(d.File_ID) };
  }
};

/* ---------- unggah berkas (Drive dikerjakan di luar lock) ---------- */
CC.namaAman = function (s) { return String(s || '').replace(/[\\\/:*?"<>|#%\x00-\x1f]+/g, '-').replace(/\s+/g, ' ').trim().slice(0, 120); };
/* lama = rangkaian yang digantikan (dari CC.susunDok); nama versi baru mengikuti nama versi pertama + _v2, _v3, … */
CC.namaDok = function (kategori, j, asli, lama) {
  var e = '.' + CC.ext(asli), reg = CC.namaAman(j.No_Registrasi_Lab || j.ID_Pekerjaan), v = lama ? '_v' + (lama.lama.length + 2) : '';
  if (kategori === 'File Revisi Cabang') return reg + '_Revisi_LHU_' + CC.hariIni() + e;
  if (kategori === 'Draft LHU' || kategori === 'Final LHU') return reg + '_' + kategori.replace(' ', '_') + v + e;
  return lama ? CC.namaAman(lama.kini.nama.replace(/\.[^.]+$/, '').replace(/_v\d+$/, '')).slice(0, 110) + v + e : CC.namaAman(asli);
};
/* Folder Drive selalu tahun → bulan: 2026/12_Desember */
CC.BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
CC.folderWaktu = function (ymd) { var s = CC.tglSah(String(ymd).slice(0, 7) + '-01') ? String(ymd) : CC.hariIni(); return [s.slice(0, 4), s.slice(5, 7) + '_' + CC.BULAN[+s.slice(5, 7) - 1]]; };
CC.folderKontrak = function (k) { return ['01_Pekerjaan_Cabang', '00_Kontrak_Payung', k.Cabang_ID].concat(CC.folderWaktu(k.Created_At)); };
CC.folderRekon = function (r) { return ['02_Lampiran_Rekonsiliasi'].concat(CC.folderWaktu(r.Periode_Bulan_Tahun + '-01'), [r.Cabang_ID]); };
CC.folderJob = function (j, kategori) { return ['01_Pekerjaan_Cabang'].concat(CC.folderWaktu(j.Tanggal_Input), [CC.namaAman(j.ID_Pekerjaan + ' - ' + j.Nama_Pelanggan), CC.KATEGORI[kategori].sub]); };
CC.cekBerkas = function (f) {
  if (!f || !f.nama || !f.b64) CC.tolak('Berkas wajib dipilih.', 'file');
  if (!CC.MIME[CC.ext(f.nama)]) CC.tolak('Jenis berkas .' + CC.ext(f.nama) + ' tidak didukung.', 'file');
  if (f.b64.length * 0.75 > CC.MAKS_BERKAS + 3) CC.tolak('Ukuran berkas maksimal 20 MB.', 'file');
};
CC.simpanBerkas = function (ctx, f, kategori, idInduk, folder, nama, lama, alasan) {
  CC.cekBerkas(f); var r = CC.env.berkas.simpan(folder, nama, CC.MIME[CC.ext(nama)], f.b64);
  ctx.berkas.push(r);
  ctx.dok = { ID_Dokumen: 'DOK-' + CC.env.uuid(), ID_Pekerjaan: idInduk, Kategori: kategori, Nama_File: nama, File_ID: r.id, URL_File: r.url, Uploaded_By: ctx.u.Nama, Uploaded_At: CC.env.kini(), Versi: lama ? lama.lama.length + 2 : 1, Alasan_Revisi: lama ? alasan : '', Menggantikan: lama ? lama.kini.id : '' };
};
/* Rangkaian versi yang sudah ada untuk kategori tunggal (Draft/Final LHU, invoice, bukti) */
CC.rangkaianKat = function (id, kategori) { return CC.KATEGORI[kategori].tunggal ? CC.susunDok(CC.dokInduk(id).filter(function (d) { return d.Kategori === kategori; }).map(CC.dokRingkas))[0] || null : null; };
CC.unggahJob = function (kategori, wajib, periksa) {
  return function (ctx, p) {
    var j = CC.ambilJob(ctx, p.id); periksa(ctx, p, j); if (!p.file && !wajib) return; CC.cekBerkas(p.file); var lama = CC.rangkaianKat(j.ID_Pekerjaan, kategori);
    CC.simpanBerkas(ctx, p.file, kategori, j.ID_Pekerjaan, CC.folderJob(j, kategori), CC.namaDok(kategori, j, p.file.nama, lama), lama, kategori === 'Draft LHU' && j.Catatan_Revisi ? j.Catatan_Revisi : 'Diperbarui oleh ' + ctx.u.Role);
  };
};
/* Ringkasan unggahan terakhir disimpan di baris order, jadi dashboard tidak perlu membaca tabel dokumen. Versi lab tidak memuat dokumen komersial. */
CC.jejakUnggah = function (d) {
  var t = CC.labelDok(d.Kategori, CC.num(d.Versi)), o = { Unggah_Terakhir: d.Uploaded_At, Unggah_Dokumen: t };
  if (!(CC.KATEGORI[d.Kategori] || { biaya: true }).biaya) { o.Unggah_Lab = d.Uploaded_At; o.Unggah_Lab_Dokumen = t; } return o;
};
CC.catatDok = function (ctx) {
  var d = ctx.dok; if (!d) return undefined;
  if (d.Menggantikan && CC.dokInduk(d.ID_Pekerjaan).some(function (x) { return x.Menggantikan === d.Menggantikan; })) throw CC.galat('STATE', 'Berkas ini baru saja direvisi pengguna lain. Muat ulang lalu periksa versi terbarunya.');
  CC.env.db.insert('Dokumen_Pekerjaan', [d]); if (CC.env.db.get('Data_Pekerjaan', d.ID_Pekerjaan)) CC.env.db.update('Data_Pekerjaan', d.ID_Pekerjaan, CC.jejakUnggah(d));
  return d.URL_File;
};
/* Isi ringkasan unggahan untuk data lama (dipanggil setup & migrasi). Aman diulang. */
CC.isiJejak = function () {
  var per = {}, n = 0; CC.env.db.all('Dokumen_Pekerjaan').forEach(function (d) { (per[d.ID_Pekerjaan] = per[d.ID_Pekerjaan] || []).push(d); });
  Object.keys(per).forEach(function (id) {
    var j = CC.env.db.get('Data_Pekerjaan', id), patch = {}; if (!j) return; var v = {}; CC.susunDok(per[id].map(CC.dokRingkas)).forEach(function (r) { [r.kini].concat(r.lama).forEach(function (x) { v[x.id] = x.versi; }); });
    per[id].slice().sort(function (a, b) { return a.Uploaded_At < b.Uploaded_At ? -1 : a.Uploaded_At > b.Uploaded_At ? 1 : 0; }).forEach(function (d) { var o = CC.jejakUnggah({ Kategori: d.Kategori, Versi: v[d.ID_Dokumen], Uploaded_At: d.Uploaded_At }); Object.keys(o).forEach(function (k) { patch[k] = o[k]; }); });
    if (Object.keys(patch).some(function (k) { return String(j[k] || '') !== String(patch[k]); })) { CC.env.db.update('Data_Pekerjaan', id, patch); n++; }
  });
  return n;
};
CC.A['dok.unggah'] = {
  tulis: true, peran: ['MC', 'MP', 'SA'],
  pra: function (ctx, p) {
    var k = CC.KATEGORI[p.kategori]; if (!k || !k.unggah.some(function (r) { return CC.R[r] === ctx.u.Role; })) CC.tolak('Kategori dokumen tidak valid.', 'kategori');
    var i = CC.cekInduk(ctx, p.id), b = i.baris; CC.cekBerkas(p.file);
    if ((p.kategori === 'PO_Kontrak') !== (i.tabel === 'Master_Kontrak') || i.tabel === 'Rekonsiliasi_Bagi_Hasil') CC.tolak('Kategori dokumen tidak sesuai.', 'kategori');
    if (i.tabel === 'Master_Kontrak') CC.simpanBerkas(ctx, p.file, p.kategori, b.ID_Kontrak, CC.folderKontrak(b), CC.namaAman(b.ID_Kontrak + '_' + p.file.nama));
    else CC.simpanBerkas(ctx, p.file, p.kategori, b.ID_Pekerjaan, CC.folderJob(b, p.kategori), CC.namaAman(p.file.nama));
  },
  fn: function (ctx, p) {
    var url = CC.catatDok(ctx); if (p.kategori === 'PO_Kontrak') CC.env.db.update('Master_Kontrak', p.id, { URL_File_Kontrak: url });
    CC.log(ctx.u, 'Unggah dokumen', p.id, p.kategori + ': ' + ctx.dok.Nama_File); return p.kategori === 'PO_Kontrak' ? { dok: CC.dokRingkas(ctx.dok), ubah: {} } : CC.balasJob(ctx, p.id);
  }
};

/* ---------- revisi dokumen: versi lama tetap tersimpan, versi baru wajib beralasan ---------- */
CC.URL_DOK = { 'Draft LHU': ['Log_Reporting', 'URL_Draft_LHU'], 'Final LHU': ['Log_Reporting', 'URL_Final_LHU'], 'Invoice': ['Log_Finance_Pengiriman', 'URL_File_Invoice'], 'Bukti Bayar Customer': ['Log_Finance_Pengiriman', 'URL_Bukti_Bayar_Customer'], 'Bukti Pengiriman Fisik': ['Log_Finance_Pengiriman', 'URL_Bukti_Pengiriman'], 'PO_Kontrak': ['Master_Kontrak', 'URL_File_Kontrak'], 'Bukti Transfer Cabang': ['Rekonsiliasi_Bagi_Hasil', 'URL_Bukti_Transfer_Cabang'] };
CC._cekRevisi = function (ctx, p) {
  var i = CC.cekInduk(ctx, p.id), id = i.baris[CC.SKEMA[i.tabel].kunci], kat = CC.teks(p.kategori, 40), r = null, semua = CC.susunDok(CC.dokInduk(id).map(CC.dokRingkas));
  if (p.dok) semua.forEach(function (x) { if (x.kini.id === p.dok) r = x; else if (x.lama.some(function (y) { return y.id === p.dok; })) throw CC.galat('STATE', 'Berkas ini sudah digantikan versi yang lebih baru. Revisi dilakukan pada versi terbaru.'); });
  else r = semua.filter(function (x) { return x.kini.kategori === kat; }).pop();
  if (!r) throw CC.galat('NOT_FOUND', 'Berkas yang akan direvisi tidak ditemukan.'); kat = r.kini.kategori;
  if (!CC.bolehRevisi(ctx.u.Role, kat)) throw CC.galat('FORBIDDEN', 'Peran Anda tidak bisa merevisi dokumen ini.');
  CC.wajib(p, 'Alasan', 'Alasan revisi', 1000); var j = i.tabel === 'Data_Pekerjaan' ? CC.gabung(i.baris) : i.baris;
  if (kat === 'Draft LHU' && ['Draft LHU Diunggah', 'Revisi LHU'].indexOf(j.Status_Pekerjaan) < 0) throw CC.galat('STATE', 'Draft LHU sudah disetujui cabang. Revisi dilakukan pada Final LHU.');
  if (kat === 'Final LHU') { var no = CC.wajib(p, 'No_LHU_Final', 'Nomor LHU final', 100); if (CC.env.db.all('Log_Reporting').some(function (x) { return x.ID_Pekerjaan !== id && x.No_LHU_Final === no; })) CC.tolak('Nomor LHU sudah dipakai order lain.', 'No_LHU_Final'); }
  return { tabel: i.tabel, id: id, j: j, r: r, kat: kat };
};
CC.A['dok.revisi'] = {
  tulis: true, peran: ['MC', 'MP', 'RP', 'FN', 'SA'],
  pra: function (ctx, p) {
    var x = CC._cekRevisi(ctx, p); CC.cekBerkas(p.file);
    CC.simpanBerkas(ctx, p.file, x.kat, x.id, x.tabel === 'Master_Kontrak' ? CC.folderKontrak(x.j) : x.tabel === 'Rekonsiliasi_Bagi_Hasil' ? CC.folderRekon(x.j) : CC.folderJob(x.j, x.kat), CC.namaDok(x.kat, x.j, p.file.nama, x.r), x.r, CC.teks(p.Alasan, 1000));
  },
  fn: function (ctx, p) {
    p.dok = ctx.dok.Menggantikan; var x = CC._cekRevisi(ctx, p), id = x.id, url = CC.catatDok(ctx), m = CC.URL_DOK[x.kat], v = ctx.dok.Versi, label = CC.labelDok(x.kat, v), als = ctx.dok.Alasan_Revisi, patch = {};
    CC.log(ctx.u, 'Revisi dokumen', id, label + ': ' + als); if (m) patch[m[1]] = url;
    if (x.tabel !== 'Data_Pekerjaan') { if (m) CC.env.db.update(m[0], id, patch); return { dok: CC.dokRingkas(ctx.dok), ubah: {} }; }
    if (x.kat === 'Draft LHU') { patch.Tgl_Upload_Draft = CC.hariIni(); patch.Status_Revisi_Cabang = 'Menunggu Review'; }
    if (x.kat === 'Final LHU') { patch.No_LHU_Final = CC.teks(p.No_LHU_Final, 100); patch.Status_Revisi_Cabang = 'Final Direvisi'; }
    if (m) CC.ubahLog(m[0], id, patch); CC.ubahJob(id, x.kat === 'Draft LHU' ? { Status_Pekerjaan: 'Draft LHU Diunggah' } : {});
    if (ctx.u.Role !== CC.R.MC) CC.beri(CC.R.MC, x.j.Cabang_ID, label + ' untuk ' + id + ' sudah terbit', 'Alasan revisi: ' + als); else CC.beri(CC.R.MP, x.j.Cabang_ID, label + ' untuk ' + id + ' direvisi cabang', 'Alasan revisi: ' + als);
    if (x.kat === 'Final LHU' && x.j.No_Invoice) CC.beri(CC.R.FN, '', label + ' untuk ' + id + ' sudah terbit', 'Periksa apakah LHU fisik perlu dikirim ulang.');
    if (!(CC.KATEGORI[x.kat].biaya) && ctx.u.Role !== CC.R.RP && x.j.No_Registrasi_Lab) CC.beri(CC.R.RP, '', label + ' untuk ' + x.j.No_Registrasi_Lab + ' direvisi', 'Alasan revisi: ' + als);
    return CC.balasJob(ctx, id);
  }
};
/* Cabang meminta Final LHU diperbaiki, kapan pun setelah terbit. Status order tidak mundur. */
CC._cekMinta = function (ctx, p, j) { CC.reviewer(ctx, j); if (CC.urutStatus(j.Status_Pekerjaan) < CC.urutStatus('Final LHU Terbit')) throw CC.galat('STATE', 'Final LHU belum terbit.'); CC.wajib(p, 'Catatan_Revisi', 'Catatan revisi', 2000); };
CC.A['report.mintaRevisi'] = {
  tulis: true, peran: ['MC', 'MP', 'SA'], pra: CC.unggahJob('File Revisi Cabang', false, function (ctx, p, j) { CC._cekMinta(ctx, p, j); }),
  fn: function (ctx, p) {
    var j = CC.ambilJob(ctx, p.id), id = j.ID_Pekerjaan; CC._cekMinta(ctx, p, j); var url = CC.catatDok(ctx), patch = { Status_Revisi_Cabang: 'Minta Revisi Final', Catatan_Revisi: CC.teks(p.Catatan_Revisi, 2000) }; if (url) patch.URL_File_Revisi_Cabang = url;
    CC.ubahLog('Log_Reporting', id, patch); CC.ubahJob(id, {}); CC.log(ctx.u, 'Minta revisi Final LHU', id, p.Catatan_Revisi);
    CC.beri(CC.R.RP, '', 'Revisi Final LHU: ' + (j.No_Registrasi_Lab || id), CC.teks(p.Catatan_Revisi, 1000)); return CC.balasJob(ctx, id);
  }
};

/* ---------- alat tulis ---------- */
CC.idBaru = function (tabel, awalan) {
  var k = CC.SKEMA[tabel].kunci, pre = awalan + '-' + CC.hariIni().slice(0, 7).replace('-', '') + '-', n = 0;
  CC.env.db.all(tabel).forEach(function (r) { var id = String(r[k]); if (id.indexOf(pre) === 0) n = Math.max(n, parseInt(id.slice(pre.length), 10) || 0); });
  return pre + ('00' + (n + 1)).slice(-Math.max(3, String(n + 1).length));
};
CC.AWAL_LOG = { Log_Sampel: ['ID_Log_Sampel', 'SPL-'], Log_Reporting: ['ID_Log_Report', 'RPT-'], Log_Finance_Pengiriman: ['ID_Log_Finance', 'FIN-'] };
CC.ubahLog = function (t, id, patch) {
  if (CC.env.db.get(t, id)) return CC.env.db.update(t, id, patch);
  var r = { ID_Pekerjaan: id }; r[CC.AWAL_LOG[t][0]] = CC.AWAL_LOG[t][1] + id;
  if (t === 'Log_Finance_Pengiriman') r.Status_Pembayaran_Customer = 'Belum Dibayar';
  Object.keys(patch).forEach(function (k) { r[k] = patch[k]; }); CC.env.db.insert(t, [r]);
};
CC.ubahJob = function (id, patch) { patch.Updated_At = CC.env.kini(); CC.env.db.update('Data_Pekerjaan', id, patch); };
CC.harusStatus = function (j, daftar, aksi) { if (daftar.indexOf(j.Status_Pekerjaan) < 0) throw CC.galat('STATE', aksi + ' tidak bisa dilakukan karena status order sekarang "' + j.Status_Pekerjaan + '". Data sudah disegarkan.'); };
/* Order yang sudah masuk rekonsiliasi berjalan tidak boleh berubah angkanya */
CC.rekonJob = function (id, kecuali) {
  return CC.env.db.all('Rekonsiliasi_Bagi_Hasil').filter(function (r) { return r.ID_Rekon !== kecuali && String(r.Daftar_ID_Pekerjaan).split(',').indexOf(id) > -1; })[0] || null;
};
CC.cekKunciRekon = function (id) { var r = CC.rekonJob(id); if (r && r.Status_Pengajuan !== 'Draft' && r.Status_Pengajuan !== 'Revisi Cabang') throw CC.galat('STATE', 'Order ini sudah masuk rekonsiliasi ' + r.ID_Rekon + ' (' + r.Status_Pengajuan + '), jadi angkanya terkunci.'); };
/* Balasan tulis: hanya baris yang berubah, langsung ditambal ke layar pengguna */
CC.balasJob = function (ctx, id) {
  var j = CC.env.db.get('Data_Pekerjaan', id), out = { ubah: { job: [CC.saringJob(CC.gabung(j), ctx.u)] } };
  if (j.ID_Kontrak && !CC.tanpaBiaya(ctx.u.Role)) { var k = CC.env.db.get('Master_Kontrak', j.ID_Kontrak); if (k) out.ubah.kontrak = [CC.kontrakLengkap(k)]; }
  if (ctx.dok) out.dok = CC.dokRingkas(ctx.dok);
  return out;
};
CC.cabangTulis = function (ctx, id) {
  if (ctx.u.Role === CC.R.MC) return ctx.u.Cabang_ID;
  var c = CC.env.db.get('Master_Cabang', CC.teks(id, 20)); if (!c || c.Status === 'Nonaktif') CC.tolak('Pilih cabang yang aktif.', 'Cabang_ID'); return c.Cabang_ID;
};

/* Catat nilai lama → baru agar revisi data order bisa ditelusuri */
CC.bedaData = function (lama, d, lain) { var a = []; [d, lain || {}].forEach(function (o) { Object.keys(o).forEach(function (k) { if (k !== 'Updated_At' && String(lama[k] === undefined ? '' : lama[k]) !== String(o[k])) a.push(k.replace(/_/g, ' ') + ': ' + (lama[k] || '-') + ' → ' + (o[k] || '-')); }); }); return a.join('; ') || 'Tanpa perubahan'; };

/* ---------- order ---------- */
CC.A['job.simpan'] = {
  tulis: true, peran: ['MC', 'MP', 'SA'],
  fn: function (ctx, p) {
    var lama = p.id ? CC.ambilJob(ctx, p.id) : null, db = CC.env.db, kini = CC.env.kini();
    if (lama) {
      if (lama.No_Invoice) throw CC.galat('STATE', 'Order sudah ditagih, data dasar tidak bisa diubah.');
      if (ctx.u.Role === CC.R.MC && lama.Status_Verifikasi_Pusat === 'Terverifikasi Pusat') throw CC.galat('STATE', 'Order sudah diverifikasi Pusat. Minta Marketing Pusat untuk mengubahnya.');
    }
    var cab = lama ? lama.Cabang_ID : CC.cabangTulis(ctx, p.Cabang_ID), idk = CC.teks(p.ID_Kontrak, 40);
    if (idk) { var k = db.get('Master_Kontrak', idk); if (!k || k.Cabang_ID !== cab) CC.tolak('Kontrak tidak ditemukan di cabang ini.', 'ID_Kontrak'); if (k.Status_Kontrak !== 'Aktif' && !(lama && lama.ID_Kontrak === idk)) CC.tolak('Kontrak sudah tidak aktif.', 'ID_Kontrak'); }
    var d = { Nama_Pelanggan: CC.wajib(p, 'Nama_Pelanggan', 'Nama pelanggan', 150), No_PO_QL: CC.wajib(p, 'No_PO_QL', 'Nomor PO/QL', 100), ID_Kontrak: idk, Termin_Batch: CC.teks(p.Termin_Batch, 60), Jenis_Pengujian: CC.wajib(p, 'Jenis_Pengujian', 'Jenis pengujian', 300), Nilai_Kontrak: CC.uang(p, 'Nilai_Kontrak', 'Nilai kontrak DPP', 1) };
    var persen = CC.persen(p, 'Persen_PPh23', 'Tarif PPh 23', 15), id;
    if (lama) { id = lama.ID_Pekerjaan; if (CC.feeSah(lama) > d.Nilai_Kontrak) CC.tolak('Nilai kontrak lebih kecil dari Fee.', 'Nilai_Kontrak'); CC.ubahJob(id, d); CC.ubahLog('Log_Finance_Pengiriman', id, { Persen_PPh23: persen }); CC.log(ctx.u, 'Ubah order', id, CC.bedaData(lama, d, { Persen_PPh23: persen })); return CC.balasJob(ctx, id); }
    id = CC.idBaru('Data_Pekerjaan', 'ELWS');
    var fee = CC.uang(p, 'Nominal_Fee', 'Nominal fee'), kirim = CC.dataKirim(p, false);
    if (fee >= d.Nilai_Kontrak) CC.tolak('Fee harus lebih kecil dari nilai kontrak.', 'Nominal_Fee');
    d.ID_Pekerjaan = id; d.Tanggal_Input = kini; d.Cabang_ID = cab; d.Nominal_Fee = fee; d.Status_Approval_Fee = fee ? 'Menunggu Approval Pusat' : 'Tanpa Fee'; d.Biaya_Subcon = 0; d.Biaya_Operasional = 0;
    d.Status_Pekerjaan = kirim ? 'Sampel Dikirim' : 'Draft'; d.Status_Verifikasi_Pusat = 'Menunggu Verifikasi Pusat'; d.Created_By = ctx.u.Nama; d.Updated_At = kini;
    db.insert('Data_Pekerjaan', [d]); CC.ubahLog('Log_Finance_Pengiriman', id, { Persen_PPh23: persen }); if (kirim) CC.ubahLog('Log_Sampel', id, kirim);
    CC.log(ctx.u, 'Buat order', id, d.Nama_Pelanggan);
    CC.beri(CC.R.MP, cab, 'Order baru ' + id + ' menunggu verifikasi', 'Cabang ' + cab + ' membuat order ' + id + ' untuk ' + d.Nama_Pelanggan + '.');
    if (kirim) CC.beri(CC.R.PS, cab, 'Sampel ' + id + ' dalam perjalanan', 'Sampel order ' + id + ' dikirim lewat ' + kirim.Ekspedisi_Pengiriman + '.');
    var out = CC.balasJob(ctx, id); out.id = id; return out;
  }
};
CC.dataKirim = function (p, wajib) {
  var e = CC.teks(p.Ekspedisi_Pengiriman, 100); if (!e && !wajib) { if (CC.teks(p.No_Resi_Sampel)) CC.tolak('Isi nama ekspedisi.', 'Ekspedisi_Pengiriman'); return null; }
  return { Ekspedisi_Pengiriman: CC.wajib(p, 'Ekspedisi_Pengiriman', 'Ekspedisi', 100), No_Resi_Sampel: CC.teks(p.No_Resi_Sampel, 100), Tgl_Kirim_Sampel: CC.tanggal(p, 'Tgl_Kirim_Sampel', 'Tanggal kirim') || CC.hariIni() };
};
CC.A['job.kirim'] = {
  tulis: true, peran: ['MC', 'MP', 'SA'],
  fn: function (ctx, p) {
    var j = CC.ambilJob(ctx, p.id); CC.harusStatus(j, ['Draft', 'Sampel Dikirim'], 'Pengiriman sampel');
    CC.ubahLog('Log_Sampel', j.ID_Pekerjaan, CC.dataKirim(p, true)); CC.ubahJob(j.ID_Pekerjaan, { Status_Pekerjaan: 'Sampel Dikirim' });
    CC.log(ctx.u, 'Kirim sampel', j.ID_Pekerjaan, p.No_Resi_Sampel); CC.beri(CC.R.PS, j.Cabang_ID, 'Sampel ' + j.ID_Pekerjaan + ' dalam perjalanan', 'Sampel order ' + j.ID_Pekerjaan + ' sudah dikirim cabang ' + j.Cabang_ID + '.');
    return CC.balasJob(ctx, j.ID_Pekerjaan);
  }
};
CC.A['job.fee'] = {
  tulis: true, peran: ['MC', 'SA'],
  fn: function (ctx, p) {
    var j = CC.ambilJob(ctx, p.id), fee = CC.uang(p, 'Nominal_Fee', 'Nominal fee'); CC.cekKunciRekon(j.ID_Pekerjaan);
    if (fee >= CC.num(j.Nilai_Kontrak)) CC.tolak('Fee harus lebih kecil dari nilai kontrak.', 'Nominal_Fee');
    CC.ubahJob(j.ID_Pekerjaan, { Nominal_Fee: fee, Status_Approval_Fee: fee ? 'Menunggu Approval Pusat' : 'Tanpa Fee' });
    CC.log(ctx.u, 'Ajukan fee', j.ID_Pekerjaan, 'Rp ' + fee); if (fee) CC.beri(CC.R.MP, j.Cabang_ID, 'Pengajuan fee ' + j.ID_Pekerjaan, 'Cabang ' + j.Cabang_ID + ' mengajukan fee untuk order ' + j.ID_Pekerjaan + '.');
    return CC.balasJob(ctx, j.ID_Pekerjaan);
  }
};
CC.A['job.verifikasi'] = {
  tulis: true, peran: ['MP', 'SA'],
  fn: function (ctx, p) {
    var j = CC.ambilJob(ctx, p.id), id = j.ID_Pekerjaan; CC.cekKunciRekon(id);
    var dpp = CC.uang(p, 'Nilai_Kontrak', 'Nilai kontrak DPP', 1), sub = CC.uang(p, 'Biaya_Subcon', 'Biaya subcon'), ops = CC.uang(p, 'Biaya_Operasional', 'Biaya operasional'), fee = CC.uang(p, 'Nominal_Fee', 'Nominal fee'), persen = CC.persen(p, 'Persen_PPh23', 'Tarif PPh 23', 15);
    if (j.No_Invoice && (dpp !== CC.num(j.Nilai_Kontrak) || persen !== CC.num(j.Persen_PPh23))) CC.tolak('Invoice sudah terbit: DPP dan PPh 23 hanya bisa diubah oleh Finance.', 'Nilai_Kontrak');
    var kep = fee ? CC.pilih(p.Keputusan_Fee, ['Disetujui Pusat', 'Ditolak'], 'Keputusan fee', 'Keputusan_Fee') : 'Tanpa Fee';
    if (ops > dpp) CC.tolak('Biaya operasional melebihi DPP.', 'Biaya_Operasional');
    if (CC.pph(dpp, persen) + sub + (kep === 'Disetujui Pusat' ? fee : 0) > dpp) CC.tolak('Jumlah PPh 23, subcon, dan fee melebihi DPP.', 'Biaya_Subcon');
    CC.ubahJob(id, { Nilai_Kontrak: dpp, Biaya_Subcon: sub, Biaya_Operasional: ops, Nominal_Fee: fee, Status_Approval_Fee: kep, Status_Verifikasi_Pusat: 'Terverifikasi Pusat', Catatan_Verifikasi_Pusat: CC.teks(p.Catatan_Verifikasi_Pusat, 500), Diverifikasi_Pusat_Oleh: ctx.u.Nama });
    if (!j.No_Invoice) CC.ubahLog('Log_Finance_Pengiriman', id, { Persen_PPh23: persen });
    CC.log(ctx.u, 'Verifikasi pendapatan', id, 'DPP ' + dpp + ', subcon ' + sub + ', ops ' + ops + ', fee ' + fee + ' (' + kep + '), PPh ' + persen + '%');
    CC.beri(CC.R.MC, j.Cabang_ID, 'Order ' + id + ' sudah diverifikasi Pusat', 'Status fee: ' + kep + '.');
    return CC.balasJob(ctx, id);
  }
};

/* ---------- sampel (lab) ---------- */
CC.A['sampel.terima'] = {
  tulis: true, peran: ['PS', 'SA'],
  fn: function (ctx, p) {
    var j = CC.ambilJob(ctx, p.id), id = j.ID_Pekerjaan; CC.harusStatus(j, ['Draft', 'Sampel Dikirim', 'Sampel Diterima', 'Analisis Lab'], 'Penerimaan sampel');
    var reg = CC.wajib(p, 'No_Registrasi_Lab', 'Nomor registrasi lab', 60), tt = CC.tanggal(p, 'Tgl_Terima_Pusat', 'Tanggal terima', { wajib: true, takMaju: true }), ta = CC.tanggal(p, 'Tgl_Masuk_Analisis', 'Tanggal masuk analisis');
    if (ta && ta < tt) CC.tolak('Tanggal masuk analisis tidak boleh sebelum tanggal terima.', 'Tgl_Masuk_Analisis');
    if (CC.env.db.all('Log_Sampel').some(function (s) { return s.ID_Pekerjaan !== id && String(s.No_Registrasi_Lab).toLowerCase() === reg.toLowerCase(); })) CC.tolak('Nomor registrasi lab sudah dipakai order lain.', 'No_Registrasi_Lab');
    CC.ubahLog('Log_Sampel', id, { Tgl_Terima_Pusat: tt, Kondisi_Sampel: CC.pilih(p.Kondisi_Sampel, ['Baik', 'Kurang Baik', 'Rusak'], 'Kondisi sampel', 'Kondisi_Sampel'), Catatan_Kondisi: CC.teks(p.Catatan_Kondisi, 500), No_Registrasi_Lab: reg, Tgl_Registrasi_Lab: j.Tgl_Registrasi_Lab || CC.hariIni(), Tgl_Masuk_Analisis: ta, Petugas_Penerima: ctx.u.Nama });
    if (ta && !j.Target_Draft_LHU) CC.ubahLog('Log_Reporting', id, { Target_Draft_LHU: CC.tambahHari(ta, CC.setelan('SLA_DRAFT_HARI')) });
    CC.ubahJob(id, { Status_Pekerjaan: ta ? 'Analisis Lab' : 'Sampel Diterima' });
    CC.log(ctx.u, 'Terima sampel', id, reg); if (ta) CC.beri(CC.R.RP, '', 'Sampel ' + reg + ' masuk analisis', 'Order ' + id + ' siap dikerjakan.');
    CC.beri(CC.R.MC, j.Cabang_ID, 'Sampel ' + id + ' diterima lab', 'Nomor registrasi lab: ' + reg + '. Kondisi: ' + p.Kondisi_Sampel + '.');
    return CC.balasJob(ctx, id);
  }
};

/* ---------- reporting ---------- */
CC.A['report.target'] = {
  tulis: true, peran: ['RP', 'SA'],
  fn: function (ctx, p) {
    var j = CC.ambilJob(ctx, p.id); CC.harusStatus(j, ['Analisis Lab', 'Revisi LHU'], 'Target draft');
    CC.ubahLog('Log_Reporting', j.ID_Pekerjaan, { Target_Draft_LHU: CC.tanggal(p, 'Target_Draft_LHU', 'Target draft', { wajib: true }), Analis_Reporting: ctx.u.Nama }); CC.ubahJob(j.ID_Pekerjaan, {});
    CC.log(ctx.u, 'Target draft LHU', j.ID_Pekerjaan, p.Target_Draft_LHU); return CC.balasJob(ctx, j.ID_Pekerjaan);
  }
};
CC._cekDraft = function (ctx, p, j) { CC.harusStatus(j, ['Analisis Lab', 'Revisi LHU', 'Draft LHU Diunggah'], 'Unggah Draft LHU'); };
CC.A['report.draft'] = {
  tulis: true, peran: ['RP', 'SA'], pra: CC.unggahJob('Draft LHU', true, CC._cekDraft),
  fn: function (ctx, p) {
    var j = CC.ambilJob(ctx, p.id), id = j.ID_Pekerjaan; CC._cekDraft(ctx, p, j);
    CC.ubahLog('Log_Reporting', id, { Tgl_Upload_Draft: CC.hariIni(), URL_Draft_LHU: CC.catatDok(ctx), Status_Revisi_Cabang: 'Menunggu Review', Analis_Reporting: ctx.u.Nama }); CC.ubahJob(id, { Status_Pekerjaan: 'Draft LHU Diunggah' });
    CC.log(ctx.u, 'Unggah Draft LHU', id, ctx.dok.Nama_File); CC.beri(CC.R.MC, j.Cabang_ID, 'Draft LHU ' + id + ' siap direview', 'Silakan periksa Draft LHU untuk ' + j.Nama_Pelanggan + '.'); return CC.balasJob(ctx, id);
  }
};
CC.reviewer = function (ctx, j) { if (ctx.u.Role === CC.R.MP && j.Cabang_ID !== 'PUSAT') throw CC.galat('FORBIDDEN', 'Persetujuan ini dilakukan oleh cabang pemilik order.'); };
CC._cekReview = function (ctx, p, j) { CC.reviewer(ctx, j); CC.harusStatus(j, ['Draft LHU Diunggah'], 'Review draft'); if (!p.setuju) CC.wajib(p, 'Catatan_Revisi', 'Catatan revisi', 2000); };
CC.A['report.review'] = {
  tulis: true, peran: ['MC', 'MP', 'SA'], pra: CC.unggahJob('File Revisi Cabang', false, CC._cekReview),
  fn: function (ctx, p) {
    var j = CC.ambilJob(ctx, p.id), id = j.ID_Pekerjaan, url; CC._cekReview(ctx, p, j); url = CC.catatDok(ctx);
    var patch = { Status_Revisi_Cabang: p.setuju ? 'Disetujui' : 'Perlu Revisi', Catatan_Revisi: CC.teks(p.Catatan_Revisi, 2000) }; if (url) patch.URL_File_Revisi_Cabang = url;
    CC.ubahLog('Log_Reporting', id, patch); CC.ubahJob(id, { Status_Pekerjaan: p.setuju ? 'Draft LHU Disetujui' : 'Revisi LHU' });
    CC.log(ctx.u, p.setuju ? 'Setujui Draft LHU' : 'Minta revisi LHU', id, p.Catatan_Revisi); CC.beri(CC.R.RP, '', (p.setuju ? 'Draft disetujui: ' : 'Revisi LHU: ') + (j.No_Registrasi_Lab || id), CC.teks(p.Catatan_Revisi, 1000)); return CC.balasJob(ctx, id);
  }
};
CC._cekFinal = function (ctx, p, j) { CC.harusStatus(j, ['Draft LHU Disetujui'], 'Terbit Final LHU'); CC.wajib(p, 'No_LHU_Final', 'Nomor LHU final', 100); CC.tanggal(p, 'Tgl_Terbit_Final', 'Tanggal terbit', { wajib: true, takMaju: true }); };
CC.A['report.final'] = {
  tulis: true, peran: ['RP', 'SA'], pra: CC.unggahJob('Final LHU', true, CC._cekFinal),
  fn: function (ctx, p) {
    var j = CC.ambilJob(ctx, p.id), id = j.ID_Pekerjaan, no = CC.teks(p.No_LHU_Final, 100); CC._cekFinal(ctx, p, j);
    if (CC.env.db.all('Log_Reporting').some(function (r) { return r.ID_Pekerjaan !== id && r.No_LHU_Final === no; })) CC.tolak('Nomor LHU sudah dipakai order lain.', 'No_LHU_Final');
    CC.ubahLog('Log_Reporting', id, { No_LHU_Final: no, Tgl_Terbit_Final: p.Tgl_Terbit_Final, URL_Final_LHU: CC.catatDok(ctx), Analis_Reporting: ctx.u.Nama }); CC.ubahJob(id, { Status_Pekerjaan: 'Final LHU Terbit' });
    CC.log(ctx.u, 'Terbit Final LHU', id, no); CC.beri(CC.R.MC, j.Cabang_ID, 'Final LHU ' + id + ' terbit', 'Silakan setujui penerbitan invoice.'); return CC.balasJob(ctx, id);
  }
};

/* ---------- invoice, pembayaran, kirim fisik ---------- */
CC.A['inv.setuju'] = {
  tulis: true, peran: ['MC', 'MP', 'SA'],
  fn: function (ctx, p) {
    var j = CC.ambilJob(ctx, p.id), id = j.ID_Pekerjaan; CC.reviewer(ctx, j); CC.harusStatus(j, ['Final LHU Terbit'], 'Persetujuan invoice');
    CC.ubahLog('Log_Finance_Pengiriman', id, { Status_Approval_Invoice: 'Disetujui', Tgl_Approval_Cabang: CC.hariIni(), Catatan_Approval_Cabang: CC.teks(p.Catatan_Approval_Cabang, 500) }); CC.ubahJob(id, { Status_Pekerjaan: 'Approved Cabang' });
    CC.log(ctx.u, 'Setujui invoice', id, p.Catatan_Approval_Cabang); CC.beri(CC.R.FN, '', 'Invoice ' + id + ' siap diterbitkan', 'Cabang ' + j.Cabang_ID + ' menyetujui penagihan ' + j.Nama_Pelanggan + '.'); return CC.balasJob(ctx, id);
  }
};
CC._cekTerbit = function (ctx, p, j) {
  if (j.Status_Verifikasi_Pusat !== 'Terverifikasi Pusat' || j.Status_Approval_Fee === 'Menunggu Approval Pusat') throw CC.galat('STATE', 'Order belum selesai diverifikasi Marketing Pusat (nilai DPP/fee).');
  if (!j.No_Invoice) CC.harusStatus(j, ['Approved Cabang'], 'Penerbitan invoice'); else if (j.Status_Pembayaran_Customer === 'Lunas') throw CC.galat('STATE', 'Invoice sudah lunas dan tidak bisa diubah.');
  CC.wajib(p, 'No_Invoice', 'Nomor invoice', 100); CC.tanggal(p, 'Tgl_Terbit_Invoice', 'Tanggal invoice', { wajib: true }); CC.uang(p, 'Nominal_Invoice', 'Nilai DPP invoice', 1); CC.persen(p, 'Persen_PPh23', 'Tarif PPh 23', 15);
  if (!j.No_Invoice && !p.file) CC.tolak('Berkas invoice wajib dipilih.', 'file');
};
CC.A['inv.terbit'] = {
  tulis: true, peran: ['FN', 'SA'], pra: CC.unggahJob('Invoice', false, CC._cekTerbit),
  fn: function (ctx, p) {
    var j = CC.ambilJob(ctx, p.id), id = j.ID_Pekerjaan, no = CC.teks(p.No_Invoice, 100), dpp = CC.uang(p, 'Nominal_Invoice', 'Nilai DPP invoice', 1), ps = Number(p.Persen_PPh23); CC._cekTerbit(ctx, p, j);
    if (CC.env.db.all('Log_Finance_Pengiriman').some(function (r) { return r.ID_Pekerjaan !== id && r.No_Invoice === no; })) CC.tolak('Nomor invoice sudah dipakai order lain.', 'No_Invoice');
    var patch = { No_Invoice: no, Tgl_Terbit_Invoice: p.Tgl_Terbit_Invoice, Nominal_Invoice: dpp, Persen_PPh23: ps, Nilai_PPh23: CC.pph(dpp, ps), Status_Pembayaran_Customer: j.Status_Pembayaran_Customer || 'Belum Dibayar' }, url = CC.catatDok(ctx); if (url) patch.URL_File_Invoice = url;
    CC.ubahLog('Log_Finance_Pengiriman', id, patch); j.No_Invoice = no; CC.ubahJob(id, { Status_Pekerjaan: CC.statusFinance(j) });
    CC.log(ctx.u, 'Terbit invoice', id, no); CC.beri(CC.R.MC, j.Cabang_ID, 'Invoice ' + no + ' terbit', 'Invoice untuk order ' + id + ' sudah diterbitkan Finance.'); return CC.balasJob(ctx, id);
  }
};
CC._cekBayar = function (ctx, p, j) {
  if (!j.No_Invoice) throw CC.galat('STATE', 'Invoice belum terbit.'); CC.cekKunciRekon(j.ID_Pekerjaan);
  CC.pilih(p.Status_Pembayaran_Customer, ['Belum Dibayar', 'Lunas'], 'Status pembayaran', 'Status_Pembayaran_Customer');
  if (p.Status_Pembayaran_Customer === 'Lunas') { CC.tanggal(p, 'Tgl_Uang_Masuk', 'Tanggal uang masuk', { wajib: true, takMaju: true }); CC.uang(p, 'Nominal_Uang_Masuk', 'Nominal uang masuk', 1);
    if (!p.file && !(CC.env.db.get('Log_Finance_Pengiriman', j.ID_Pekerjaan) || {}).URL_Bukti_Bayar_Customer) CC.tolak('Bukti bayar wajib diunggah sebelum order ditandai Lunas.', 'file'); }
};
CC.A['inv.bayar'] = {
  tulis: true, peran: ['FN', 'SA'], pra: CC.unggahJob('Bukti Bayar Customer', false, CC._cekBayar),
  fn: function (ctx, p) {
    var j = CC.ambilJob(ctx, p.id), id = j.ID_Pekerjaan; CC._cekBayar(ctx, p, j); var l = p.Status_Pembayaran_Customer === 'Lunas', url = CC.catatDok(ctx);
    if (!l && CC.rekonJob(id)) throw CC.galat('STATE', 'Order ada di draft rekonsiliasi ' + CC.rekonJob(id).ID_Rekon + '. Keluarkan dulu dari draft tersebut.');
    var patch = { Status_Pembayaran_Customer: p.Status_Pembayaran_Customer, Tgl_Uang_Masuk: l ? p.Tgl_Uang_Masuk : '', Nominal_Uang_Masuk: l ? CC.uang(p, 'Nominal_Uang_Masuk', 'Nominal uang masuk') : '' }; if (url) patch.URL_Bukti_Bayar_Customer = url;
    CC.ubahLog('Log_Finance_Pengiriman', id, patch); j.Status_Pembayaran_Customer = p.Status_Pembayaran_Customer; CC.ubahJob(id, { Status_Pekerjaan: CC.statusFinance(j) });
    CC.log(ctx.u, 'Catat pembayaran', id, p.Status_Pembayaran_Customer + ' ' + patch.Tgl_Uang_Masuk); return CC.balasJob(ctx, id);
  }
};
CC._cekFisik = function (ctx, p, j) { if (!j.No_Invoice) throw CC.galat('STATE', 'Invoice belum terbit.'); CC.wajib(p, 'Ekspedisi_LHU_Fisik', 'Ekspedisi', 100); CC.tanggal(p, 'Tgl_Kirim_Fisik', 'Tanggal kirim', { wajib: true }); };
CC.A['inv.kirim'] = {
  tulis: true, peran: ['FN', 'SA'], pra: CC.unggahJob('Bukti Pengiriman Fisik', false, CC._cekFisik),
  fn: function (ctx, p) {
    var j = CC.ambilJob(ctx, p.id), id = j.ID_Pekerjaan; CC._cekFisik(ctx, p, j); var url = CC.catatDok(ctx), patch = { Ekspedisi_LHU_Fisik: CC.teks(p.Ekspedisi_LHU_Fisik, 100), No_Resi_LHU_Fisik: CC.teks(p.No_Resi_LHU_Fisik, 100), Tgl_Kirim_Fisik: p.Tgl_Kirim_Fisik }; if (url) patch.URL_Bukti_Pengiriman = url;
    CC.ubahLog('Log_Finance_Pengiriman', id, patch); j.Tgl_Kirim_Fisik = p.Tgl_Kirim_Fisik; CC.ubahJob(id, { Status_Pekerjaan: CC.statusFinance(j) });
    CC.log(ctx.u, 'Kirim LHU fisik', id, patch.No_Resi_LHU_Fisik); return CC.balasJob(ctx, id);
  }
};

/* ---------- kontrak payung ---------- */
CC.kontrakLengkap = function (k, daftar) {
  var o = {}, ds = daftar || CC.env.db.all('Data_Pekerjaan').filter(function (j) { return j.ID_Kontrak === k.ID_Kontrak; });
  CC.SKEMA.Master_Kontrak.kolom.forEach(function (c) { if (c !== 'Folder_ID' && c !== 'URL_File_Kontrak') o[c] = k[c] === undefined ? '' : k[c]; });
  o.Jumlah_Batch = ds.length; o.Total_Realisasi = 0; o.Total_Invoiced = 0; o.Total_Lunas = 0;
  ds.forEach(function (j) { var f = CC.env.db.get('Log_Finance_Pengiriman', j.ID_Pekerjaan) || {}; o.Total_Realisasi += CC.num(j.Nilai_Kontrak); if (f.No_Invoice) o.Total_Invoiced += CC.num(f.Nominal_Invoice); if (f.Status_Pembayaran_Customer === 'Lunas') o.Total_Lunas += CC.num(f.Nominal_Invoice) || CC.num(j.Nilai_Kontrak); });
  o.Sisa_Pagu = CC.num(k.Total_Nilai_Kontrak) - o.Total_Realisasi; o.Persen_Serapan = CC.num(k.Total_Nilai_Kontrak) ? Math.round(o.Total_Realisasi / k.Total_Nilai_Kontrak * 1000) / 10 : 0;
  return o;
};
CC.A['kontrak.list'] = {
  peran: ['MC', 'MP', 'FN', 'SA'], cache: 'peran',
  fn: function (ctx) {
    var per = {}; CC.env.db.all('Data_Pekerjaan').forEach(function (j) { if (j.ID_Kontrak) (per[j.ID_Kontrak] = per[j.ID_Kontrak] || []).push(j); });
    return CC.env.db.all('Master_Kontrak').filter(function (k) { return CC.bolehJob(ctx.u, k); }).map(function (k) { return CC.kontrakLengkap(k, per[k.ID_Kontrak] || []); });
  }
};
CC.A['kontrak.simpan'] = {
  tulis: true, peran: ['MC', 'MP', 'SA'],
  fn: function (ctx, p) {
    var db = CC.env.db, lama = p.id ? CC.cekInduk(ctx, p.id).baris : null, kini = CC.env.kini(), id = lama ? lama.ID_Kontrak : CC.idBaru('Master_Kontrak', 'KTR');
    var d = { Nama_Pelanggan: CC.wajib(p, 'Nama_Pelanggan', 'Nama pelanggan', 150), No_Kontrak_PO: CC.wajib(p, 'No_Kontrak_PO', 'Nomor kontrak/PO', 100), Judul_Kontrak: CC.wajib(p, 'Judul_Kontrak', 'Judul kontrak', 200), Tgl_Mulai: CC.tanggal(p, 'Tgl_Mulai', 'Tanggal mulai', { wajib: true }), Tgl_Selesai: CC.tanggal(p, 'Tgl_Selesai', 'Tanggal selesai', { wajib: true }), Total_Nilai_Kontrak: CC.uang(p, 'Total_Nilai_Kontrak', 'Total pagu DPP', 1), Persen_PPh23_Default: CC.persen(p, 'Persen_PPh23_Default', 'Tarif PPh 23', 15), Catatan: CC.teks(p.Catatan, 500), Status_Kontrak: CC.pilih(p.Status_Kontrak || 'Aktif', ['Aktif', 'Selesai', 'Nonaktif'], 'Status', 'Status_Kontrak'), Updated_At: kini };
    if (d.Tgl_Selesai < d.Tgl_Mulai) CC.tolak('Tanggal selesai harus setelah tanggal mulai.', 'Tgl_Selesai');
    if (lama) db.update('Master_Kontrak', id, d);
    else { d.ID_Kontrak = id; d.Cabang_ID = CC.cabangTulis(ctx, p.Cabang_ID); d.Created_By = ctx.u.Nama; d.Created_At = kini; db.insert('Master_Kontrak', [d]); }
    CC.log(ctx.u, lama ? 'Ubah kontrak' : 'Buat kontrak', id, d.Judul_Kontrak); return { id: id, ubah: { kontrak: [CC.kontrakLengkap(db.get('Master_Kontrak', id))] } };
  }
};
