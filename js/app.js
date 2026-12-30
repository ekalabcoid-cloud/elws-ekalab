/* app.js — kerangka, router, masuk, pencarian, dan titik mulai aplikasi. */
'use strict';
var MENU = [
  ['dashboard', 'Dashboard', 'layout-dashboard', CC.PERAN], ['order', 'Pekerjaan & Order', 'clipboard-list', [CC.R.MC, CC.R.MP, CC.R.SA]], ['verifikasi', 'Verifikasi Pendapatan', 'badge-check', [CC.R.MP, CC.R.SA]],
  ['kontrak', 'Kontrak 1 Tahun', 'file-text', [CC.R.MC, CC.R.MP, CC.R.SA]], ['sampel', 'Penerimaan Sampel', 'flask-conical', [CC.R.PS, CC.R.SA]], ['reporting', 'Reporting & LHU', 'microscope', [CC.R.RP, CC.R.MC, CC.R.SA]],
  ['finance', 'Invoice & Pengiriman', 'receipt-text', [CC.R.FN, CC.R.MC, CC.R.SA]], ['rekon', 'Bagi Hasil Cabang', 'hand-coins', [CC.R.MP, CC.R.MC, CC.R.FN, CC.R.SA]], ['panduan', 'Panduan Alur', 'book-open', CC.PERAN], ['pengaturan', 'Pengaturan', 'settings', [CC.R.SA]]
];
function menuSaya() { return MENU.filter(function (m) { return m[3].indexOf(Sesi.me.peran) > -1; }); }
function saya() { return Array.prototype.some.call(arguments, function (k) { return CC.R[k] === Sesi.me.peran; }); }

/* Antrean kerja: sumber angka badge, lonceng, dan "perlu tindakan" */
function tugas() {
  var J = Data.daftar('job'), R = Data.daftar('rekon'), a = [], n = function (f) { return J.filter(f).length; }, rs = function (s) { return R.filter(function (r) { return r.Status_Pengajuan === s; }).length; }, P = CC.perlu, SA = saya('SA');
  var t = function (ya, menu, seg, jml, label) { if (ya && jml) a.push({ menu: menu, seg: seg, n: jml, label: label }); };
  t(saya('MP') || SA, 'verifikasi', 'perlu', n(P.verifikasi), 'order menunggu verifikasi atau keputusan fee');
  t(saya('MC') || SA, 'order', 'kirimSampel', n(P.kirimSampel), 'order belum dikirim sampelnya');
  t(saya('PS') || SA, 'sampel', 'terima', n(P.terima), 'sampel menunggu diterima'); t(saya('PS') || SA, 'sampel', 'mulaiAnalisis', n(P.mulaiAnalisis), 'sampel belum masuk analisis');
  t(saya('RP') || SA, 'reporting', 'revisiFinal', n(P.revisiFinal), 'Final LHU diminta revisi oleh cabang'); t(saya('RP') || SA, 'reporting', 'draft', n(P.draft), 'Draft LHU perlu dibuat atau direvisi'); t(saya('RP') || SA, 'reporting', 'final', n(P.final), 'Final LHU siap diterbitkan');
  t(saya('MC') || SA, 'reporting', 'review', n(P.review), 'Draft LHU menunggu review cabang'); t(saya('MC') || SA, 'finance', 'setujuInvoice', n(P.setujuInvoice), 'invoice menunggu persetujuan cabang');
  t(saya('FN') || SA, 'finance', 'terbitInvoice', n(P.terbitInvoice), 'invoice siap diterbitkan'); t(saya('FN') || SA, 'finance', 'bayar', n(P.bayar), 'invoice belum dibayar'); t(saya('FN') || SA, 'finance', 'kirimFisik', n(P.kirimFisik), 'LHU fisik belum dikirim');
  t(saya('MC') || SA, 'rekon', '', rs('Menunggu Persetujuan Cabang'), 'rekonsiliasi menunggu persetujuan cabang'); t(saya('MP') || SA, 'rekon', '', rs('Revisi Cabang'), 'rekonsiliasi diminta revisi'); t(saya('FN') || SA, 'rekon', '', rs('Disetujui Cabang'), 'hak cabang siap ditransfer');
  return a;
}

