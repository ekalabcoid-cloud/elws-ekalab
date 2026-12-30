/* logika-rekon.js — rekonsiliasi bagi hasil cutoff tanggal 25. */
var CC = CC || {}; CC.A = CC.A || {};
CC.rekonKeluar = function (r) {
  var o = {}; CC.SKEMA.Rekonsiliasi_Bagi_Hasil.kolom.forEach(function (c) { if (['Daftar_ID_Pekerjaan', 'Rincian_Biaya_JSON', 'Rincian_Order_JSON', 'URL_Lampiran_Breakdown', 'URL_Bukti_Transfer_Cabang'].indexOf(c) < 0) o[c] = r[c] === undefined ? '' : r[c]; });
  o.baris = CC.bukaBaris(r.Rincian_Order_JSON); o.adaBukti = !!r.URL_Bukti_Transfer_Cabang; return o;
};
/* Draft internal Pusat tidak tampil di cabang & finance sampai diajukan */
CC.rekonTampak = function (u, r) { return CC.bolehJob(u, r) && !(r.Status_Pengajuan === 'Draft' && (u.Role === CC.R.MC || u.Role === CC.R.FN)); };
CC.A['rekon.list'] = {
  peran: ['MC', 'MP', 'FN', 'SA'], cache: 'peran',
  fn: function (ctx) { return CC.env.db.all('Rekonsiliasi_Bagi_Hasil').filter(function (r) { return CC.rekonTampak(ctx.u, r); }).map(CC.rekonKeluar); }
};
CC.ambilRekon = function (ctx, id, status) {
  var r = CC.env.db.get('Rekonsiliasi_Bagi_Hasil', CC.teks(id, 60)); if (!r || !CC.rekonTampak(ctx.u, r)) throw CC.galat('NOT_FOUND', 'Rekonsiliasi tidak ditemukan.');
  if (status.indexOf(r.Status_Pengajuan) < 0) throw CC.galat('STATE', 'Status rekonsiliasi sekarang "' + r.Status_Pengajuan + '". Data sudah disegarkan.'); return r;
};
CC.balasRekon = function (id) { return { id: id, ubah: { rekon: [CC.rekonKeluar(CC.env.db.get('Rekonsiliasi_Bagi_Hasil', id))] } }; };

