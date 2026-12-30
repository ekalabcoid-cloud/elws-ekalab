/* inti.js — templat aman, klien API, lapisan data (cache + tulis optimistis), sesi. */
'use strict';
var CFG = window.APP_CONFIG || {}, VERSI = '2.2.1';
var DEMO = !/^https:\/\/script\.google\.com\/|^http:\/\/localhost/.test(CFG.GAS_URL || '');

/* ---------- templat HTML yang selalu meng-escape ---------- */
function Mentah(s) { this.s = s; } Mentah.prototype.toString = function () { return this.s; };
function mentah(s) { return new Mentah(s); }
function esc(v) { return String(v).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
function sisip(v) { return v === null || v === undefined || v === false || v === true ? '' : v instanceof Mentah ? v.s : Array.isArray(v) ? v.map(sisip).join('') : esc(v); }
function h(s) { var v = arguments; return mentah(s.reduce(function (o, x, i) { return o + sisip(v[i]) + x; })); }
function ikon(n, k) { return mentah('<svg class="ik ' + (k || '') + '" aria-hidden="true"><use href="#i-' + n + '"/></svg>'); }
function $(s, r) { return (r || document).querySelector(s); }
function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
function tunda(fn, ms) { var t; return function () { var a = arguments; clearTimeout(t); t = setTimeout(function () { fn.apply(null, a); }, ms); }; }
function jeda(ms) { return new Promise(function (ok) { setTimeout(ok, ms); }); }
function uid() { return (window.crypto && crypto.randomUUID) ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2); }

/* ---------- format Indonesia ---------- */
var BLN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'], BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
var NF = new Intl.NumberFormat('id-ID');
function angka(n) { return NF.format(Math.round(CC.num(n))); }
function rp(n) { n = CC.num(n); return (n < 0 ? '−' : '') + 'Rp ' + angka(Math.abs(n)); }
function rpPendek(n) { n = CC.num(n); var a = Math.abs(n), f = function (x, s) { return 'Rp ' + NF.format(Math.round(x * 10) / 10) + ' ' + s; }; return a >= 1e9 ? f(n / 1e9, 'M') : a >= 1e6 ? f(n / 1e6, 'jt') : a >= 1e3 ? f(n / 1e3, 'rb') : rp(n); }
function tgl(s) { s = String(s || ''); return /^\d{4}-\d{2}-\d{2}/.test(s) ? +s.slice(8, 10) + ' ' + BLN[+s.slice(5, 7) - 1] + ' ' + s.slice(0, 4) : ''; }
function tglJam(s) { return tgl(s) + (String(s).length > 15 ? ', ' + String(s).slice(11, 16) : ''); }
function periode(p) { return BULAN[+p.slice(5, 7) - 1] + ' ' + p.slice(0, 4); }
function hariIni() { return new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10); }
function selisihHari(a, b) { return Math.round((new Date(a) - new Date(b)) / 864e5); }

/* ---------- penyimpanan aman (sessionStorage; hilang saat tab ditutup) ---------- */
var Simpan = {
  ambil: function (k) { try { return JSON.parse(sessionStorage.getItem(k)); } catch (e) { return null; } },
  isi: function (k, v) { try { sessionStorage.setItem(k, JSON.stringify(v)); } catch (e) { } },
  hapus: function (k) { try { sessionStorage.removeItem(k); } catch (e) { } }
};