/* ---------- router: gambar langsung dari memori, tanpa menunggu server ---------- */
var Router = {
  hal: '', geser: {},
  tujuan: function () { return location.hash.replace(/^#\/?/, '').split('?')[0] || 'dashboard'; },
  ke: function (id, st) { if (st) HST[id] = Object.assign(HST[id] || {}, st); if (this.tujuan() === id) this.gambar(); else location.hash = '#/' + id; },
  gambar: function () {
    if (!Sesi.me) { document.body.classList.remove('masuk'); this.hal = ''; return Masuk.gambar(); }
    if (!$('#isi')) Kerangka.gambar();
    var id = this.tujuan(), m = menuSaya().filter(function (x) { return x[0] === id; })[0]; if (!m) { m = menuSaya()[0]; id = m[0]; }
    var baru = id !== this.hal; if (baru) { if (this.hal) this.geser[this.hal] = $('#gulir').scrollTop; this.hal = id; tutupLaci(); }
    $('#judul').textContent = m[1]; document.title = m[1] + ' · ELWS Ekalab'; Kerangka.menu(); this.isi();
    if (baru) $('#gulir').scrollTop = this.geser[id] || 0;
    Data.cekBilaLama();
  },
  isi: function () {
    var el = $('#isi'), f = document.activeElement, fid = f && el.contains(f) && f.dataset.fokus, s = fid && f.selectionStart, n = Data.ada('job') || this.hal === 'panduan' ? Halaman[this.hal]() : Halaman.rangka();
    var x = $$('.tbl-w', el).map(function (t) { return t.scrollLeft; }); el.innerHTML = n; $$('.tbl-w', el).forEach(function (t, i) { if (x[i]) t.scrollLeft = x[i]; });
    if (fid) { var g = $('[data-fokus="' + fid + '"]', el); if (g) { g.focus({ preventScroll: true }); try { g.setSelectionRange(s, s); } catch (e) { } } }
  },
  segar: function () { if (Sesi.me && this.hal) { Kerangka.menu(); this.isi(); if (typeof Detail !== 'undefined') Detail.segar(); } }
};

/* ---------- kerangka ---------- */
var Kerangka = {
  gambar: function () {
    document.body.classList.add('masuk'); var m = Sesi.me, k = false; try { k = localStorage.getItem('sisi') === 'kecil'; } catch (e) { } document.body.classList.toggle('sisi-kecil', k);
    $('#app').innerHTML = h`<aside id="sisi"><div class="merek"><img src="${window.LOGO || 'ikon/logo.svg'}" alt=""><div><b>Ekalab</b><small>Integrasi Cabang</small></div><button class="btn ikonsaja lipat" data-a="lipat" aria-label="Lipat menu">${ikon('chevrons-left')}</button></div>
      <button class="profil" data-a="profil"><span class="ava">${m.nama.split(/\s+/).slice(0, 2).map(function (x) { return x[0]; }).join('').toUpperCase()}</span><span class="tx"><b>${m.nama}</b><small>${m.peran}${m.peran === CC.R.MC ? ' · ' + m.cabang : ''}</small></span>${ikon('chevron-down')}</button><nav id="menu" aria-label="Menu utama"></nav>
      <button class="keluar" data-a="keluar">${ikon('log-out')}<span>Keluar</span></button></aside><div id="tirai" data-a="tutupLaci"></div>
      <main><header id="atas"><button class="btn ikonsaja hp" data-a="bukaLaci" aria-label="Buka menu">${ikon('menu')}</button><h1 id="judul"></h1><span id="sinkron" hidden><i class="putar"></i>Menyimpan</span><span id="latensi" title="Waktu respons server terakhir" data-s="baik"><i></i>–</span><button id="cari" data-a="cari" aria-label="Cari">${ikon('search')}<span>Cari di sini</span><kbd>Ctrl K</kbd></button><button class="btn ikonsaja" data-a="segarkan" aria-label="Segarkan data" title="Segarkan data">${ikon('refresh-cw')}</button><button class="btn ikonsaja lonceng" data-a="lonceng" aria-label="Tugas saya">${ikon('bell')}<i hidden></i></button></header>
      <div class="pita">Tidak terhubung ke server. Data yang tampil adalah data terakhir.</div>${DEMO ? h`<div class="pita-demo"><b>Mode demo.</b> Data contoh, tidak tersimpan ke server.${window.DEMO_KETAT ? '' : ' Isi GAS_URL di js/config.js untuk memakai data asli.'}<span>Coba peran lain:</span><select data-ubah="gantiPeran" aria-label="Ganti peran demo">${Demo.akun.map(function (a) { return h`<option value="${a[0]}"${a[0] === m.username ? mentah(' selected') : ''}>${a[1]}</option>`; })}</select></div>` : ''}<div id="gulir"><div id="isi"></div></div></main><div id="unggah" hidden></div>`;
    Lencana.sinkron(); Unggah.gambar();
  },
  menu: function () {
    var t = tugas(), per = {}; t.forEach(function (x) { per[x.menu] = (per[x.menu] || 0) + x.n; });
    var item = function (m) { return h`<a href="#/${m[0]}" class="${m[0] === Router.hal ? 'aktif' : ''}"${m[0] === Router.hal ? mentah(' aria-current="page"') : ''} title="${m[1]}">${ikon(m[2])}<span>${m[1]}</span>${per[m[0]] ? h`<b class="bdg">${per[m[0]] > 99 ? '99+' : per[m[0]]}</b>` : ''}</a>`; }, a = menuSaya(), lain = ['panduan', 'pengaturan'];
    $('#menu').innerHTML = h`<small>Menu utama</small>${a.filter(function (m) { return lain.indexOf(m[0]) < 0; }).map(item)}<small>Lainnya</small>${a.filter(function (m) { return lain.indexOf(m[0]) > -1; }).map(item)}`;
    $('.lonceng i').hidden = !t.length;
  }
};
function tutupLaci() { document.body.classList.remove('laci-buka'); }

/* ---------- halaman masuk ---------- */
var Masuk = {
  gambar: function () {
    $('#app').innerHTML = h`<div class="hal-masuk"><div class="kotak"><img src="${window.LOGO_NAMA || 'ikon/logo-nama.png'}" alt="Eka Akurasi Envitama" width="900" height="305"><h1>Integrasi Cabang Ekalab</h1><p>Alur order, LHU, invoice, dan bagi hasil dalam satu tempat.</p>
      ${DEMO ? h`<div class="akun-demo"><b>Mode demo: pilih peran untuk mencoba</b>${Demo.akun.map(function (a) { return h`<button class="btn" data-a="masukDemo" data-id="${a[0]}">${a[1]}</button>`; })}</div>` : h`<form id="fMasuk">${fld('Nama pengguna atau email', 'u', { wajib: true, ac: 'username' })}${fld('Kata sandi', 's', { t: 'password', wajib: true, ac: 'current-password' })}<p class="galat-form" role="alert"></p><button class="btn utama besar">Masuk</button></form><small>Lupa kata sandi? Hubungi Super Admin untuk mengatur ulang.</small>`}</div></div>`;
    var f = $('#fMasuk'); if (f) f.onsubmit = function (e) { e.preventDefault(); Masuk.kirim(f.u.value, f.s.value, $('button', f)); }; API.hangatkan();
  },
  kirim: function (u, s, b) {
    var g = $('.galat-form'); if (g) g.textContent = ''; if (b) { b.disabled = true; b.classList.add('muat'); }
    return Sesi.masuk(u, s).then(function () { Router.hal = ''; Router.gambar(); wajibGanti(); }, function (e) { if (b) { b.disabled = false; b.classList.remove('muat'); } if (g) g.textContent = e.message; else toast(e.message, 'buruk'); });
  }
};
function gantiSandi(kunci) {
  modal({ judul: kunci ? 'Buat kata sandi baru' : 'Ganti kata sandi', sub: kunci ? 'Demi keamanan, ganti sandi awal dari admin sebelum mulai bekerja.' : '', kunci: kunci, tombol: 'Simpan kata sandi', isi: h`${fld('Kata sandi lama', 'lama', { t: 'password', wajib: true, ac: 'current-password' })}${fld('Kata sandi baru', 'baru', { t: 'password', wajib: true, ac: 'new-password', ket: 'Minimal 8 karakter, memuat huruf dan angka.' })}${fld('Ulangi kata sandi baru', 'ulang', { t: 'password', wajib: true, ac: 'new-password' })}`,
    kirim: function (v, m) { if (!periksaForm(m)) return; if (v.baru !== v.ulang) return m.galat('Pengulangan kata sandi tidak sama.'); return API.kirim('auth.sandi', { lama: v.lama, baru: v.baru }, { tulis: true }).then(function (r) { Sesi.ganti(r.data.token); Sesi.me.wajibGanti = false; Simpan.isi('boot', Sesi.boot); m.tutup(); toast('Kata sandi diganti.'); }); } });
}
function wajibGanti() { if (Sesi.me && Sesi.me.wajibGanti) gantiSandi(true); }

/* ---------- pencarian global ---------- */
function bukaCari() {
  if ($('.cari-g')) return; var m = modal({ judul: 'Cari', isi: h`<div class="cari-g">${ikon('search')}<input autofocus placeholder="Pelanggan, nomor PO, ID order, registrasi lab, invoice…" aria-label="Kata kunci"></div><div class="hasil"></div>` }), i = $('.cari-g input', m.el), p = 0;
  var lukis = function () {
    var q = i.value.toLowerCase().trim(), a = menuSaya().filter(function (x) { return x[1].toLowerCase().indexOf(q) > -1; }).map(function (x) { return { ik: x[2], t: x[1], s: 'Menu', f: function () { Router.ke(x[0]); } }; });
    if (q) { a = Data.daftar('job').filter(cocok(q)).slice(0, 12).map(function (j) { return { ik: 'clipboard-list', t: j.Nama_Pelanggan, s: j.ID_Pekerjaan + ' · ' + j.No_PO_QL + (j.No_Registrasi_Lab ? ' · ' + j.No_Registrasi_Lab : ''), f: function () { Detail.buka(j.ID_Pekerjaan); } }; }).concat(Data.daftar('kontrak').filter(function (k) { return (k.Nama_Pelanggan + ' ' + k.Judul_Kontrak + ' ' + k.No_Kontrak_PO + ' ' + k.ID_Kontrak).toLowerCase().indexOf(q) > -1; }).slice(0, 5).map(function (k) { return { ik: 'file-text', t: k.Judul_Kontrak, s: 'Kontrak · ' + k.Nama_Pelanggan, f: function () { Router.ke('kontrak', { q: k.No_Kontrak_PO }); } }; }), a); }
    p = Math.min(p, Math.max(0, a.length - 1)); $('.hasil', m.el).innerHTML = a.length ? h`${a.map(function (x, n) { return h`<button type="button" class="${n === p ? 'aktif' : ''}" data-n="${n}">${ikon(x.ik)}<span><b>${x.t}</b><small>${x.s}</small></span></button>`; })}` : h`<p class="sunyi">Tidak ditemukan.</p>`; m.a = a;
  };
  var pilih = function (n) { var x = m.a[n]; if (x) { m.tutup(); x.f(); } };
  i.oninput = function () { p = 0; lukis(); }; m.el.addEventListener('keydown', function (e) { if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); p = Math.max(0, p + (e.key === 'ArrowDown' ? 1 : -1)); lukis(); } if (e.key === 'Enter') { e.preventDefault(); pilih(p); } });
  $('.hasil', m.el).onclick = function (e) { var b = e.target.closest('button'); if (b) pilih(+b.dataset.n); }; lukis(); i.focus();
}
function cocok(q) { q = (q || '').toLowerCase().trim(); return function (j) { return !q || [j.ID_Pekerjaan, j.Nama_Pelanggan, j.No_PO_QL, j.Jenis_Pengujian, j.No_Registrasi_Lab, j.No_Invoice, j.No_LHU_Final, j.Termin_Batch, j.Cabang_ID].join(' ').toLowerCase().indexOf(q) > -1; }; }