CC.A['rekon.simpan'] = {
  tulis: true, peran: ['MP', 'SA'],
  fn: function (ctx, p) {
    var db = CC.env.db, lama = p.id ? CC.ambilRekon(ctx, p.id, ['Draft', 'Revisi Cabang']) : null, cab = lama ? lama.Cabang_ID : CC.cabangTulis(ctx, p.Cabang_ID);
    if (cab === 'PUSAT') CC.tolak('Rekonsiliasi hanya untuk cabang daerah.', 'Cabang_ID');
    var per = CC.teks(p.Periode, 7); if (!CC.tglSah(per + '-01')) CC.tolak('Periode tidak valid.', 'Periode');
    var dari = CC.tanggal(p, 'dari', 'Tanggal dari', { wajib: true }), sampai = CC.tanggal(p, 'sampai', 'Tanggal sampai', { wajib: true }); if (sampai < dari) CC.tolak('Rentang tanggal terbalik.', 'sampai');
    if (!Array.isArray(p.baris)) CC.tolak('Rincian order tidak valid.'); if (p.ajukan && !p.baris.length) CC.tolak('Belum ada order Lunas yang dipilih.');
    var persen = lama && lama.Persentase_Bagi_Hasil !== '' ? CC.num(lama.Persentase_Bagi_Hasil) : CC.persenCabang(cab), lihat = {}, pakai = {}, sah = [];
    db.all('Rekonsiliasi_Bagi_Hasil').forEach(function (r) { if (!lama || r.ID_Rekon !== lama.ID_Rekon) String(r.Daftar_ID_Pekerjaan).split(',').forEach(function (i) { if (i) pakai[i] = r.ID_Rekon; }); });
    p.baris.forEach(function (b) {
      var id = CC.teks(b.id, 40), j = db.get('Data_Pekerjaan', id); if (!j || j.Cabang_ID !== cab) CC.tolak('Order ' + id + ' bukan milik cabang ' + cab + '.'); if (lihat[id]) CC.tolak('Order ' + id + ' tercantum dua kali.'); lihat[id] = 1;
      j = CC.gabung(j); if (j.Status_Pembayaran_Customer !== 'Lunas') CC.tolak('Order ' + id + ' belum Lunas.');
      if (j.Tgl_Uang_Masuk < dari || j.Tgl_Uang_Masuk > sampai) CC.tolak('Tanggal uang masuk order ' + id + ' di luar rentang.');
      if (pakai[id]) CC.tolak('Order ' + id + ' sudah ada di ' + pakai[id] + '. Satu order hanya boleh dibagi hasil sekali.');
      if (j.Status_Verifikasi_Pusat !== 'Terverifikasi Pusat' || j.Status_Approval_Fee === 'Menunggu Approval Pusat') CC.tolak('Order ' + id + ' masih menunggu verifikasi atau keputusan fee.');
      var x = { id: id, dpp: CC.uang(b, 'dpp', 'Nilai PO ' + id, 1), pph: CC.uang(b, 'pph', 'PPh 23 ' + id), subcon: CC.uang(b, 'subcon', 'Subcon ' + id), ops: CC.uang(b, 'ops', 'Operasional ' + id), fee: CC.uang(b, 'fee', 'Fee ' + id), tgl: j.Tgl_Uang_Masuk };
      if (x.pph + x.subcon + x.fee > x.dpp || x.ops > x.dpp) CC.tolak('Potongan order ' + id + ' melebihi nilai PO.'); sah.push(x);
    });
    var t = CC.totalBagi(sah, persen), json = CC.kemasBaris(sah); if (json.length > 49000) CC.tolak('Terlalu banyak order dalam satu rekonsiliasi (maks. ±500). Persempit rentang tanggal.');
    var id = lama ? lama.ID_Rekon : 'REKON-' + per.replace('-', '') + '-' + cab, n = 1; if (!lama) while (db.get('Rekonsiliasi_Bagi_Hasil', id)) id = 'REKON-' + per.replace('-', '') + '-' + cab + '-' + (++n);
    var d = { Periode_Bulan_Tahun: per, Cabang_ID: cab, Tgl_Cutoff_Dari: dari, Tgl_Cutoff_Sampai: sampai, Daftar_ID_Pekerjaan: sah.map(function (x) { return x.id; }).join(','), Total_Gross_Invoice: t.dpp, Total_Pajak_PPh23: t.pph, Total_Subcon: t.subcon, Total_Fee: t.fee, Total_Biaya_Operasional: t.ops, Total_Nilai_Perolehan: t.perolehan, Net_Pendapatan: t.perolehan - t.ops, Persentase_Bagi_Hasil: persen, Nominal_Hak_Cabang: t.cabang, Nominal_Hak_Pusat: t.pusat, Rincian_Biaya_JSON: JSON.stringify({ analisa: t.analisa, subcon: t.subcon, ops: t.ops, fee: t.fee, pph: t.pph }), Rincian_Order_JSON: json, Status_Pengajuan: p.ajukan ? 'Menunggu Persetujuan Cabang' : 'Draft' };
    if (p.ajukan) { if (t.cabang < 0) CC.tolak('Hak cabang bernilai minus. Periksa biaya operasional.'); d.Tgl_Pengajuan = CC.hariIni(); d.Diajukan_Oleh = ctx.u.Nama; }
    if (lama) db.update('Rekonsiliasi_Bagi_Hasil', id, d); else { d.ID_Rekon = id; db.insert('Rekonsiliasi_Bagi_Hasil', [d]); }
    CC.log(ctx.u, p.ajukan ? 'Ajukan rekonsiliasi' : 'Simpan draft rekonsiliasi', id, sah.length + ' order, hak cabang ' + t.cabang);
    if (p.ajukan) CC.beri(CC.R.MC, cab, 'Rekonsiliasi ' + id + ' menunggu persetujuan', 'Silakan periksa angka bagi hasil di aplikasi ELWS.'); return CC.balasRekon(id);
  }
};
CC.A['rekon.tarik'] = {
  tulis: true, peran: ['MP', 'SA'],
  fn: function (ctx, p) { var r = CC.ambilRekon(ctx, p.id, ['Menunggu Persetujuan Cabang']); CC.env.db.update('Rekonsiliasi_Bagi_Hasil', r.ID_Rekon, { Status_Pengajuan: 'Draft' }); CC.log(ctx.u, 'Tarik pengajuan rekonsiliasi', r.ID_Rekon, ''); return CC.balasRekon(r.ID_Rekon); }
};
CC.A['rekon.putus'] = {
  tulis: true, peran: ['MC', 'SA'],
  fn: function (ctx, p) {
    var r = CC.ambilRekon(ctx, p.id, ['Menunggu Persetujuan Cabang']), cat = p.setuju ? CC.teks(p.Catatan_Cabang, 1000) : CC.wajib(p, 'Catatan_Cabang', 'Catatan revisi', 1000);
    CC.env.db.update('Rekonsiliasi_Bagi_Hasil', r.ID_Rekon, { Status_Pengajuan: p.setuju ? 'Disetujui Cabang' : 'Revisi Cabang', Disetujui_Cabang_Oleh: p.setuju ? ctx.u.Nama : '', Tgl_Persetujuan_Cabang: p.setuju ? CC.hariIni() : '', Catatan_Cabang: cat });
    CC.log(ctx.u, p.setuju ? 'Setujui rekonsiliasi' : 'Minta revisi rekonsiliasi', r.ID_Rekon, cat); CC.beri(p.setuju ? CC.R.FN : CC.R.MP, '', 'Rekonsiliasi ' + r.ID_Rekon + (p.setuju ? ' disetujui cabang' : ' perlu revisi'), cat); return CC.balasRekon(r.ID_Rekon);
  }
};
CC.A['rekon.bayar'] = {
  tulis: true, peran: ['FN', 'SA'],
  pra: function (ctx, p) { var r = CC.ambilRekon(ctx, p.id, ['Disetujui Cabang']); CC.tanggal(p, 'Tgl_Penyelesaian_Finance', 'Tanggal transfer', { wajib: true, takMaju: true }); CC.simpanBerkas(ctx, p.file, 'Bukti Transfer Cabang', r.ID_Rekon, CC.folderRekon(r), CC.namaAman(r.ID_Rekon + '_Bukti_Transfer.' + CC.ext((p.file || {}).nama))); },
  fn: function (ctx, p) {
    var r = CC.ambilRekon(ctx, p.id, ['Disetujui Cabang']);
    CC.env.db.update('Rekonsiliasi_Bagi_Hasil', r.ID_Rekon, { Status_Pengajuan: 'Selesai Dibayarkan', Tgl_Penyelesaian_Finance: p.Tgl_Penyelesaian_Finance, Diverifikasi_Oleh: ctx.u.Nama, Catatan_Finance: CC.teks(p.Catatan_Finance, 500), URL_Bukti_Transfer_Cabang: CC.catatDok(ctx) });
    CC.log(ctx.u, 'Transfer hak cabang', r.ID_Rekon, p.Tgl_Penyelesaian_Finance); CC.beri(CC.R.MC, r.Cabang_ID, 'Hak cabang ' + r.ID_Rekon + ' sudah ditransfer', 'Bukti transfer tersedia di aplikasi ELWS.'); return CC.balasRekon(r.ID_Rekon);
  }
};