/* ---------- klien API ---------- */
function GalatApi(code, message, fields) { this.code = code || 'SERVER'; this.message = message || 'Terjadi kesalahan.'; this.fields = fields || null; }
GalatApi.prototype = Object.create(Error.prototype);
var API = {
  token: '', ms: 0, jumlah: 0,
  kirim: function (action, payload, o) {
    o = o || {}; var self = this, p = Object.assign({}, payload || {}); if (o.tulis && !p._ref) p._ref = uid(); if (o.sesudah) p._sesudah = o.sesudah;
    var t0 = Date.now();
    return this._post({ action: action, token: this.token, payload: p }, o, 0).then(function (r) {
      self.ms = Date.now() - t0; Lencana.latensi(self.ms);
      if (r.tokenBaru) Sesi.ganti(r.tokenBaru);
      if (!r.ok) { var e = r.error || {}; if (e.code === 'AUTH_REQUIRED') Sesi.berakhir(e.message); throw new GalatApi(e.code, e.message, e.fields); }
      return r;
    });
  },
  /* Semua aksi membawa _ref unik, jadi pengulangan otomatis tidak pernah menggandakan data */
  _post: function (req, o, coba) {
    var self = this; this.jumlah++;
    var ulang = function (ms) { return jeda(ms).then(function () { return self._post(req, o, coba + 1); }); };
    if (DEMO) return Demo.panggil(req);
    var ctrl = new AbortController(), batas = setTimeout(function () { ctrl.abort(); }, o.berkas ? 300000 : 45000);
    return fetch(CFG.GAS_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(req), redirect: 'follow', signal: ctrl.signal })
      .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.text(); }).then(function (t) { clearTimeout(batas); return JSON.parse(t); })
      .then(function (r) { Lencana.jaringan(true); return !r.ok && r.error && r.error.code === 'SERVER_BUSY' && coba < 3 ? ulang(700 * (coba + 1)) : r; },
        function (e) { clearTimeout(batas); if (coba < 2) return ulang(800 * (coba + 1)); Lencana.jaringan(false); throw new GalatApi('JARINGAN', 'Tidak dapat terhubung ke server. Periksa koneksi internet Anda.'); });
  },
  hangatkan: function () { if (!DEMO) fetch(CFG.GAS_URL + '?w=1', { mode: 'no-cors' }).catch(function () { }); }
};

/* ---------- lapisan data ----------
   Tiga daftar (job, kontrak, rekon) dimuat sekali lalu dipakai semua menu, sehingga pindah menu tidak memanggil server.
   Setiap balasan membawa versi data (dv). Bila versi server berubah, daftar disegarkan di latar. */
