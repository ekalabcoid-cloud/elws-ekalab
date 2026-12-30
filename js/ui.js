/* ui.js — toast, modal, formulir, tabel, grafik SVG. */
'use strict';
var HST = {};                                                       // keadaan filter/halaman per menu
function toast(p, jenis, aksi) {
  var t = document.createElement('div'); t.className = 'toast ' + (jenis || ''); t.setAttribute('role', jenis === 'buruk' ? 'alert' : 'status'); t.innerHTML = h`${ikon(jenis === 'buruk' ? 'circle-alert' : 'circle-check')}<span>${p}</span>${aksi ? h`<button class="btn kc">${aksi.label}</button>` : ''}`;
  if (aksi) $('button', t).onclick = function () { t.remove(); aksi.fn(); }; $('#toast').appendChild(t); setTimeout(function () { t.classList.add('pergi'); setTimeout(function () { t.remove(); }, 200); }, jenis === 'buruk' ? 7000 : 3200);
}
var Lencana = {
  latensi: function (ms) { var e = $('#latensi'); if (e) { e.lastChild.textContent = ms < 1000 ? ms + ' ms' : (ms / 1000).toFixed(1).replace('.', ',') + ' dtk'; e.dataset.s = ms < 1500 ? 'baik' : ms < 4000 ? 'sedang' : 'lambat'; } },
  jaringan: function (ok) { document.body.classList.toggle('luring', !ok); },
  sinkron: function () { var e = $('#sinkron'); if (e) e.hidden = !Data.tertunda; }
};

/* ---------- modal bertumpuk ---------- */
var MODAL = [];
function modal(o) {
  var w = document.createElement('div'), sebelum = document.activeElement; w.className = 'lapis ' + (o.laci ? 'laci' : '');
  w.innerHTML = h`<div class="modal ${o.lebar ? 'lebar' : ''}" role="dialog" aria-modal="true" aria-label="${o.judul}"><header><div><h2>${o.judul}</h2>${o.sub ? h`<p>${o.sub}</p>` : ''}</div>${o.kunci ? '' : h`<button class="btn ikonsaja" data-tutup aria-label="Tutup">${ikon('x')}</button>`}</header><form novalidate><div class="isi-modal">${o.isi}</div>${o.kirim || o.kaki ? h`<footer>${o.kaki || ''}<span class="galat-form" role="alert"></span>${o.kunci ? '' : h`<button type="button" class="btn" data-tutup>${o.kirim ? 'Batal' : 'Tutup'}</button>`}${o.kirim ? h`<button type="submit" class="btn utama ${o.bahaya ? 'bahaya' : ''}">${o.tombol || 'Simpan'}</button>` : ''}</footer>` : ''}</form></div>`;
  var m = { el: w, o: o, tutup: function () { if (MODAL.indexOf(m) < 0) return; MODAL.splice(MODAL.indexOf(m), 1); w.remove(); document.body.classList.toggle('ada-modal', !!MODAL.length); if (o.tutup) o.tutup(); if (sebelum && document.contains(sebelum)) sebelum.focus({ preventScroll: true }); } };
  w.addEventListener('mousedown', function (e) { if (e.target === w && !o.kunci && !w.dataset.kotor) m.tutup(); });
  w.addEventListener('click', function (e) { if (e.target.closest('[data-tutup]')) m.tutup(); });
  w.addEventListener('input', function (e) { if (o.kirim) w.dataset.kotor = '1'; var f = e.target.closest('.fld'); if (f) f.classList.remove('salah'); if (e.target.dataset.uang !== undefined) formatUang(e.target); if (o.ubah) o.ubah(m, e); });
  $('form', w).addEventListener('submit', function (e) { e.preventDefault(); if (!o.kirim) return; m.galat(''); var v = nilaiForm($('form', w)); var r = o.kirim(v, m, e.submitter); if (r && r.then) { var b = $('button[type=submit]', w); b.disabled = true; b.classList.add('muat'); r.then(function () { b.disabled = false; b.classList.remove('muat'); }, function (er) { b.disabled = false; b.classList.remove('muat'); m.gagal(er); }); } });
  m.galat = function (t) { var g = $('.galat-form', w); if (g) g.textContent = t; };
  m.gagal = function (er) { m.galat(er.message); Object.keys(er.fields || {}).forEach(function (k) { var i = $('[name="' + k + '"]', w); if (i) { var f = i.closest('.fld'); f.classList.add('salah'); $('.ket', f).textContent = er.fields[k]; i.focus(); } }); };
  document.body.appendChild(w); document.body.classList.add('ada-modal'); MODAL.push(m); if (o.pasang) o.pasang(m);
  var a = matchMedia('(pointer:fine)').matches && $('[autofocus],.isi-modal input:not([type=hidden]):not([type=file]):not([readonly]),.isi-modal textarea', w); if (a && o.kirim) a.focus({ preventScroll: true });
  return m;
}
function tutupSemua() { MODAL.slice().forEach(function (m) { m.tutup(); }); }
function yakin(judul, isi, tombol, fn, bahaya) { return modal({ judul: judul, isi: h`<p>${isi}</p>`, tombol: tombol, bahaya: bahaya, kirim: function (v, m) { m.tutup(); fn(); } }); }