/* ---------- aksi klik umum (delegasi tunggal) ---------- */
var AKSI = {
  lipat: function () { var k = document.body.classList.toggle('sisi-kecil'); try { localStorage.setItem('sisi', k ? 'kecil' : ''); } catch (e) { } }, bukaLaci: function () { document.body.classList.add('laci-buka'); }, tutupLaci: tutupLaci, cari: bukaCari,
  segarkan: function (el) { var i = $('svg', el); i.classList.add('berputar'); (saya('SA') ? API.kirim('admin.segarkan') : Promise.resolve()).then(function () { Admin.d = null; return Data.muat(Data.perluMuat(), true); }).then(function () { toast('Data sudah yang terbaru.'); }, function (e) { toast(e.message, 'buruk'); }).then(function () { i.classList.remove('berputar'); }); },
  lonceng: function () { var t = tugas(); modal({ judul: 'Tugas saya', isi: t.length ? h`<div class="hasil">${t.map(function (x) { return h`<button type="button" data-tutup data-a="tugas" data-id="${x.menu}" data-v="${x.seg}"><b class="bdg">${x.n}</b><span><b>${x.label.charAt(0).toUpperCase() + x.label.slice(1)}</b></span>${ikon('chevron-right')}</button>`; })}</div>` : kosong('Semua beres', 'Tidak ada pekerjaan yang menunggu Anda.') }); },
  tugas: function (el) { Router.ke(el.dataset.id, { seg: el.dataset.v, h: 0 }); },
  profil: function () { var m = Sesi.me; modal({ judul: m.nama, sub: m.peran, isi: h`<dl class="rinci"><dt>Nama pengguna</dt><dd>${m.username}</dd><dt>Email</dt><dd>${m.email || 'Belum diisi'}</dd><dt>Cabang</dt><dd>${Sesi.namaCabang(m.cabang)}</dd><dt>Versi aplikasi</dt><dd>${VERSI}</dd></dl>`, kaki: m.id === 'darurat' ? '' : h`<button type="button" class="btn" data-tutup data-a="gantiSandi">${ikon('key-round')}Ganti kata sandi</button>` }); }, gantiSandi: function () { gantiSandi(false); },
  keluar: function () { var j = function () { Sesi.keluar(); }; if (Data.tertunda || Unggah.a.length) yakin('Keluar sekarang?', 'Masih ada data yang sedang disimpan atau diunggah. Bila keluar, proses itu bisa terputus.', 'Tetap keluar', j, true); else j(); },
  masukDemo: function (el) { Masuk.kirim(el.dataset.id, 'demo'); },
  urut: function (el) { var s = HST[el.dataset.id], i = +el.dataset.i; if (s.u === i) { if (s.b) { delete s.u; s.b = false; } else s.b = true; } else { s.u = i; s.b = false; } Router.isi(); },
  hal: function (el) { HST[el.dataset.id].h += +el.dataset.i; Router.isi(); }, segmen: function (el) { var s = HST[el.dataset.id] = HST[el.dataset.id] || {}; s.seg = el.dataset.v; s.h = 0; if (HST['t_' + el.dataset.id]) HST['t_' + el.dataset.id].h = 0; Router.isi(); },
  ke: function (el) { Router.ke(el.dataset.id, el.dataset.v ? JSON.parse(el.dataset.v) : null); },
  ugUlang: function (el) { Unggah.kerjakan(Unggah.a.filter(function (x) { return x.k === el.dataset.id; })[0]); }, ugBatal: function (el) { Unggah.a = Unggah.a.filter(function (x) { return x.k !== el.dataset.id; }); Unggah.gambar(); }
};
document.addEventListener('click', function (e) { var a = e.target.closest('[data-a]'); if (!a || a.disabled) return; var f = AKSI[a.dataset.a]; if (f) { if (a.tagName !== 'A') e.preventDefault(); f(a, e); } });
document.addEventListener('keydown', function (e) {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k' && Sesi.me) { e.preventDefault(); bukaCari(); }
  if (e.key === 'Escape') { var m = MODAL[MODAL.length - 1]; if (m && !m.o.kunci) { if (m.el.dataset.kotor && m.o.kirim) m.galat('Isian belum disimpan. Klik Batal bila ingin menutup.'); else m.tutup(); } else tutupLaci(); }
  if ((e.key === 'Enter' || e.key === ' ') && e.target.matches && e.target.matches('tr[data-a]')) { e.preventDefault(); e.target.click(); }
  if (e.key === 'Tab' && MODAL.length) { var w = MODAL[MODAL.length - 1].el, f = $$('button,input,select,textarea,a[href],[tabindex="0"]', w).filter(function (x) { return !x.disabled && x.offsetParent; }); if (!f.length) return; if (!w.contains(document.activeElement)) { e.preventDefault(); f[0].focus(); } else if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); } else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); } }
});
/* Filter halaman: data-ubah="hal.kunci" menyimpan nilai ke HST lalu menggambar ulang dari memori */
function ubahFilter(e) { var u = e.target.dataset && e.target.dataset.ubah; if (!u) return; if (u === 'gantiPeran') { var v = e.target.value; Data.kosongkan(); tutupSemua(); HST = {}; $('#app').innerHTML = ''; return Masuk.kirim(v, 'demo'); } if (UBAH[u]) return UBAH[u](e.target, e); var p = u.split('.'), s = HST[p[0]] = HST[p[0]] || {}; s[p[1]] = e.target.value; s.h = 0; if (HST['t_' + p[0]]) HST['t_' + p[0]].h = 0; Router.isi(); }
var UBAH = {}; document.addEventListener('input', function (e) { if (e.target.tagName === 'INPUT' && e.target.type !== 'date') ubahFilter(e); }); document.addEventListener('change', function (e) { if (e.target.tagName === 'SELECT' || e.target.type === 'date') ubahFilter(e); });
/* Niat: kursor/jari mendekati baris order → dokumennya diambil lebih dulu */
var niat = tunda(function (id) { if (Sesi.me && id && !Data.dokumen[id] && Data.cari('job', id)) Data.dok(id).catch(function () { }); }, 90);
document.addEventListener('pointerover', function (e) { var r = e.target.closest && e.target.closest('tr[data-a="detail"]'); niat(r ? r.dataset.id : ''); }, { passive: true });
window.addEventListener('hashchange', function () { Router.gambar(); });
window.addEventListener('online', function () { Lencana.jaringan(true); Data.cek(); }); window.addEventListener('offline', function () { Lencana.jaringan(false); });
/* Cek perubahan dari pengguna lain: 60 dtk saat aktif, 180 dtk saat diam, berhenti bila tab tersembunyi */
var gerakPada = Date.now(); ['pointerdown', 'keydown'].forEach(function (x) { document.addEventListener(x, function () { gerakPada = Date.now(); }, { passive: true }); });
setInterval(function () { if (document.hidden || !Sesi.me) return; if (Date.now() - Data.cekPada > (Date.now() - gerakPada > 120000 ? 180000 : 60000)) Data.cek(); }, 10000);
document.addEventListener('visibilitychange', function () { if (!document.hidden && Sesi.me) Data.cekBilaLama(); });

/* ---------- mulai: dengan sesi tersimpan, layar tampil dulu lalu disegarkan di latar ---------- */
document.addEventListener('DOMContentLoaded', function () {
  API.token = Simpan.ambil('token') || ''; var b = Simpan.ambil('boot');
  if (API.token && b) {
    Sesi.terapkan(b); var ada = Data.pulihkan(); Router.gambar(); wajibGanti();
    API.kirim('auth.boot').then(function (r) { var beda = JSON.stringify(r.data) !== JSON.stringify(b); Sesi.terapkan(r.data); if (beda) { $('#app').innerHTML = ''; Router.gambar(); } }).catch(function () { });
    if (!ada) Data.muat(Data.perluMuat()).catch(function (e) { if (Sesi.me) $('#isi').innerHTML = kosong('Data belum bisa dimuat', e.message, h`<button class="btn utama" data-a="segarkan">${ikon('refresh-cw')}Coba lagi</button>`); });
  } else Router.gambar();
  if ('serviceWorker' in navigator && !DEMO && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(function () { });
});