var Data = {
  AKSI: { job: 'job.list', kontrak: 'kontrak.list', rekon: 'rekon.list' }, KUNCI: { job: 'ID_Pekerjaan', kontrak: 'ID_Kontrak', rekon: 'ID_Rekon' },
  d: {}, dv: {}, arsip: 0, semua: false, terbang: {}, antre: Promise.resolve(), tertunda: 0, dokumen: {}, cekPada: 0, gen: 0,
  daftar: function (n) { return this.d[n] || []; },
  ada: function (n) { return !!this.d[n]; },
  cari: function (n, id) { var k = this.KUNCI[n]; return this.daftar(n).filter(function (x) { return x[k] === id; })[0] || null; },
  perluMuat: function () { var a = ['job']; if (!CC.tanpaBiaya(Sesi.me.peran)) a.push('kontrak', 'rekon'); return a; },
  permintaan: function (n) { return [this.AKSI[n], n === 'job' && this.semua ? { semua: 1 } : {}]; },
  terima: function (n, r) {
    if (n === 'job') { var k = r.data.k, dulu = {}, self = this; this.daftar('job').forEach(function (j) { dulu[j.ID_Pekerjaan] = (j.Unggah_Terakhir || '') + j.Unggah_Lab; }); this.arsip = r.data.arsip; this.d.job = r.data.b.map(function (b) { var o = {}; for (var i = 0; i < k.length; i++) o[k[i]] = b[i]; return o; }); this.d.job.sort(function (a, b) { return a.Tanggal_Input < b.Tanggal_Input ? 1 : a.Tanggal_Input > b.Tanggal_Input ? -1 : a.ID_Pekerjaan < b.ID_Pekerjaan ? 1 : -1; }); /* berkas baru dari rekan kerja → daftar dokumen order itu dimuat ulang */ Object.keys(this.dokumen).forEach(function (id) { var j = self.cari('job', id); if (!j || (j.Unggah_Terakhir || '') + j.Unggah_Lab !== dulu[id]) delete self.dokumen[id]; }); }
    else this.d[n] = r.data.slice().sort(function (a, b) { var k = Data.KUNCI[n]; return a[k] < b[k] ? 1 : -1; });
    this.dv[n] = r.dv; this.simpan();
  },
  muat: function (daftar, paksa) {                                 // gabung menjadi satu 'batch'
    var self = this, gen = this.gen, kunci = daftar.join(), w = this.terbang[kunci]; if (w) return w;
    var calls = daftar.map(function (n) { var q = self.permintaan(n); return { action: q[0], payload: Object.assign({}, q[1], paksa ? { _fresh: true } : {}) }; });
    w = API.kirim('batch', { calls: calls }).then(function (r) {
      delete self.terbang[kunci]; if (gen !== self.gen) return self.tertunda ? null : self.muat(daftar);      // ada tulis selama menunggu: hasil lama dibuang
      r.data.forEach(function (x, i) { if (x.tokenBaru) Sesi.ganti(x.tokenBaru); if (x.ok) self.terima(daftar[i], x); else if (x.error.code === 'AUTH_REQUIRED') Sesi.berakhir(x.error.message); else throw new GalatApi(x.error.code, x.error.message); });
      Router.segar();
    }, function (e) { delete self.terbang[kunci]; throw e; });
    return (this.terbang[kunci] = w);
  },
  /* Cek ringan versi data; daftar hanya diunduh ulang bila memang ada perubahan */
  cek: function () {
    if (!Sesi.me || this.tertunda) return Promise.resolve(); var self = this; this.cekPada = Date.now();
    return API.kirim('cek').then(function (r) { var b = self.perluMuat().filter(function (n) { return self.dv[n] !== r.dv; }); if (b.length && !self.tertunda) return self.muat(b); }).catch(function () { });
  },
  cekBilaLama: function () { if (Date.now() - this.cekPada > 30000) this.cek(); },
  tambal: function (ubah) {
    var self = this; Object.keys(ubah || {}).forEach(function (n) { if (!self.d[n]) return; var k = self.KUNCI[n]; ubah[n].forEach(function (b) { var i = self.d[n].findIndex(function (x) { return x[k] === b[k]; }); if (i < 0) self.d[n].unshift(b); else self.d[n][i] = b; }); });
  },
  /* TULIS: layar berubah seketika (patch), server menyusul; bila ditolak, perubahan dikembalikan. Antre satu per satu agar urut. */
  tulis: function (action, payload, o) {
    o = o || {}; var self = this, asli = null, n = o.jenis || 'job', baris = o.id && this.cari(n, o.id); this.gen++; this.tertunda++; Lencana.sinkron();
    if (baris) { asli = Object.assign({}, baris); delete asli._tunda; Object.assign(baris, o.patch || {}, { _tunda: true }); }
    if (o.patch) Router.segar();
    var kerja = function () { return API.kirim(action, payload, { tulis: true, berkas: !!payload.file, sesudah: o.sesudah }); };
    var w = this.antre.then(kerja).then(function (r) {
      self.tertunda--; self.gen++; var u = r.data && r.data.ubah;
      if (u) { self.tambal(u); self.perluMuat().forEach(function (x) { if (self.dv[x] === r.dvLama) self.dv[x] = r.dv; }); }      // tidak ada perubahan orang lain di antaranya
      var kini = o.id && self.cari(n, o.id); if (kini) delete kini._tunda;
      if (r.data && r.data.dok && o.id) { if (self.dokumen[o.id]) self.dokumen[o.id].push(r.data.dok); }
      Lencana.sinkron(); self.simpan(); Router.segar(); if (!self.tertunda && self.perluMuat().some(function (x) { return self.ada(x) && self.dv[x] !== r.dv; })) self.cek();
      return r;
    }, function (e) {
      self.tertunda--; self.gen++; if (asli) { var i = self.daftar(n).findIndex(function (x) { return x[self.KUNCI[n]] === o.id; }); if (i > -1) self.d[n][i] = asli; }
      Lencana.sinkron(); Router.segar(); if (e.code === 'STATE' || e.code === 'NOT_FOUND') self.cek(); throw e;
    });
    this.antre = w.catch(function () { }); return w;
  },
  simpan: tunda(function () { if (!Sesi.me || Data.tertunda) return; Simpan.isi('data_' + Sesi.me.id, { d: Data.d, dv: Data.dv, arsip: Data.arsip }); }, 1500),
  pulihkan: function () { var s = Simpan.ambil('data_' + Sesi.me.id); if (s && s.d && s.d.job) { this.d = s.d; this.dv = s.dv || {}; this.arsip = s.arsip || 0; return true; } return false; },
  kosongkan: function () { if (Sesi.me) Simpan.hapus('data_' + Sesi.me.id); this.d = {}; this.dv = {}; this.dokumen = {}; this.semua = false; this.gen++; this.terbang = {}; },
  /* Dokumen per order: diambil saat detail dibuka atau saat kursor mendekat */
  dok: function (id) { var s = this; if (this.dokumen[id]) return Promise.resolve(this.dokumen[id]); var k = 'dok' + id; if (this.terbang[k]) return this.terbang[k]; return (this.terbang[k] = API.kirim('dok.list', { id: id }).then(function (r) { delete s.terbang[k]; return (s.dokumen[id] = r.data); }, function (e) { delete s.terbang[k]; throw e; })); }
};