/* ---------- formulir ---------- */
function fld(label, nama, o) {
  o = o || {}; var t = o.t || 'text', v = o.v === undefined || o.v === null ? '' : o.v, isi, id = 'f' + uid().slice(0, 6), at = mentah((o.wajib ? ' required aria-required="true"' : '') + (o.baca ? ' readonly' : ''));
  if (t === 'pilih') isi = h`<select id="${id}" name="${nama}"${at}>${o.opsi.map(function (x) { var a = Array.isArray(x) ? x : [x, x]; return h`<option value="${a[0]}"${String(a[0]) === String(v) ? mentah(' selected') : ''}>${a[1]}</option>`; })}</select>`;
  else if (t === 'panjang') isi = h`<textarea id="${id}" name="${nama}" rows="${o.baris || 3}" placeholder="${o.ph || ''}"${at}>${v}</textarea>`;
  else if (t === 'uang') isi = h`<div class="uang"><span>Rp</span><input id="${id}" name="${nama}" data-uang inputmode="numeric" autocomplete="off" value="${v === '' || (v === 0 && !o.nol) ? '' : angka(v)}" placeholder="0"${at}></div>`;
  else if (t === 'file') isi = h`<label class="berkas" for="${id}">${ikon('upload')}<span>${o.ph || 'Pilih berkas'}</span><input id="${id}" type="file" name="${nama}"${o.banyak ? mentah(' multiple') : ''} accept="${Object.keys(CC.MIME).map(function (e) { return '.' + e; }).join(',')}"></label>`;
  else if (t === 'cek') return h`<label class="cek ${o.k || ''}"><input type="checkbox" name="${nama}"${v ? mentah(' checked') : ''}><span>${label}</span></label>`;
  else isi = h`<input id="${id}" type="${t}" name="${nama}" value="${v}" placeholder="${o.ph || ''}"${o.maks ? mentah(' max="' + o.maks + '"') : ''}${o.ac ? mentah(' autocomplete="' + o.ac + '"') : ''}${o.list ? mentah(' list="' + o.list + '"') : ''}${at}>`;
  return h`<div class="fld ${o.k || ''}"><label for="${id}">${label}${o.wajib ? h`<i>*</i>` : ''}</label>${isi}${o.bawah || ''}<small class="ket" data-asli="${o.ket || ''}">${o.ket || ''}</small></div>`;
}
function uangDari(s) { var n = String(s).replace(/[^\d]/g, ''); return n ? Number(n) : 0; }
function formatUang(i) { var a = i.value.length - i.selectionStart, n = uangDari(i.value); i.value = n ? angka(n) : i.value.replace(/[^\d]/g, ''); var p = Math.max(0, i.value.length - a); try { i.setSelectionRange(p, p); } catch (e) { } }
function setUang(i, n) { i.value = n ? angka(n) : ''; }
function nilaiForm(f) { var o = {}; $$('[name]', f).forEach(function (i) { o[i.name] = i.type === 'file' ? Array.from(i.files) : i.type === 'checkbox' ? i.checked : i.type === 'radio' ? (i.checked ? i.value : o[i.name]) : i.dataset.uang !== undefined ? uangDari(i.value) : i.value.trim(); }); return o; }
/* Validasi cepat di layar sebelum dikirim: wajib diisi & berkas */
function periksaForm(m) {
  var salah = null; $$('[name]', m.el).forEach(function (i) {
    var f = i.closest('.fld'), p = ''; if (!f) return; if (i.required && (i.dataset.uang !== undefined ? !uangDari(i.value) : !i.value.trim())) p = 'Wajib diisi.';
    if (i.type === 'file') Array.from(i.files).some(function (x) { return (p = Unggah.periksa(x)); }); if (i.type === 'date' && i.max && i.value > i.max) p = 'Tidak boleh di masa depan.';
    f.classList.toggle('salah', !!p); $('.ket', f).textContent = p || $('.ket', f).dataset.asli; if (p && !salah) salah = i;
  });
  if (salah) { m.galat('Periksa kolom yang ditandai.'); salah.focus(); } return !salah;
}
document.addEventListener('change', function (e) { if (e.target.type === 'file') { var l = e.target.closest('.berkas'), n = e.target.files.length; l.classList.toggle('terisi', !!n); $('span', l).textContent = n > 1 ? n + ' berkas dipilih' : n ? e.target.files[0].name : 'Pilih berkas'; } });

