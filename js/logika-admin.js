/* logika-admin.js — pengguna, cabang, setelan, log, rahasia, migrasi (khusus Super Admin). */
var CC = CC || {}; CC.A = CC.A || {};
CC.userKeluar = function (u) { return { id: u.User_ID, username: u.Username, nama: u.Nama, email: u.Email, peran: u.Role, cabang: u.Cabang_ID, status: u.Status }; };
CC.A['admin.data'] = {
  peran: ['SA'],
  fn: function () {
    return { users: CC.env.db.all('Users').map(CC.userKeluar), cabang: CC.env.db.all('Master_Cabang').map(function (c) { return { id: c.Cabang_ID, nama: c.Nama_Cabang, kota: c.Kota, persen: c.Persen_Cabang === '' ? 60 : CC.num(c.Persen_Cabang), status: c.Status }; }),
      setelan: CC.SETELAN_AWAL.map(function (s) { return { kunci: s[0], nilai: CC.setelan(s[0]), ket: s[2] }; }), rahasia: CC.env.rahasia() };
  }
};
CC.adminLain = function (kecuali) { return CC.env.db.all('Users').some(function (u) { return u.User_ID !== kecuali && u.Role === CC.R.SA && u.Status === 'Aktif'; }); };
CC.A['admin.user'] = {
  tulis: true, peran: ['SA'],
  pra: function (ctx, p) { if (!p.id) { p.sandi = CC.teks(p.sandi, 100) || CC.env.acak(10) + '7a'; CC.cekSandiBaru(p.sandi); ctx.salt = CC.env.uuid(); ctx.hash = CC.env.hash(p.sandi, ctx.salt); } },
  fn: function (ctx, p) {
    var db = CC.env.db, lama = p.id ? db.get('Users', p.id) : null; if (p.id && !lama) throw CC.galat('NOT_FOUND', 'Pengguna tidak ditemukan.');
    var un = CC.wajib(p, 'username', 'Nama pengguna', 60).toLowerCase(), em = CC.teks(p.email, 120).toLowerCase(), pr = CC.pilih(p.peran, CC.PERAN, 'Peran', 'peran'), cb = pr === CC.R.MC ? CC.teks(p.cabang, 20) : 'PUSAT', dar = CC.env.darurat();
    if (!/^[a-z0-9._-]{3,60}$/.test(un)) CC.tolak('Nama pengguna: 3 huruf atau lebih, hanya huruf kecil, angka, titik, strip.', 'username'); if (dar && un === dar.user) CC.tolak('Nama pengguna ini dipakai akses darurat.', 'username');
    if (em && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em)) CC.tolak('Email tidak valid.', 'email');
    if (pr === CC.R.MC) { var c = db.get('Master_Cabang', cb); if (!c || cb === 'PUSAT' || c.Status === 'Nonaktif') CC.tolak('Marketing Cabang wajib dipasang ke cabang spesifik, bukan PUSAT.', 'cabang'); }
    db.all('Users').forEach(function (u) { if (u.User_ID === (p.id || '')) return; if (String(u.Username).toLowerCase() === un) CC.tolak('Nama pengguna sudah dipakai.', 'username'); if (em && String(u.Email).toLowerCase() === em) CC.tolak('Email sudah dipakai.', 'email'); });
    if (lama && lama.Role === CC.R.SA && pr !== CC.R.SA && !CC.adminLain(p.id)) CC.tolak('Harus ada minimal satu Super Admin aktif.', 'peran');
    var d = { Username: un, Nama: CC.wajib(p, 'nama', 'Nama', 100), Email: em, Role: pr, Cabang_ID: cb, Updated_At: CC.env.kini() };
    if (lama) db.update('Users', p.id, d); else { d.User_ID = 'USR-' + CC.env.uuid().slice(0, 8); d.Pass_Salt = ctx.salt; d.Pass_Hash = ctx.hash; d.Status = 'Aktif'; d.Wajib_Ganti = 'YA'; d.Sesi_Sejak = 0; d.Created_At = CC.env.kini(); db.insert('Users', [d]); }
    CC.log(ctx.u, lama ? 'Ubah pengguna' : 'Tambah pengguna', un, pr + ' · ' + cb); return lama ? {} : { username: un, sandi: p.sandi };
  }
};
CC.A['admin.userAksi'] = {
  tulis: true, peran: ['SA'],
  pra: function (ctx, p) { if (p.aksi === 'reset') { ctx.sandi = CC.env.acak(10) + '7a'; ctx.salt = CC.env.uuid(); ctx.hash = CC.env.hash(ctx.sandi, ctx.salt); } },
  fn: function (ctx, p) {
    var u = CC.env.db.get('Users', p.id), d = { Updated_At: CC.env.kini(), Sesi_Sejak: CC.env.waktu() }; if (!u) throw CC.galat('NOT_FOUND', 'Pengguna tidak ditemukan.');
    CC.pilih(p.aksi, ['reset', 'cabut', 'aktif', 'nonaktif'], 'Aksi');
    if (p.aksi === 'nonaktif') { if (u.User_ID === ctx.u.User_ID) CC.tolak('Anda tidak bisa menonaktifkan akun sendiri.'); if (u.Role === CC.R.SA && !CC.adminLain(u.User_ID)) CC.tolak('Harus ada minimal satu Super Admin aktif.'); d.Status = 'Nonaktif'; }
    if (p.aksi === 'aktif') d.Status = 'Aktif'; if (p.aksi === 'reset') { d.Pass_Salt = ctx.salt; d.Pass_Hash = ctx.hash; d.Wajib_Ganti = 'YA'; [u.Username, u.Email].forEach(function (n) { if (n) CC.env.cache.put('gagal_' + String(n).toLowerCase(), 0, 1); }); }
    CC.env.db.update('Users', u.User_ID, d); CC.log(ctx.u, 'Pengguna: ' + p.aksi, u.Username, ''); return p.aksi === 'reset' ? { username: u.Username, sandi: ctx.sandi } : {};
  }
};
CC.A['admin.cabang'] = {
  tulis: true, peran: ['SA'],
  fn: function (ctx, p) {
    var db = CC.env.db, id = CC.wajib(p, 'id', 'Kode cabang', 10).toUpperCase(), lama = db.get('Master_Cabang', id); if (!/^[A-Z0-9]{2,10}$/.test(id)) CC.tolak('Kode cabang: 2–10 huruf/angka tanpa spasi.', 'id');
    if (p.baru && lama) CC.tolak('Kode cabang sudah ada.', 'id'); if (!p.baru && !lama) throw CC.galat('NOT_FOUND', 'Cabang tidak ditemukan.');
    var d = { Nama_Cabang: CC.wajib(p, 'nama', 'Nama cabang', 100), Kota: CC.teks(p.kota, 100), Persen_Cabang: CC.persen(p, 'persen', 'Persentase cabang', 100), Status: CC.pilih(p.status || 'Aktif', ['Aktif', 'Nonaktif'], 'Status'), Updated_At: CC.env.kini() };
    if (id === 'PUSAT' && d.Status === 'Nonaktif') CC.tolak('PUSAT tidak bisa dinonaktifkan.');
    if (lama) db.update('Master_Cabang', id, d); else { d.Cabang_ID = id; db.insert('Master_Cabang', [d]); } CC.log(ctx.u, 'Simpan cabang', id, d.Status + ' · ' + d.Persen_Cabang + '%'); return {};
  }
};
CC.A['admin.setelan'] = {
  tulis: true, peran: ['SA'],
  fn: function (ctx, p) {
    var n = p.nilai || {}, cek = { TANGGAL_CUTOFF_REKON: [1, 28], SLA_DRAFT_HARI: [1, 120], SLA_FINAL_HARI: [1, 120], PPN_PERSEN: [0, 25] };
    CC.SETELAN_AWAL.forEach(function (s) {
      var k = s[0]; if (n[k] === undefined) return; var v = CC.teks(n[k], 200), r = cek[k]; if (r && (v === '' || !(Number(v) >= r[0] && Number(v) <= r[1]))) CC.tolak(s[2] + ': isi angka ' + r[0] + '–' + r[1] + '.', k); if (!v) CC.tolak(s[2] + ' wajib diisi.', k); if (k === 'NOTIF_EMAIL_AKTIF') CC.pilih(v, ['YA', 'TIDAK'], s[2], k);
      if (CC.env.db.get('Pengaturan_Sistem', k)) CC.env.db.update('Pengaturan_Sistem', k, { Nilai: v }); else CC.env.db.insert('Pengaturan_Sistem', [{ Kunci: k, Nilai: v, Keterangan: s[2] }]);
    });
    CC.log(ctx.u, 'Ubah pengaturan', '', Object.keys(n).join(', ')); return {};
  }
};
CC.A['admin.log'] = { peran: ['SA'], fn: function () { return CC.env.db.ekor('Log_Aktivitas', 300); } };
CC.A['admin.segarkan'] = { peran: ['SA'], fn: function () { CC.env.bersihkan(); return {}; } };
CC.A['admin.rotasi'] = { tulis: true, peran: ['SA'], fn: function (ctx) { CC.log(ctx.u, 'Rotasi kunci sesi', '', 'Semua sesi berakhir'); CC.env.rotasi(); return {}; } };
CC.A['admin.migrasi'] = { peran: ['SA'], fn: function (ctx, p) { var r = CC.env.migrasi(CC.wajib(p, 'sumber', 'Tautan spreadsheet lama', 300), !p.jalankan, ctx.u); return r; } };