/* ---------- sesi ---------- */
var Sesi = {
  me: null, boot: null,
  terapkan: function (b) { this.boot = b; this.me = b.me; Simpan.isi('boot', b); },
  ganti: function (t) { API.token = t; Simpan.isi('token', t); },
  masuk: function (u, s) {
    var ses = [['auth.boot', {}], ['job.list', {}], ['kontrak.list', {}], ['rekon.list', {}]];                        // masuk → dashboard dalam satu perjalanan
    return API.kirim('auth.login', { username: u, sandi: s }, { sesudah: ses }).then(function (r) {
      Data.kosongkan(); Sesi.ganti(r.data.token); Sesi.terapkan(r.sesudah[0].data);
      ['job', 'kontrak', 'rekon'].forEach(function (n, i) { var x = r.sesudah[i + 1]; if (x && x.ok) Data.terima(n, x); }); Data.cekPada = Date.now();
    });
  },
  berakhir: function (pesan) { if (!this.me) return; this.keluar(); toast(pesan || 'Sesi berakhir. Silakan masuk lagi.', 'buruk'); },
  keluar: function () { Data.kosongkan(); this.me = null; this.boot = null; API.token = ''; Simpan.hapus('token'); Simpan.hapus('boot'); HST = {}; tutupSemua(); Router.gambar(); },
  setelan: function (k) { return (this.boot.setelan || {})[k]; },
  namaCabang: function (id) { var c = this.boot.cabang.filter(function (x) { return x.id === id; })[0]; return c ? c.nama : id; },
  cabangAktif: function () { return this.boot.cabang.filter(function (c) { return c.aktif; }); }
};

/* ---------- unggahan di latar: pengguna bebas berpindah menu ---------- */
var Unggah = {
  a: [],
  baca: function (f) { return new Promise(function (ok, no) { var r = new FileReader(); r.onload = function () { ok({ nama: f.name, b64: String(r.result).split(',')[1] || '' }); }; r.onerror = function () { no(new GalatApi('BERKAS', 'Berkas "' + f.name + '" tidak bisa dibaca.')); }; r.readAsDataURL(f); }); },
  periksa: function (f) { return !CC.MIME[CC.ext(f.name)] ? 'Jenis berkas "' + f.name + '" tidak didukung. Gunakan PDF, gambar, Word, Excel, atau ZIP.' : f.size > CC.MAKS_BERKAS ? '"' + f.name + '" lebih dari 20 MB.' : f.size === 0 ? '"' + f.name + '" kosong.' : ''; },
  tambah: function (id, kategori, files, jenis) { var s = this; files.forEach(function (f) { var x = { k: uid(), id: id, kategori: kategori, f: f, st: 'jalan', jenis: jenis }; s.a.push(x); s.kerjakan(x); }); this.gambar(); },
  kerjakan: function (x) {
    var s = this; x.st = 'jalan'; this.gambar();
    return this.baca(x.f).then(function (file) { return Data.tulis('dok.unggah', { id: x.id, kategori: x.kategori, file: file, _ref: x.k }, { id: x.id, jenis: x.jenis }); }).then(function () { var b = Data.cari(x.jenis || 'job', x.id); if (b) delete b._tunda; x.st = 'selesai'; s.gambar(); setTimeout(function () { s.a = s.a.filter(function (y) { return y !== x; }); s.gambar(); }, 2500); if (typeof Detail !== 'undefined') Detail.dokBaru(x.id); }, function (e) { x.st = 'gagal'; x.pesan = e.message; s.gambar(); });
  },
  gambar: function () {
    var el = $('#unggah'); if (!el) return; el.hidden = !this.a.length; if (!this.a.length) return;
    var jln = this.a.filter(function (x) { return x.st === 'jalan'; }).length;
    el.innerHTML = h`<b>${jln ? 'Mengunggah ' + jln + ' berkas…' : this.a.some(function (x) { return x.st === 'gagal'; }) ? 'Sebagian berkas gagal' : 'Semua berkas terunggah'}</b>${this.a.map(function (x) { return h`<div class="ug ${x.st}"><span>${x.f.name}</span>${x.st === 'gagal' ? h`<small>${x.pesan}</small><button class="btn kc" data-a="ugUlang" data-id="${x.k}">Coba lagi</button><button class="btn kc" data-a="ugBatal" data-id="${x.k}">Batal</button>` : x.st === 'selesai' ? ikon('check') : h`<i class="putar"></i>`}</div>`; })}`;
  }
};
window.addEventListener('beforeunload', function (e) { if (Data.tertunda || Unggah.a.some(function (x) { return x.st === 'jalan'; })) { e.preventDefault(); e.returnValue = ''; } });