/* ---------- lencana status ---------- */
var WARNA = { 'Draft': 'abu', 'Sampel Dikirim': 'biru', 'Sampel Diterima': 'biru', 'Analisis Lab': 'nila', 'Draft LHU Diunggah': 'kuning', 'Revisi LHU': 'merah', 'Draft LHU Disetujui': 'nila', 'Final LHU Terbit': 'toska', 'Approved Cabang': 'toska', 'Invoice Terbit': 'kuning', 'LHU Fisik Terkirim': 'kuning', 'Selesai': 'hijau', 'Lunas': 'hijau', 'Belum Dibayar': 'kuning', 'Terverifikasi Pusat': 'hijau', 'Menunggu Verifikasi Pusat': 'kuning', 'Disetujui Pusat': 'hijau', 'Ditolak': 'merah', 'Menunggu Approval Pusat': 'kuning', 'Tanpa Fee': 'abu', 'Aktif': 'hijau', 'Nonaktif': 'abu', 'Menunggu Persetujuan Cabang': 'kuning', 'Disetujui Cabang': 'toska', 'Revisi Cabang': 'merah', 'Selesai Dibayarkan': 'hijau', 'Baik': 'hijau', 'Kurang Baik': 'kuning', 'Rusak': 'merah', 'Minta Revisi Final': 'merah' };
var LABEL = { 'Draft': 'Belum Kirim Sampel', 'Minta Revisi Final': 'Minta Revisi LHU' };
function lencana(s, asli) { return s ? h`<span class="lc ${WARNA[s] || 'abu'}">${asli ? s : LABEL[s] || s}</span>` : ''; }

/* ---------- kartu & tabel ---------- */
function kartu(o, isi) { return h`<section class="kartu ${o.k || ''}"><header>${o.ik ? h`<span class="ubin">${ikon(o.ik)}</span>` : ''}<div class="jd"><h3>${o.judul}</h3>${o.sub ? h`<p>${o.sub}</p>` : ''}</div>${o.alat ? h`<div class="alat">${o.alat}</div>` : ''}</header><div class="dalam ${o.rapat ? 'rapat' : ''}">${isi}</div></section>`; }
function kosong(judul, isi, tombol) { return h`<div class="kosong">${ikon('inbox')}<b>${judul}</b><p>${isi}</p>${tombol || ''}</div>`; }
/* kolom: [{j:judul, f:fn(baris), k:kelas, u:fn urut}] ; tiap halaman 25 baris agar ribuan data tetap ringan */
function tabel(o) {
  var st = HST[o.id] = HST[o.id] || {}, rows = o.rows, uk = o.kolom[st.u], maks = Math.max(1, Math.ceil(rows.length / 25)); st.h = Math.min(st.h || 0, maks - 1);
  if (uk && uk.u) rows = rows.slice().sort(function (a, b) { var x = uk.u(a), y = uk.u(b); return (x < y ? -1 : x > y ? 1 : 0) * (st.b ? -1 : 1); });
  if (!rows.length) return o.kosong || kosong('Belum ada data', 'Data akan muncul di sini.');
  return h`<div class="tbl-w"><table class="tbl"><thead><tr>${o.kolom.map(function (k, i) { return h`<th class="${k.k || ''}">${k.u ? h`<button type="button" data-a="urut" data-id="${o.id}" data-i="${i}">${k.j}${ikon(st.u === i ? (st.b ? 'arrow-down' : 'arrow-up') : 'chevrons-up-down', 'kecil')}</button>` : k.j}</th>`; })}</tr></thead><tbody>${rows.slice(st.h * 25, st.h * 25 + 25).map(function (r) { return h`<tr class="${r._tunda ? 'tunda' : ''}"${o.klik ? h` data-a="${o.klik}" data-id="${o.kunci(r)}" tabindex="0"` : ''}>${o.kolom.map(function (k) { return h`<td class="${k.k || ''}" data-l="${k.j}">${k.f(r)}</td>`; })}</tr>`; })}</tbody>${o.kaki || ''}</table></div>${maks > 1 ? h`<nav class="hal"><span>${st.h * 25 + 1}–${Math.min(rows.length, st.h * 25 + 25)} dari ${angka(rows.length)}</span><button class="btn kc" data-a="hal" data-id="${o.id}" data-i="-1"${st.h ? '' : mentah(' disabled')}>Sebelumnya</button><button class="btn kc" data-a="hal" data-id="${o.id}" data-i="1"${st.h < maks - 1 ? '' : mentah(' disabled')}>Berikutnya</button></nav>` : ''}`;
}
function tabsegmen(id, daftar, aktif) { return h`<div class="segmen" role="tablist">${daftar.map(function (x) { return h`<button role="tab" aria-selected="${String(x[0] === aktif)}" data-a="segmen" data-id="${id}" data-v="${x[0]}">${x[1]}${x[2] !== undefined ? h`<b>${angka(x[2])}</b>` : ''}</button>`; })}</div>`; }

/* ---------- grafik SVG ---------- */
function skalaRapi(m) { if (m <= 0) return 4; var p = Math.pow(10, Math.floor(Math.log10(m))), n = m / p, r = (n <= 1 ? 1 : n <= 2 ? 2 : n <= 4 ? 4 : n <= 5 ? 5 : n <= 8 ? 8 : 10) * p; return Math.max(4, r); }
function sumbuY(maks, f, L, W, T, H) { return [0, 1, 2, 3, 4].map(function (i) { var y = T + H - H * i / 4; return '<line class="grid" x1="' + L + '" x2="' + W + '" y1="' + y + '" y2="' + y + '"/><text class="sb" x="' + (L - 8) + '" y="' + (y + 4) + '" text-anchor="end">' + esc(f(maks * i / 4)) + '</text>'; }).join(''); }
/* Area bertangga satu seri, dengan garis rata-rata */
function grafikTangga(d, f, nama) {
  var W = 640, L = 52, T = 14, H = 180, m = skalaRapi(Math.max.apply(null, d.map(function (x) { return x.v; }))), w = (W - L) / d.length, y = function (v) { return T + H - H * v / m; }, p = '', rata = d.reduce(function (a, x) { return a + x.v; }, 0) / d.length;
  d.forEach(function (x, i) { p += (i ? 'L' : 'M') + (L + i * w) + ' ' + y(x.v) + 'L' + (L + (i + 1) * w) + ' ' + y(x.v); });
  return mentah('<svg class="grafik" viewBox="0 0 ' + W + ' 222" role="img" aria-label="' + esc(nama + ': ' + d.map(function (x) { return x.l + ' ' + f(x.v); }).join(', ')) + '"><defs><linearGradient id="gA" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#0366B3" stop-opacity=".22"/><stop offset="1" stop-color="#0366B3" stop-opacity=".02"/></linearGradient></defs>' + sumbuY(m, f, L, W, T, H) + '<path d="' + p + 'L' + W + ' ' + (T + H) + 'L' + L + ' ' + (T + H) + 'Z" fill="url(#gA)"/><path d="' + p + '" fill="none" stroke="#0366B3" stroke-width="2"/>' + (rata ? '<line class="rata" x1="' + L + '" x2="' + W + '" y1="' + y(rata) + '" y2="' + y(rata) + '"/>' : '') + d.map(function (x, i) { return '<text class="sb" text-anchor="middle" x="' + (L + (i + .5) * w) + '" y="216">' + esc(x.l) + '</text><rect class="sasar" x="' + (L + i * w) + '" y="' + T + '" width="' + w + '" height="' + H + '" data-tip="' + esc(x.p || x.l) + '|' + esc(f(x.v, 1)) + '"/>'; }).join('') + '</svg>' + (rata ? '<p class="ket-grafik"><i class="putus"></i>Rata-rata ' + esc(f(rata, 1)) + '</p>' : ''));
}
/* Batang berpasangan dua seri */
function grafikBatang(d, seri, f) {
  var W = 420, L = 52, T = 14, H = 180, m = skalaRapi(Math.max.apply(null, d.map(function (x) { return Math.max(x.a, x.b); }))), w = (W - L) / d.length, b = Math.min(24, w * .3), W2 = ['#0366B3', '#009933'];
  var btg = function (x, v, c, tip) { var t = Math.max(v ? 2 : 0, H * v / m), r = Math.min(4, t), y = T + H - t; return '<path fill="' + c + '" d="M' + x + ' ' + (T + H) + 'V' + (y + r) + 'Q' + x + ' ' + y + ' ' + (x + r) + ' ' + y + 'H' + (x + b - r) + 'Q' + (x + b) + ' ' + y + ' ' + (x + b) + ' ' + (y + r) + 'V' + (T + H) + 'Z"/>'; };
  return mentah('<svg class="grafik" viewBox="0 0 ' + W + ' 222" role="img" aria-label="' + esc(d.map(function (x) { return x.l + ': ' + seri[0] + ' ' + f(x.a) + ', ' + seri[1] + ' ' + f(x.b); }).join('; ')) + '">' + sumbuY(m, f, L, W, T, H) + d.map(function (x, i) { var c = L + (i + .5) * w; return btg(c - b - 1, x.a, W2[0]) + btg(c + 1, x.b, W2[1]) + '<text class="sb" text-anchor="middle" x="' + c + '" y="216">' + esc(x.l) + '</text><rect class="sasar" x="' + (L + i * w) + '" y="' + T + '" width="' + w + '" height="' + H + '" data-tip="' + esc(x.p || x.l) + '|' + esc(seri[0] + ': ' + f(x.a, 1)) + '|' + esc(seri[1] + ': ' + f(x.b, 1)) + '"/>'; }).join('') + '</svg>');
}
(function () {
  var tip; document.addEventListener('pointermove', function (e) {
    var s = e.target.closest && e.target.closest('[data-tip]'); if (!s) { if (tip) tip.hidden = true; return; }
    if (!tip) { tip = document.createElement('div'); tip.className = 'tip'; document.body.appendChild(tip); } var a = s.dataset.tip.split('|'); tip.innerHTML = h`<small>${a[0]}</small>${a.slice(1).map(function (x) { return h`<b>${x}</b>`; })}`; tip.hidden = false; tip.style.left = Math.min(innerWidth - tip.offsetWidth - 8, e.clientX + 14) + 'px'; tip.style.top = Math.max(8, e.clientY - tip.offsetHeight - 10) + 'px';
  }, { passive: true });
})();
