// Balıkesir Kaya Tırmanış Rehberi — uygulama
"use strict";

/* ---------- Yardımcılar ---------- */
const $ = (s, k = document) => k.querySelector(s);
const $$ = (s, k = document) => [...k.querySelectorAll(s)];
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const kucuk = s => String(s).toLocaleLowerCase("tr");
const bugun = () => { const d = new Date(); return new Date(d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10); };

const IKON = {
  ara: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>',
  geri: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m15 5-7 7 7 7"/></svg>',
  yildiz: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/></svg>',
  tel: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2"/></svg>',
  indir: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v11m-5-5 5 5 5-5M5 20h14"/></svg>',
  yukle: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20V9m-5 5 5-5 5 5M5 4h14"/></svg>',
  harita: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11z"/><circle cx="12" cy="10" r="2.5"/></svg>',
};

/* ---------- Veri ---------- */
const SEKTORLER = [];
for (const b of BOLGELER) for (const s of b.sektorler) {
  s.bolge = b;
  s.rotalar.forEach((r, i) => { r.sektor = s; r.sira = i; r.id = `${s.id}:${r.no}:${r.isim}`; });
  SEKTORLER.push(s);
}
const TUM_ROTALAR = SEKTORLER.flatMap(s => s.rotalar);
// Topo fotoğrafındaki numara daireleri: resim → [{x, y, c, rotalar: [...]}]. Aynı dairedeki rotalar (5-6, iki 14) birlikte.
const TOPO_NOKTALAR = {};
for (const r of TUM_ROTALAR) {
  if (!r.topo) continue;
  const liste = TOPO_NOKTALAR[r.sektor.topo_resim] ||= [];
  const [x, y, c] = r.topo;
  const var_ = liste.find(n => n.x === x && n.y === y);
  var_ ? var_.rotalar.push(r) : liste.push({ x, y, c, rotalar: [r] });
}
const sektorBul = id => SEKTORLER.find(s => s.id === id);

// Fransız derecesini sıralanabilir sayıya çevirir (4+, 5a, 6b+ ...). Derece yoksa null.
function deger(fr) {
  const m = /^(\d)([abc])?(\+)?$/.exec(String(fr).trim());
  if (!m) return null;
  return +m[1] * 10 + (m[2] ? { a: 0, b: 3, c: 6 }[m[2]] : 3) + (m[3] ? 1 : 0);
}
function bant(fr) {
  const v = deger(fr);
  if (v === null) return "b0";
  if (v < 56) return "b1";   // 5c altı
  if (v < 60) return "b2";   // 5c, 5c+
  if (v < 66) return "b3";   // 6a - 6b+
  return "b4";               // 6c ve üstü
}
// Önce UIAA, altında Fransız derecesi. Renk zorluğa göre.
function dereceRozet(r, sinif = "derece") {
  if (!r.uiaa && !r.fr) return `<span class="${sinif} b0" aria-label="Derece yok">?</span>`;
  const ust = r.uiaa || r.fr, alt = r.uiaa ? r.fr : "";
  return `<span class="${sinif} ${bant(r.fr)}${ust.length > 4 ? " kucuk-yazi" : ""}">${esc(ust)}${alt ? `<small>${esc(alt)}</small>` : ""}</span>`;
}
const dereceYazi = r => r.uiaa && r.fr ? `${r.uiaa} (${r.fr})` : (r.uiaa || r.fr || "");
const deg = v => esc(v ?? "");   // rehberde boşsa boş kalır
function olcu(r) {
  const p = [];
  if (r.metre) p.push(`${esc(r.metre)} m`);
  if (r.bolt) p.push(`${esc(r.bolt)} bolt`);
  return p.join(" · ");
}

/* ---------- Defter (telefonda saklanan kişisel kayıtlar) ---------- */
const ANAHTAR = "kaya-defter-v1";
let DEFTER = {};
try { DEFTER = JSON.parse(localStorage.getItem(ANAHTAR) || "{}").rotalar || {}; } catch { DEFTER = {}; }
let kalicilikIstendi = false;
function defterKaydet() {
  try {
    localStorage.setItem(ANAHTAR, JSON.stringify({ surum: 1, rotalar: DEFTER }));
    if (!kalicilikIstendi && navigator.storage?.persist) { kalicilikIstendi = true; navigator.storage.persist(); }
    return true;
  } catch { bildir("Kaydedilemedi. Telefonda yer kalmamış olabilir."); return false; }
}
function kayitAl(id) { return DEFTER[id] || null; }
// Kayıt: { proje, fav, not, gecmis: [{ tarih, tur: "toprope"|"lider", stil: "dusme"|"temiz"|"flash"|"onsight" }] }
// Ayrıca geçmişten türetilen: toprope / lider (o şekildeki en iyi çıkış), tarih (en son tırmanış)
const STIL_SIRA = { dusme: 1, temiz: 2, flash: 3, onsight: 4 };
function turet(k) {
  const g = k.gecmis || [];
  const enIyi = tur => g.filter(e => e.tur === tur).reduce((a, e) => !a || STIL_SIRA[e.stil] > STIL_SIRA[a] ? e.stil : a, "");
  k.toprope = enIyi("toprope"); k.lider = enIyi("lider");
  k.tarih = g.reduce((a, e) => (e.tarih || "") > a ? e.tarih : a, "");
  return k;
}
function kayitYaz(id, kayit) {
  turet(kayit);
  const bosMu = !kayit.proje && !(kayit.gecmis || []).length && !kayit.not && !kayit.fav;
  if (bosMu) delete DEFTER[id]; else DEFTER[id] = kayit;
  return defterKaydet();
}

// Eski sürümlerden kalan bir kaydı yeni düzene çevirir (hiçbir bilgi kaybolmaz)
function eskiKaydiCevir(k) {
  if ("durum" in k) {   // 1. sürüm: tek durum
    const y = { proje: k.durum === "proje", toprope: "", lider: "", tarih: k.tarih || "", not: k.not || "", fav: !!k.fav };
    if (k.durum === "toprope") y.toprope = k.temiz ? "temiz" : "dusme";
    if (k.durum === "lider") y.lider = k.temiz ? "temiz" : "dusme";
    if (k.durum === "flash" || k.durum === "onsight") y.lider = k.durum;
    k = y;
  }
  if (!Array.isArray(k.gecmis)) {   // 2. sürüm: top-rope ve lider tek tek → geçmişin ilk kayıtları
    k.gecmis = [];
    if (k.toprope) k.gecmis.push({ tarih: k.tarih || "", tur: "toprope", stil: k.toprope });
    if (k.lider) k.gecmis.push({ tarih: k.tarih || "", tur: "lider", stil: k.lider });
  }
  return turet(k);
}
for (const id of Object.keys(DEFTER)) DEFTER[id] = eskiKaydiCevir(DEFTER[id]);

const TEMIZ = ["temiz", "flash", "onsight"];
const tamamlandi = k => !!k && TEMIZ.includes(k.lider);
const topropeTemiz = k => !!k && TEMIZ.includes(k.toprope);
const LIDER_AD = { dusme: "Lider", temiz: "Redpoint", flash: "Flash", onsight: "Onsight" };
const TOPROPE_AD = { dusme: "Top-rope", temiz: "Top-rope temiz", flash: "Top-rope flash", onsight: "Top-rope onsight" };
function durumRozet(r) {
  const k = kayitAl(r.id);
  if (!k) return "";
  let h = k.fav ? `<span class="yildiz" aria-label="Favori">${IKON.yildiz}</span>` : "";
  if (k.lider) h += `<span class="durum ${k.lider === "dusme" ? "d-kirli" : "d-tamam"}">${LIDER_AD[k.lider]}</span>`;
  else if (k.toprope) h += `<span class="durum ${k.toprope === "dusme" ? "d-kirli" : "d-toprope"}">${TOPROPE_AD[k.toprope]}</span>`;
  else if (k.proje) h += `<span class="durum d-kirli">Proje</span>`;
  return h;
}

/* ---------- Ekran parçaları ---------- */
const ekran = $("#ekran");
function bar(geriHref, yol, baslik, sag = "") {
  return `<header class="bar">
    ${geriHref ? `<a class="geri" href="${geriHref}" aria-label="Geri">${IKON.geri}</a>` : ""}
    <div>${yol ? `<p class="yol">${esc(yol)}</p>` : ""}<h1>${esc(baslik)}</h1></div>${sag}</header>`;
}
function rotaSatiri(r, sektorGoster = false) {
  return `<li><a class="rota" href="#/rota/${r.sektor.id}/${r.sira}">
    <span class="no" aria-label="${esc(r.no)} numara">${esc(r.no)}</span>
    <span class="ad">${esc(r.isim)}<small>${sektorGoster ? esc(r.sektor.ad) + (olcu(r) ? " · " : "") : ""}${olcu(r)}</small></span>
    ${durumRozet(r)}${dereceRozet(r)}
  </a></li>`;
}
function fotoDugmesi(src, alt) {
  return `<button type="button" class="foto-dugme" data-foto="${esc(src)}" data-alt="${esc(alt)}">
    <img src="${esc(src)}" alt="${esc(alt)}" loading="lazy"><span>${TOPO_NOKTALAR[src] ? "Büyüt, numaraya dokun" : "Dokun, büyüt"}</span></button>`;
}
function derecAraligi(s) {
  const v = s.rotalar.filter(r => deger(r.fr) !== null && r.uiaa).sort((a, b) => deger(a.fr) - deger(b.fr));
  if (!v.length) return "";
  const a = v[0].uiaa, b = v[v.length - 1].uiaa;
  return a === b ? a : `${a} – ${b}`;
}

/* ---------- iPhone / kurulum ipucu ---------- */
const iOS = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
const kurulu = matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
let kurulumOlayi = null;
addEventListener("beforeinstallprompt", e => { e.preventDefault(); kurulumOlayi = e; if (aktifSayfa === "ana") goster(); });
function ipucuKapaliMi() { try { return localStorage.getItem("kaya-ipucu-kapali") === "1"; } catch { return false; } }
function kurulumIpucu() {
  if (kurulu) return "";
  if (iOS && !ipucuKapaliMi()) return `<div class="ipucu"><p><b>iPhone'da kayıtların silinmesin.</b> Alttaki Paylaş düğmesine dokun, sonra "Ana Ekrana Ekle"yi seç. Uygulamayı hep ana ekrandaki simgeden aç.</p><button type="button" class="kapat" data-ipucu-kapat>Tamam, anladım</button></div>`;
  if (kurulumOlayi) return `<div class="dugmeler"><button type="button" class="dugme ana" data-kur>Uygulamayı telefona yükle</button></div>`;
  return "";
}

/* ---------- Sayfalar ---------- */
let aktifSayfa = "";
let aramaMetni = "";
const filtreler = {}; // sektör id -> filtre

function sayfaAna() {
  aktifSayfa = "ana";
  const kayitlar = TUM_ROTALAR.map(r => [r, kayitAl(r.id)]);
  const tamam = kayitlar.filter(([, k]) => tamamlandi(k));
  const enZor = tamam.map(([r]) => r).filter(r => deger(r.fr) !== null).sort((a, b) => deger(b.fr) - deger(a.fr))[0];
  const ozet = tamam.length
    ? `<b>${tamam.length}</b> rota tamamladın <span class="sag">${enZor ? "en zor " + esc(dereceYazi(enZor)) : ""}</span>`
    : `<span class="sag" style="margin-left:0">${TUM_ROTALAR.length} rota, ${SEKTORLER.length} sektör</span>`;
  document.title = "Balıkesir Kaya Tırmanış Rehberi";
  ekran.innerHTML = `
    <header class="ust"><h1 class="logo">Balıkesir<br>Kaya Tırmanış<br>Rehberi</h1><p class="alt">2026</p></header>
    <label class="arama">${IKON.ara}<span class="gizli">Ara</span><input type="search" id="ara" placeholder="Rota ya da sektör ara" value="${esc(aramaMetni)}" autocomplete="off" enterkeyhint="search"></label>
    <div id="ana-icerik"></div>`;
  anaIcerik(ozet);
  $("#ara").addEventListener("input", e => { aramaMetni = e.target.value; anaIcerik(ozet); });
}
function anaIcerik(ozet) {
  const kap = $("#ana-icerik");
  const q = kucuk(aramaMetni.trim());
  if (q) {
    const sektorler = SEKTORLER.filter(s => kucuk(s.ad).includes(q));
    const rotalar = TUM_ROTALAR.filter(r => kucuk(r.isim).includes(q));
    kap.innerHTML = (sektorler.length ? `<h2 class="bolum-baslik">Sektörler</h2><ul class="liste">${sektorler.map(s =>
      `<li><a class="liste-oge" href="#/sektor/${s.id}"><span class="ad">${esc(s.ad)}<small>${esc(s.bolge.ad)} · ${s.rotalar.length} rota</small></span><span class="ok">${IKON.geri}</span></a></li>`).join("")}</ul>` : "")
      + (rotalar.length ? `<h2 class="bolum-baslik">Rotalar</h2><ol class="rotalar">${rotalar.map(r => rotaSatiri(r, true)).join("")}</ol>` : "")
      + (!sektorler.length && !rotalar.length ? `<p class="bos">"${esc(aramaMetni)}" ile eşleşen rota ya da sektör yok.</p>` : "");
    return;
  }
  kap.innerHTML = `
    <div class="ozet">${ozet}</div>
    ${kurulumIpucu()}
    <section class="pdf" aria-labelledby="pdf-baslik">
      <div class="pdf-ikon" aria-hidden="true">PDF</div>
      <div class="pdf-yazi"><h2 id="pdf-baslik">Rehberin tamamı</h2><p>Balıkesir Kaya Tırmanış Rehberi 2026 · 25 sayfa · 24 MB</p></div>
      <div class="pdf-dugmeler">
        <a class="dugme ana" href="rehber-2026.pdf" target="_blank" rel="noopener">Aç</a>
        <a class="dugme" href="rehber-2026.pdf" download="Balikesir-Kaya-Tirmanis-Rehberi-2026.pdf">${IKON.indir} İndir</a>
      </div>
    </section>
    <ul class="bolgeler">${BOLGELER.map(b => {
      const n = b.sektorler.reduce((t, s) => t + s.rotalar.length, 0);
      return `<li><a class="bolge" href="#/bolge/${b.id}"><img src="${b.kapak}" alt=""><div class="bolge-yazi"><h2>${esc(b.ad)}</h2><p>${b.sektorler.length} sektör · ${n} rota</p></div></a></li>`;
    }).join("")}</ul>
    <ul class="liste">
      <li><a class="liste-oge" href="#/hikayeler"><span class="ad">Sektör isimleri ve Balıkesirin değerleri<small>Rehberin 23. ve 24. sayfaları</small></span><span class="ok">${IKON.geri}</span></a></li>
      <li><a class="liste-oge" href="#/kapak"><span class="ad">Rehberin kapağı<small>Balıkesir Kaya Tırmanış Rehberi</small></span><span class="ok">${IKON.geri}</span></a></li>
    </ul>`;
}

function sayfaBolge(id) {
  const b = BOLGELER.find(x => x.id === id);
  if (!b) return sayfaYok();
  aktifSayfa = "bolge";
  document.title = b.ad + " · Balıkesir Kaya Tırmanış Rehberi";
  ekran.innerHTML = `${bar("#/", "Bölge", b.ad)}
    <figure class="harita">
      ${b.harita.map((h, i) => `<div class="harita-kap">
        <img src="${h.resim}" alt="${esc(b.ad)} bölgesi${b.harita.length > 1 ? " " + (i + 1) + ". kısım" : ""}, sektörler işaretli">
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" role="group" aria-label="Sektörler">${Object.entries(h.alanlar).map(([sid, pts]) =>
          `<a href="#/sektor/${sid}" aria-label="${esc(sektorBul(sid).ad)}"><polygon points="${pts}"/></a>`).join("")}</svg>
      </div>`).join("")}
      <figcaption>${b.sektorler.length > 1 ? "Fotoğrafta bir sektöre dokun" : "Fotoğrafa dokun, sektör açılsın"}
        <button type="button" class="buyut" data-foto="${esc(b.sayfalar.find(x => /s04|s14/.test(x)) || b.harita[0].resim)}" data-alt="${esc(b.ad)} bölgesi">Büyüt</button></figcaption>
    </figure>
    <h2 class="bolum-baslik">Sektörler</h2>
    <ul class="liste">${b.sektorler.map(s => {
      const yapilan = s.rotalar.filter(r => tamamlandi(kayitAl(r.id))).length;
      const ara = derecAraligi(s);
      return `<li><a class="liste-oge" href="#/sektor/${s.id}"><span class="ad">${esc(s.ad)}<small>${s.rotalar.length} rota${ara ? " · " + esc(ara) : ""}${yapilan ? ` · ${yapilan} tamamladın` : ""}</small></span><span class="ok">${IKON.geri}</span></a></li>`;
    }).join("")}</ul>
    <h2 class="bolum-baslik">Ulaşım ve harita</h2>
    <div class="metin-kutu">
      ${b.ulasim_baslik ? `<p class="metin-baslik">${esc(b.ulasim_baslik)}</p>` : ""}
      <p class="metin">${esc(b.ulasim)}</p>
      <p class="kaynak">Rehber, ${b.ulasim_sayfa}. sayfa</p>
    </div>
    <div class="dugmeler"><a class="dugme ana" href="${esc(b.harita_link)}" target="_blank" rel="noopener">${IKON.harita} Haritada aç</a></div>
    <div class="fotolar">${b.sayfalar.map((s, i) => fotoDugmesi(s, `${b.ad} ulaşım ve harita ${i + 1}`)).join("")}</div>
    ${b.kapak_tam ? `<h2 class="bolum-baslik">Rehberin ${esc(b.ad)} sayfası</h2><div class="fotolar">${fotoDugmesi(b.kapak_tam, `${b.ad}: rehberdeki bölge kapağı`)}</div>` : ""}`;
}

function sayfaSektor(id) {
  const s = sektorBul(id);
  if (!s) return sayfaYok();
  aktifSayfa = "sektor";
  document.title = s.ad + " · Balıkesir Kaya Tırmanış Rehberi";
  const f = filtreler[id] || "hepsi";
  const secenekler = [["hepsi", "Hepsi"], ["kolay", "VI ve altı"], ["orta", "VI+ – VII+"], ["zor", "VIII- ve üstü"], ["proje", "Derecesiz"]];
  const uygun = r => {
    const v = deger(r.fr);
    return f === "hepsi" || (f === "kolay" && v !== null && v < 60) || (f === "orta" && v !== null && v >= 60 && v < 66)
      || (f === "zor" && v !== null && v >= 66) || (f === "proje" && v === null);
  };
  const varMi = k => k === "hepsi" || s.rotalar.some(r => { const v = deger(r.fr);
    return (k === "kolay" && v !== null && v < 60) || (k === "orta" && v !== null && v >= 60 && v < 66) || (k === "zor" && v !== null && v >= 66) || (k === "proje" && v === null); });
  const liste = s.rotalar.filter(uygun);
  ekran.innerHTML = `${bar("#/bolge/" + s.bolge.id, s.bolge.ad, s.ad)}
    <div class="fotolar">${s.foto.map((src, i) => fotoDugmesi(src, `${s.ad} sektörü fotoğrafı${s.foto.length > 1 ? " " + (i + 1) : ""}`)).join("")}</div>
    ${s.not ? `<p class="not-kutu">${esc(s.not)}</p>` : ""}
    ${(h => h ? `<details class="hikaye"><summary>İsmin hikâyesi</summary><h3>${esc(h.baslik)}</h3><p class="metin">${esc(h.metin)}</p><p class="kaynak">Rehber, ${h.sayfa}. sayfa</p></details>` : "")(HIKAYELER.find(h => h.sektorler.includes(s.id)))}
    <div class="filtre" role="group" aria-label="Derece filtresi">${secenekler.filter(([k]) => varMi(k)).map(([k, a]) =>
      `<button type="button" data-filtre="${k}" aria-pressed="${k === f}">${a}</button>`).join("")}</div>
    ${liste.length ? `<ol class="rotalar">${liste.map(r => rotaSatiri(r)).join("")}</ol>` : `<p class="bos">Bu derecede rota yok.</p>`}`;
  $$("[data-filtre]").forEach(b => b.onclick = () => { filtreler[id] = b.dataset.filtre; sayfaSektor(id); });
}

function sayfaRota(sektorId, sira) {
  const s = sektorBul(sektorId), r = s?.rotalar[+sira];
  if (!r) return sayfaYok();
  aktifSayfa = "rota";
  document.title = r.isim + " · Balıkesir Kaya Tırmanış Rehberi";
  const eski = kayitAl(r.id) || {};
  const k = { proje: false, toprope: "", lider: "", tarih: "", not: "", fav: false, ...eski, gecmis: [...(eski.gecmis || [])] };
  const ust = r.uiaa || r.fr;
  const buyuk = !ust ? `<b>?</b><span>Derece yok</span>`
    : `<b class="${ust.length > 4 ? "uzun" : ""}">${esc(ust)}</b>${r.uiaa && r.fr ? `<span>${esc(r.fr)}</span>` : ""}`;
  ekran.innerHTML = `${bar("#/sektor/" + s.id, `${s.ad} · ${r.no} numara`, r.isim)}
    <div class="kunye">
      <div class="buyuk-derece ${bant(r.fr)}">${buyuk}</div>
      <dl>
        <div><dt>Boy</dt><dd>${r.metre ? esc(r.metre) + (r.metre === "?" ? "" : " m") : ""}</dd></div>
        <div><dt>Bolt</dt><dd>${deg(r.bolt)}</dd></div>
        <div class="genis"><dt>Rotayı açan / ilk çıkış</dt><dd>${deg(r.acan)}</dd></div>
        <div><dt>Tarih</dt><dd>${deg(r.yil)}</dd></div>
        <div><dt>Rehberde</dt><dd>${esc(r.sayfa)}. sayfa</dd></div>
      </dl>
    </div>
    <section class="rota-defter" aria-labelledby="rd-baslik">
      <h2 class="gizli" id="rd-baslik">Defterim</h2>
      <div class="durum-satir" id="durum-satir"></div>
      <button type="button" class="tirmandim" id="tirmandim">+ Tırmandım</button>
      <div class="kucuk-dugmeler">
        <button type="button" id="fav" aria-pressed="${k.fav}">${IKON.yildiz} Favori</button>
        <button type="button" id="proje" aria-pressed="${k.proje}">Proje</button>
        <button type="button" id="not-ac" aria-expanded="false" aria-controls="not-kutu">Not</button>
      </div>
      <p class="not-onizleme" id="not-onizleme" hidden></p>
      <div id="not-kutu" class="not-kutu" hidden><textarea id="not" rows="3" aria-label="Not">${esc(k.not)}</textarea></div>
      <ol class="gecmis-kisa" id="gecmis" aria-label="Tırmanış geçmişi"></ol>
      <button type="button" class="sil" id="sil" hidden>Bu rotanın bütün kayıtlarını sil</button>
    </section>
    ${r.topo ? `<section class="topo-yer" aria-labelledby="topo-baslik">
      <h2 class="bolum-baslik" id="topo-baslik">Topo'da yeri</h2>
      <button type="button" class="topo-tam" data-foto="${s.topo_resim}" data-alt="${esc(s.ad)} topo'su" data-vurgu="${r.topo[0]},${r.topo[1]}">
        <span class="topo-tam-ic"><img src="${s.topo_resim}" alt="${esc(s.ad)} topo'su, ${esc(r.no)} numara işaretli">
          <span class="topo-halka" aria-hidden="true" style="left:${r.topo[0]}%;top:${r.topo[1]}%;width:max(26px, ${(r.topo[2] * 0.705 * 2).toFixed(2)}%)"></span></span>
        <span class="topo-tam-etiket">Dokun, büyüt</span>
      </button>
      <p class="topo-alt">Parlayan daire: rehberin topo'sunda <b>${esc(r.no)}</b> numara</p>
    </section>` : ""}`;

  const yaz = mesaj => { if (kayitYaz(r.id, k) && mesaj) bildir(mesaj); };
  const tazele = () => {
    turet(k);
    // en iyi çıkış rozetleri
    const roz = [];
    if (k.lider) roz.push(`<span class="durum ${k.lider === "dusme" ? "d-kirli" : "d-tamam"}">${LIDER_AD[k.lider]}</span>`);
    if (k.toprope) roz.push(`<span class="durum ${k.toprope === "dusme" ? "d-kirli" : "d-toprope"}">${TOPROPE_AD[k.toprope]}</span>`);
    $("#durum-satir").innerHTML = k.gecmis.length
      ? `${roz.join("")}<small>${k.gecmis.length} tırmanış</small>`
      : `<small class="bos-yazi">Henüz tırmanış kaydın yok</small>`;
    // geçmiş: en yeni üstte
    const sirali = k.gecmis.map((e, i) => [e, i]).sort((a, b) => (b[0].tarih || "").localeCompare(a[0].tarih || "") || b[1] - a[1]);
    $("#gecmis").innerHTML = sirali.map(([e, i]) => `<li>
      <span class="g-tarih">${e.tarih ? esc(new Date(e.tarih + "T12:00").toLocaleDateString("tr-TR", { day: "numeric", month: "short", year: "numeric" })) : "Tarihsiz"}</span>
      <span class="g-ne">${e.tur === "lider" ? "Lider" : "Top-rope"} · <b class="${e.stil === "dusme" ? "" : "temiz"}">${stilAdi(e.tur, e.stil)}</b></span>
      <button type="button" class="g-sil" data-sil="${i}" aria-label="Bu tırmanışı sil">×</button></li>`).join("");
    // not
    const notAcik = !$("#not-kutu").hidden;
    $("#not-onizleme").hidden = notAcik || !k.not;
    $("#not-onizleme").textContent = k.not;
    $("#fav").setAttribute("aria-pressed", k.fav);
    $("#proje").setAttribute("aria-pressed", k.proje);
    $("#sil").hidden = !kayitAl(r.id);
  };
  $("#tirmandim").onclick = () => kayitPenceresiAc(r, giris => {
    k.gecmis.push(giris); yaz(`Kaydedildi: ${giris.tur === "lider" ? "Lider" : "Top-rope"} · ${stilAdi(giris.tur, giris.stil)}`); tazele();
  });
  $("#gecmis").onclick = e => {
    const b = e.target.closest("[data-sil]"); if (!b) return;
    if (!confirm("Bu tırmanış kaydı silinsin mi?")) return;
    k.gecmis.splice(+b.dataset.sil, 1); yaz("Silindi"); tazele();
  };
  $("#fav").onclick = () => { k.fav = !k.fav; yaz(k.fav ? "Favorilere eklendi" : "Favorilerden çıkarıldı"); tazele(); };
  $("#proje").onclick = () => { k.proje = !k.proje; yaz(k.proje ? "Proje olarak işaretlendi" : "Proje işareti kaldırıldı"); tazele(); };
  const notuAc = () => {
    $("#not-kutu").hidden = false; $("#not-ac").setAttribute("aria-expanded", "true");
    tazele(); $("#not").focus();
  };
  $("#not-ac").onclick = () => $("#not-kutu").hidden ? notuAc() : (($("#not-kutu").hidden = true), $("#not-ac").setAttribute("aria-expanded", "false"), tazele());
  $("#not-onizleme").onclick = notuAc;
  let zaman;
  $("#not").oninput = e => { k.not = e.target.value; clearTimeout(zaman); zaman = setTimeout(() => yaz(), 500); };
  $("#not").onblur = () => { clearTimeout(zaman); yaz(); };
  $("#sil").onclick = () => {
    if (!confirm("Bu rotadaki bütün kayıtlar (geçmiş, proje, not, favori) silinsin mi?")) return;
    delete DEFTER[r.id]; defterKaydet(); bildir("Kayıtlar silindi"); sayfaRota(sektorId, sira);
  };
  tazele();
}
const stilAdi = (tur, stil) => stil === "dusme" ? "Düşerek" : stil === "temiz" ? (tur === "lider" ? "Redpoint" : "Temiz") : stil === "flash" ? "Flash" : "Onsight";

/* ---------- "Nasıl tırmandın?" penceresi: şekil seçili gelir, sonuca dokununca kaydedilir ---------- */
const kp = $("#kayit-pencere");
let kpTur = "lider", kpKaydet = null, kpOdak = null;
try { kpTur = localStorage.getItem("kaya-son-tur") || "lider"; } catch {}
function kpTazele() {
  $$("[data-kp-tur]", kp).forEach(b => b.setAttribute("aria-checked", String(b.dataset.kpTur === kpTur)));
  $("[data-kp-stil='temiz']", kp).textContent = kpTur === "lider" ? "Redpoint" : "Temiz";
}
function kayitPenceresiAc(r, kaydet) {
  kpKaydet = kaydet; kpOdak = document.activeElement;
  $("#kp-rota").textContent = `${r.isim} · ${dereceYazi(r)}`;
  const tarih = $("#kp-tarih");
  tarih.value = bugun(); tarih.max = bugun(); tarih.hidden = true;
  $("#kp-tarih-yazi").textContent = "Tarih: bugün"; $("#kp-tarih-degistir").hidden = false;
  kpTazele();
  kp.hidden = false; document.body.style.overflow = "hidden";
  history.pushState({ kayit: true }, "");
  $(`[data-kp-tur='${kpTur}']`, kp).focus();
}
function kayitPenceresiKapat(geriGit = true) {
  if (kp.hidden) return;
  kp.hidden = true; document.body.style.overflow = "";
  if (geriGit && history.state?.kayit) history.back();
  kpOdak?.focus?.({ preventScroll: true });
}
$$("[data-kp-tur]", kp).forEach(b => b.onclick = () => {
  kpTur = b.dataset.kpTur; try { localStorage.setItem("kaya-son-tur", kpTur); } catch {}
  kpTazele();
});
$$("[data-kp-stil]", kp).forEach(b => b.onclick = () => {
  const giris = { tarih: $("#kp-tarih").value || bugun(), tur: kpTur, stil: b.dataset.kpStil };
  const kaydet = kpKaydet;
  kayitPenceresiKapat();
  kaydet?.(giris);
});
$("#kp-tarih-degistir").onclick = () => {
  $("#kp-tarih").hidden = false; $("#kp-tarih-degistir").hidden = true; $("#kp-tarih-yazi").textContent = "Tarih:";
  $("#kp-tarih").focus();
};
kp.addEventListener("click", e => { if (e.target.closest("[data-kp-kapat]")) kayitPenceresiKapat(); });
addEventListener("popstate", () => { if (!kp.hidden) kayitPenceresiKapat(false); });
addEventListener("keydown", e => { if (e.key === "Escape" && !kp.hidden) kayitPenceresiKapat(); });
addEventListener("hashchange", () => kayitPenceresiKapat(false));

/* ---------- Defterim: Liste ve İstatistik ---------- */
let defterGorunum = "liste";
let defterSecim = "tirmandiklarim";
let defterArama = "";
const temizMi = k => tamamlandi(k) || topropeTemiz(k);
// Liste seçimi: [anahtar, ad, koşul(kayıt)]
const DEFTER_SECIM = [
  ["tirmandiklarim", "Tırmandıklarım", k => (k.gecmis || []).length > 0],
  ["lider", "Lider", k => (k.gecmis || []).some(e => e.tur === "lider")],
  ["toprope", "Top-rope", k => (k.gecmis || []).some(e => e.tur === "toprope")],
  ["redpoint", "Redpoint", k => (k.gecmis || []).some(e => e.tur === "lider" && e.stil === "temiz")],
  ["flash", "Flash", k => (k.gecmis || []).some(e => e.stil === "flash")],
  ["onsight", "Onsight", k => (k.gecmis || []).some(e => e.stil === "onsight")],
  ["projeler", "Projeler", k => !!k.proje],
  ["favoriler", "Favoriler", k => !!k.fav],
];

function sayfaDefter() {
  aktifSayfa = "defter";
  document.title = "Defterim · Balıkesir Kaya Tırmanış Rehberi";
  ekran.innerHTML = `${bar("", "", "Defterim")}
    <div class="sekme2" role="tablist" aria-label="Defterim">
      <button type="button" role="tab" data-gorunum="liste" aria-selected="${defterGorunum === "liste"}">Liste</button>
      <button type="button" role="tab" data-gorunum="istatistik" aria-selected="${defterGorunum === "istatistik"}">İstatistik</button>
    </div>
    <div id="defter-icerik"></div>`;
  $$("[data-gorunum]").forEach(b => b.onclick = () => {
    defterGorunum = b.dataset.gorunum;
    $$("[data-gorunum]").forEach(x => x.setAttribute("aria-selected", String(x === b)));
    defterIcerik();
  });
  defterIcerik();
}
function defterIcerik() {
  defterGorunum === "liste" ? defterListeGorunumu() : defterIstatistik();
}

function defterListeGorunumu() {
  const kap = $("#defter-icerik");
  const sayi = d => TUM_ROTALAR.filter(r => { const k = kayitAl(r.id); return k && DEFTER_SECIM.find(x => x[0] === d)[2](k); }).length;
  const secenek = ([d, a]) => `<option value="${d}" ${defterSecim === d ? "selected" : ""}>${a} (${sayi(d)})</option>`;
  kap.innerHTML = `
    ${kurulumIpucu()}
    <div class="arama-satir">
      <label class="arama">${IKON.ara}<span class="gizli">Defterde ara</span><input type="search" id="defter-ara" placeholder="Rota ya da sektör ara" value="${esc(defterArama)}" autocomplete="off" enterkeyhint="search"></label>
    </div>
    <div class="liste-ust">
      <label class="secim-cip"><span class="gizli">Göster</span>
        <select id="defter-secim">
          ${secenek(DEFTER_SECIM[0])}
          <optgroup label="Tırmanış şekli">${DEFTER_SECIM.slice(1, 6).map(secenek).join("")}</optgroup>
          ${DEFTER_SECIM.slice(6).map(secenek).join("")}
        </select></label>
      <span id="defter-sayi"></span>
    </div>
    <div id="defter-liste"></div>`;
  $("#defter-ara").addEventListener("input", e => { defterArama = e.target.value; defterListe(); });
  $("#defter-secim").onchange = e => { defterSecim = e.target.value; defterListe(); };
  defterListe();
}

function defterListe() {
  const kap = $("#defter-liste"); if (!kap) return;
  const k = r => kayitAl(r.id);
  const kosul = DEFTER_SECIM.find(x => x[0] === defterSecim)[2];
  let liste = TUM_ROTALAR.filter(r => k(r) && kosul(k(r)));
  const toplam = liste.length;
  const q = kucuk(defterArama.trim());
  if (q) liste = liste.filter(r => kucuk(r.isim).includes(q) || kucuk(r.sektor.ad).includes(q) || kucuk(r.sektor.bolge.ad).includes(q));
  liste.sort((a, b) => (k(b).tarih || "").localeCompare(k(a).tarih || ""));   // en yeni üstte, tarihsiz sonda
  $("#defter-sayi").textContent = `${liste.length} rota`;
  if (!liste.length) {
    const bos = { tirmandiklarim: "Henüz tırmanış kaydın yok. Bir rotaya gir, “Tırmandım”a dokun.",
                  projeler: "Proje olarak işaretlediğin rota yok.", favoriler: "Favorilere eklediğin rota yok." }[defterSecim] || "Bu şekilde tırmandığın rota yok.";
    kap.innerHTML = `<p class="bos">${toplam && q ? `“${esc(defterArama)}” ile eşleşen kayıt yok.` : bos}</p>`;
    return;
  }
  kap.innerHTML = liste.map(r => {
    const x = k(r), alt = [esc(r.sektor.ad)];
    if (x.tarih) alt.push(esc(new Date(x.tarih + "T12:00").toLocaleDateString("tr-TR", { day: "numeric", month: "short" })));
    if ((x.gecmis || []).length > 1) alt.push(`${x.gecmis.length} tırmanış`);
    if (x.proje && defterSecim !== "projeler") alt.push("Proje");
    return `<a class="kayit" href="#/rota/${r.sektor.id}/${r.sira}">
      <div class="ad">${esc(r.isim)}<small>${alt.join(" · ")}</small></div>
      ${durumRozet(r)}${dereceRozet(r)}</a>`;
  }).join("");
}

function defterIstatistik() {
  const kap = $("#defter-icerik");
  const k = r => kayitAl(r.id);
  const kayitli = TUM_ROTALAR.filter(r => k(r));
  const lider = kayitli.filter(r => tamamlandi(k(r)));
  const toprope = kayitli.filter(r => topropeTemiz(k(r)));
  const enZor = lider.filter(r => deger(r.fr) !== null).sort((a, b) => deger(b.fr) - deger(a.fr))[0];
  // Derece piramidi: her rota bir kez (lider temizse lider, değilse top-rope temiz)
  const gruplar = new Map();
  for (const r of kayitli.filter(r => temizMi(k(r)) && deger(r.fr) !== null)) {
    const g = gruplar.get(deger(r.fr)) || { uiaa: r.uiaa, fr: r.fr, lider: 0, toprope: 0 };
    tamamlandi(k(r)) ? g.lider++ : g.toprope++;
    gruplar.set(deger(r.fr), g);
  }
  const piramit = [...gruplar.entries()].sort((a, b) => b[0] - a[0]).map(x => x[1]);
  const enCok = Math.max(1, ...piramit.map(g => g.lider + g.toprope));
  let sonYedek = "";
  try { sonYedek = localStorage.getItem("kaya-son-yedek") || ""; } catch {}
  kap.innerHTML = `
    <div class="sayilar">
      <div><b>${lider.length}</b><span>Lider</span></div>
      <div><b>${toprope.length}</b><span>Top-rope</span></div>
      <div><b class="${enZor && (enZor.uiaa || "").length > 5 ? "uzun" : ""}">${enZor ? esc(enZor.uiaa || enZor.fr) : "—"}</b><span>En zor lider${enZor && enZor.uiaa ? " · " + esc(enZor.fr) : ""}</span></div>
    </div>
    ${piramit.length ? `<section class="kart" aria-labelledby="piramit-baslik"><h2 id="piramit-baslik">Derece piramidi <small>Temiz çıkışlar</small></h2>
      <div class="piramit">${piramit.map(g => `
        <div class="p-satir" aria-label="${esc(g.uiaa)} ${esc(g.fr)}: ${g.lider} lider, ${g.toprope} top-rope">
          <span class="d">${esc(g.uiaa || g.fr)}<small>${g.uiaa ? esc(g.fr) : ""}</small></span>
          <span class="cubuk">${g.lider ? `<i class="l" style="width:${g.lider / enCok * 100}%"></i>` : ""}${g.toprope ? `<i class="t" style="width:${g.toprope / enCok * 100}%"></i>` : ""}</span>
          <span class="n">${g.lider + g.toprope}</span>
        </div>`).join("")}</div>
      <div class="lejant" aria-hidden="true"><span><i class="l"></i>Lider</span><span><i class="t"></i>Top-rope</span></div>
    </section>` : `<p class="bos">Temiz çıktığın rota oldukça burada derece piramidin oluşur.</p>`}
    <section class="kart" aria-labelledby="bolge-baslik"><h2 id="bolge-baslik">Bölgeler <small>Temiz çıktığın rotalar</small></h2>
      <div class="bolge-ilerleme">${BOLGELER.map(b => {
        const rotalar = b.sektorler.flatMap(s => s.rotalar), n = rotalar.filter(r => temizMi(k(r))).length;
        return `<a class="bi" href="#/bolge/${b.id}"><div>${esc(b.ad)} <span>${n} / ${rotalar.length}</span></div><div class="bar-dis"><i style="width:${n / rotalar.length * 100}%"></i></div></a>`;
      }).join("")}</div>
    </section>
    <details class="yedek">
      <summary><span><b>Yedekleme</b><small>${sonYedek ? "Son yedek: " + new Date(sonYedek).toLocaleDateString("tr-TR") : "Son yedek: hiç alınmadı"}</small></span></summary>
      <p>Kayıtların sadece bu telefonda durur. Telefonu değiştirmeden ya da sıfırlamadan önce yedeğini indir. Yeni telefonda "Yedekten geri yükle" ile geri getirirsin.</p>
      <div class="dugmeler">
        <button type="button" class="dugme" id="yedek-al">${IKON.indir} Yedeği indir</button>
        <button type="button" class="dugme" id="yedek-yukle">${IKON.yukle} Yedekten geri yükle</button>
        <input type="file" id="yedek-dosya" accept="application/json,.json" hidden>
      </div>
    </details>`;
  $("#yedek-al").onclick = () => {
    const veri = JSON.stringify({ uygulama: "balikesir-kaya-rehberi", surum: 1, tarih: new Date().toISOString(), rotalar: DEFTER }, null, 1);
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([veri], { type: "application/json" }));
    a.download = `kaya-defterim-${bugun()}.json`;
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    try { localStorage.setItem("kaya-son-yedek", new Date().toISOString()); } catch {}
    bildir("Yedek indirildi");
  };
  $("#yedek-yukle").onclick = () => $("#yedek-dosya").click();
  $("#yedek-dosya").onchange = async e => {
    const dosya = e.target.files[0]; if (!dosya) return;
    try {
      const veri = JSON.parse(await dosya.text());
      if (veri?.uygulama !== "balikesir-kaya-rehberi" || typeof veri.rotalar !== "object") throw 0;
      const n = Object.keys(veri.rotalar).length;
      if (!confirm(`Yedekte ${n} rota kaydı var. Bu telefondaki kayıtların yerine yüklensin mi?`)) return;
      DEFTER = veri.rotalar;
      for (const id of Object.keys(DEFTER)) DEFTER[id] = eskiKaydiCevir(DEFTER[id]);
      defterKaydet(); bildir(`${n} kayıt geri yüklendi`); sayfaDefter();
    } catch { bildir("Bu dosya bir defter yedeği değil."); }
  };
}

// Sözlük: [grup, terim, açıklama]. Terimler Türkiye'deki tırmanışçıların kullandığı yazımla.
const TERIMLER = [
  ["Tırmanış şekilleri", "Lider (lead)", "İpi aşağıdan kendin götürürsün, tırmanırken ekspresleri bolt'lara takıp ipi ekspreslere geçirirsin. Düşersen son ekspresin üstündeki mesafenin yaklaşık iki katı, artı ipin esnemesi kadar düşersin."],
  ["Tırmanış şekilleri", "Top-rope", "İp önceden rotanın sonundaki istasyondan geçirilmiştir; düştüğünde emniyetçi seni hemen tutar."],
  ["Tırmanış şekilleri", "Temiz çıkış", "Rotayı baştan istasyona kadar hiç düşmeden ve ipe asılıp dinlenmeden çıkmak."],
  ["Tırmanış şekilleri", "Onsight", "Rotayı ilk denemende, hiç bilgi almadan (kimseyi izlemeden, beta almadan) temiz çıkmak. En değerli çıkış şeklidir."],
  ["Tırmanış şekilleri", "Flash", "Rotayı ilk denemende temiz çıkmak; ama önceden beta almışsındır (birini izlemiş ya da hareketleri dinlemişsindir)."],
  ["Tırmanış şekilleri", "Redpoint", "Rotayı önceden çalıştıktan sonra lider ve temiz çıkmak. Ekspresleri tırmanırken kendin takarsın."],
  ["Tırmanış şekilleri", "Pinkpoint", "Ekspresler rotada önceden takılıyken yapılan redpoint."],
  ["Tırmanış şekilleri", "Hangdog", "Rotayı ipe asılarak, dinlene dinlene ya da düşerek çıkmak; genelde hareketleri çalışmak için yapılır."],
  ["Tırmanış şekilleri", "Proje", "Üzerinde çalıştığın, henüz temiz çıkamadığın rota. Rehberde 'PROJE' yazan rotalar ise henüz serbest çıkılmamış, derecesi verilmemiş rotalardır."],
  ["Malzeme ve güvenlik", "Bolt", "Kayaya sabitlenmiş emniyet noktası (spit, dübel). Rehberdeki bolt sayısı rotadaki emniyet noktası sayısıdır; istasyon ayrıca vardır."],
  ["Malzeme ve güvenlik", "Ekspres", "İki karabinanın kısa bir bantla (dogbone) bağlandığı parça. Bir karabina bolt'a, diğerine ip takılır."],
  ["Malzeme ve güvenlik", "Klipleme", "İpi ekspresin karabinasına geçirmek."],
  ["Malzeme ve güvenlik", "Back-clip", "İpin ekspresten ters yönde geçirilmesi. Düşüşte ipin karabinadan çıkmasına yol açabilir; tehlikelidir."],
  ["Malzeme ve güvenlik", "Z-clip", "Yeni eksprese ipi bir önceki ekspresin altından alıp takmak. İp Z şeklini alır, sürtünme artar ve düşüş uzar; tehlikelidir."],
  ["Malzeme ve güvenlik", "İstasyon", "Rotanın sonundaki emniyet noktası (zincir, halka ya da kanca). Buradan iple inilir ya da top-rope kurulur."],
  ["Malzeme ve güvenlik", "Emniyet (belay)", "Tırmanıcının ipini alttan kontrol edip düşüşünü tutmak. Bunu yapan kişi emniyetçidir."],
  ["Malzeme ve güvenlik", "İndirme (lower off)", "Rotanın sonunda istasyondan ipe oturup emniyetçinin seni aşağı indirmesi."],  ["Rota", "Crux", "Rotanın en zor hareketi ya da bölümü."],
  ["Rota", "Beta", "Bir rotanın nasıl çıkılacağına dair bilgi: hangi tutamak, hangi ayak, hangi hareket."],
  ["Rota", "Topo", "Sektör fotoğrafı üzerinde rotaların çizgi ve numarayla gösterildiği çizim."],
  ["Rota", "Sektör", "Bir bölgedeki kaya duvarlarından biri. Her sektörde birden fazla rota vardır."],
  ["Rota", "Rotayı açan / ilk çıkış", "Rotayı temizleyip bolt'larını çakan ya da ilk kez serbest çıkan kişi."],
  ["Rota", "Derece", "Rotanın zorluğu. Rehberde iki sistem var: UIAA (Roma rakamı, ör. VI+) ve Fransız (ör. 6a). Sayı ve harf büyüdükçe rota zorlaşır."],
  ["Rota", "Taşma (overhang)", "Dikeyden daha dik, tırmanıcının üstüne doğru eğilen duvar."],
  ["Rota", "Slab", "Dikeyden daha yatık duvar; daha çok ayak tekniği ve denge ister."],
  ["Tutamak ve hareket", "Crimp", "Parmak uçlarıyla tutulan ince kenar."],
  ["Tutamak ve hareket", "Sloper", "Kenarı olmayan, yuvarlak, avuç içi sürtünmesiyle tutulan tutamak."],
  ["Tutamak ve hareket", "Pinch", "Başparmak ile diğer parmaklar arasında sıkıştırarak tutulan tutamak."],
  ["Tutamak ve hareket", "Jug", "Elin rahatça kavradığı büyük, derin tutamak."],
  ["Tutamak ve hareket", "Pocket (cep)", "Kayadaki bir ya da birkaç parmağın girdiği delik."],
  ["Tutamak ve hareket", "Heel hook", "Topuğu bir tutamağa takıp vücudu duvara çekmek."],
  ["Tutamak ve hareket", "Toe hook", "Ayağın üstünü (parmak tarafını) bir tutamağa takıp çekmek."],
  ["Tutamak ve hareket", "Drop knee", "Dizi içeri ve aşağı çevirerek kalçayı duvara yaklaştırmak."],
  ["Tutamak ve hareket", "Dyno", "Bir sonraki tutamağa sıçrayarak ulaşmak."],
  ["Tutamak ve hareket", "Mantle", "Bir çıkıntının üstüne avuç içiyle bastırarak çıkmak."],
  ["Tutamak ve hareket", "Rest", "Rotada kolları dinlendirebildiğin yer."],
];
// Rehberdeki rotalarda yan yana geçen UIAA – Fransız eşleşmeleri (rehberde yazdığı gibi)
const ESLESMELER = [["IV+", "4b"], ["V-", "4+"], ["V", "5a"], ["V+", "5b"], ["VI-", "5c"], ["VI", "5c+"], ["VI+", "6a"], ["VII-", "6a+"], ["VII", "6b"], ["VII+", "6b+"], ["VIII-", "6c+"], ["VIII", "7a"], ["VIII+", "7a+"], ["VIII+/IX-", "7b"], ["IX-", "7b+"], ["IX / IX+", "7c+"], ["X-", "8a+"]];

function sayfaSozluk() {
  aktifSayfa = "sozluk";
  document.title = "Sözlük · Balıkesir Kaya Tırmanış Rehberi";
  ekran.innerHTML = `${bar("", "", "Tırmanış sözlüğü")}
    ${[...new Set(TERIMLER.map(t => t[0]))].map(grup => `
      <h2 class="bolum-baslik">${esc(grup)}</h2>
      <dl class="terimler">${TERIMLER.filter(t => t[0] === grup).map(([, t, a]) => `<div class="terim"><dt>${esc(t)}</dt><dd>${esc(a)}</dd></div>`).join("")}</dl>`).join("")}
    <h2 class="bolum-baslik">Derece karşılıkları</h2>
    <p class="bolum" style="color:var(--soluk);font-size:14px">Bu rehberdeki rotalarda yan yana yazılan UIAA ve Fransız dereceleri.</p>
    <table class="tablo"><thead><tr><th>UIAA</th><th>Fransız</th></tr></thead><tbody>
      ${ESLESMELER.map(([u, f]) => `<tr><td>${dereceRozet({ uiaa: u, fr: f })}</td><td>${esc(f)}</td></tr>`).join("")}
    </tbody></table>`;
}

function sayfaAcil() {
  aktifSayfa = "acil";
  document.title = "Acil · Balıkesir Kaya Tırmanış Rehberi";
  ekran.innerHTML = `${bar("", "", "Acil durum")}
    <a class="ara-dugme kirmizi" href="tel:112">${IKON.tel}<div><b>112 Acil Çağrı</b><span>(Ambulans,Jandarma, Polis,İtfaiye)</span></div></a>
    <a class="ara-dugme" href="tel:+902665761795">${IKON.tel}<div><b>0266 576 1795</b><span>Kepsut İlçe Jandarma</span></div></a>
    <a class="ara-dugme" href="tel:+905052960296">${IKON.tel}<div><b>0505 296 02 96</b><span>Balıkesir Dağcılık İl Temsilciliği</span></div></a>
    <div class="uyari" style="margin-top:16px"><h2>UYARI!</h2><p>Kaya tırmanışı tehlikeli bir spordur.Sizin veya çevrenizdekilerin ciddi şekilde yaralanmasına ya da ölümüne nedenolabilir.Yeterli deneyim,bilgi,hazırlık,antrenman ve ekipman olmadan tırmanılmamalıdır</p></div>
    <h2 class="bolum-baslik">Rehberin son sayfası</h2>
    <div class="fotolar">${fotoDugmesi("img/s25.jpg", "Rehberin son sayfası: destekçiler, acil numaralar ve uyarı")}</div>
    <div class="kunye-alt"><p>Yazan: Serhat ALKIVILCIM</p><p>Fotoğraf: Serhat ALKIVILCIM, Murat ALAN</p><p>Tasarım: Sinan ŞAŞMAZ</p><p class="uygulama-kunye">Uygulama: Mustafa Güngördü</p></div>`;
}

function sayfaResimler(baslik, resimler, geri = "#/") {
  aktifSayfa = "resim";
  document.title = baslik + " · Balıkesir Kaya Tırmanış Rehberi";
  ekran.innerHTML = `${bar(geri, "Rehber", baslik)}<div class="fotolar">${resimler.map(([s, a]) => fotoDugmesi(s, a)).join("")}</div>`;
}


function sayfaHikayeler() {
  aktifSayfa = "hikaye";
  document.title = "Sektör isimleri · Balıkesir Kaya Tırmanış Rehberi";
  ekran.innerHTML = `${bar("#/", "Rehber, 23. ve 24. sayfa", HIKAYELER_BASLIK)}
    ${HIKAYELER.map(h => `<section class="metin-kutu hikaye-bolum">
      <h2>${esc(h.baslik)}</h2><p class="metin">${esc(h.metin)}</p>
      <p class="kaynak">${h.sektorler.map(id => `<a href="#/sektor/${id}">${esc(sektorBul(id).ad)} sektörüne git</a>`).join(" · ")}</p>
    </section>`).join("")}
    <h2 class="bolum-baslik">Rehberdeki sayfalar</h2>
    <div class="fotolar">${fotoDugmesi("img/s23.jpg", "Rehber sayfa 23")}${fotoDugmesi("img/s24.jpg", "Rehber sayfa 24")}</div>`;
}

function sayfaYok() {
  aktifSayfa = "yok";
  ekran.innerHTML = `${bar("#/", "", "Sayfa bulunamadı")}<p class="bos">Bu sayfa yok. <a href="#/" style="text-decoration:underline">Ana sayfaya dön</a></p>`;
}

/* ---------- Yönlendirme ---------- */
function goster() {
  const p = (location.hash.replace(/^#\/?/, "") || "").split("/").map(decodeURIComponent);
  const sekme = { defter: "defter", sozluk: "sozluk", acil: "acil" }[p[0]] || "rehber";
  // Rehber sekmesi son bakılan rehber sayfasını hatırlar; Rehber'deyken tekrar basınca ana sayfaya gider
  if (sekme === "rehber") sonRehber = location.hash || "#/";
  try { sessionStorage.setItem("kaya-son-rehber", sonRehber); } catch {}
  $$(".sekme").forEach(a => {
    a.dataset.sekme === sekme ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current");
    if (a.dataset.sekme === "rehber") a.setAttribute("href", sekme === "rehber" ? "#/" : sonRehber);
  });
  switch (p[0]) {
    case "": sayfaAna(); break;
    case "bolge": sayfaBolge(p[1]); break;
    case "sektor": sayfaSektor(p[1]); break;
    case "rota": sayfaRota(p[1], p[2]); break;
    case "defter": sayfaDefter(); break;
    case "sozluk": sayfaSozluk(); break;
    case "acil": sayfaAcil(); break;
    case "hikayeler": sayfaHikayeler(); break;
    case "kapak": sayfaResimler("Rehberin kapağı", [["img/s01.jpg", "Balıkesir Kaya Tırmanış Rehberi kapağı"]]); break;
    default: sayfaYok();
  }
}
let oncekiHash = null;
let sonRehber = "#/";
try { sonRehber = sessionStorage.getItem("kaya-son-rehber") || "#/"; } catch {}
// Her sayfanın kaydırma yeri hatırlanır; geri dönünce kaldığın yere gelirsin
const kaydirma = {};
function kaydirmaGeriGetir(y) {
  scrollTo(0, y);
  if (!y) return;
  // fotoğraflar yüklenince sayfa uzar; yer yeniden ayarlanır
  const bekleyen = $$("img", ekran).filter(i => !i.complete);
  bekleyen.forEach(i => i.addEventListener("load", () => scrollTo(0, y), { once: true }));
}
addEventListener("hashchange", () => {
  if (fotoAcik) { fotoKapat(false); }
  const ayniSayfa = oncekiHash === location.hash;
  if (oncekiHash !== null) kaydirma[oncekiHash] = scrollY;
  oncekiHash = location.hash;
  goster();
  if (!ayniSayfa) { kaydirmaGeriGetir(kaydirma[location.hash] || 0); ekran.focus({ preventScroll: true }); }
});

/* ---------- Ortak tıklamalar ---------- */
document.addEventListener("click", e => {
  const f = e.target.closest("[data-foto]");
  if (f) { fotoAc(f.dataset.foto, f.dataset.alt, f.dataset.vurgu); return; }
  if (e.target.closest("[data-ipucu-kapat]")) { try { localStorage.setItem("kaya-ipucu-kapali", "1"); } catch {} goster(); return; }
  if (e.target.closest("[data-kur]") && kurulumOlayi) { kurulumOlayi.prompt(); kurulumOlayi.userChoice.finally(() => { kurulumOlayi = null; goster(); }); }
});

/* ---------- Fotoğraf büyütme ---------- */
const fotoKutu = $("#foto"), fotoImg = $("#foto img"), fotoKaydir = $(".foto-kaydir"), fotoIc = $(".foto-ic");
const fotoNoktalar = $(".foto-noktalar"), fotoSecici = $(".foto-secici"), fotoIpucu = $(".foto-ipucu");
// Büyütme sadece fotoğrafa uygulanır (telefonun sayfa yakınlaştırması kullanılmaz, sayfa büyük kalmaz)
const EN_AZ = 1, EN_COK = 6;
let olcek = 1, fotoAcik = false, odakOnce = null;
function olcekUygula(yeni, merkez) {
  const eski = olcek; olcek = Math.max(EN_AZ, Math.min(EN_COK, yeni));
  const oran = olcek / eski;
  const cx = merkez ? merkez[0] : fotoKaydir.clientWidth / 2, cy = merkez ? merkez[1] : fotoKaydir.clientHeight / 2;
  const sx = fotoKaydir.scrollLeft, sy = fotoKaydir.scrollTop;
  fotoIc.style.width = olcek * 100 + "%";
  fotoKaydir.scrollLeft = (sx + cx) * oran - cx; fotoKaydir.scrollTop = (sy + cy) * oran - cy;
}
// Parmak hareketleri: tek parmak kaydırır, iki parmak büyütür/küçültür
const parmaklar = new Map();
let kistirma = null;
const kutuNoktasi = e => { const r = fotoKaydir.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
fotoKaydir.addEventListener("pointerdown", e => {
  if (e.pointerType === "mouse") return;
  parmaklar.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (parmaklar.size === 2) {
    const [a, b] = [...parmaklar.values()];
    kistirma = { mesafe: Math.hypot(a.x - b.x, a.y - b.y), olcek };
  }
});
fotoKaydir.addEventListener("pointermove", e => {
  const onceki = parmaklar.get(e.pointerId); if (!onceki) return;
  const simdi = { x: e.clientX, y: e.clientY };
  parmaklar.set(e.pointerId, simdi);
  if (parmaklar.size === 2 && kistirma) {
    const [a, b] = [...parmaklar.values()];
    const r = fotoKaydir.getBoundingClientRect();
    olcekUygula(kistirma.olcek * Math.hypot(a.x - b.x, a.y - b.y) / kistirma.mesafe, [(a.x + b.x) / 2 - r.left, (a.y + b.y) / 2 - r.top]);
  } else if (parmaklar.size === 1) {
    fotoKaydir.scrollLeft -= simdi.x - onceki.x; fotoKaydir.scrollTop -= simdi.y - onceki.y;
  }
});
const parmakBirak = e => { parmaklar.delete(e.pointerId); if (parmaklar.size < 2) kistirma = null; };
fotoKaydir.addEventListener("pointerup", parmakBirak);
fotoKaydir.addEventListener("pointercancel", parmakBirak);

function fotoAc(src, alt, vurgu) {
  odakOnce = document.activeElement;
  fotoImg.src = src; fotoImg.alt = alt || ""; olcek = 1; fotoIc.style.width = "100%";
  // Topo ise numara daireleri dokunulabilir olur (genişlik: dairenin çapı, resim genişliğine göre)
  const noktalar = TOPO_NOKTALAR[src] || [];
  const [vx, vy] = (vurgu || "").split(",").map(Number);
  fotoNoktalar.innerHTML = noktalar.map((n, i) => `<button type="button" class="topo-nokta${n.x === vx && n.y === vy ? " vurgulu" : ""}" data-nokta="${i}"
    style="left:${n.x}%;top:${n.y}%;width:${Math.max(n.c * 0.705 * 1.5, 1.6)}%"
    aria-label="${esc(n.rotalar.map(r => `${r.sektor.ad} ${r.no} numara: ${r.isim}`).join(", "))}"></button>`).join("");
  fotoNoktalar.dataset.src = src;
  fotoIpucu.hidden = !noktalar.length; fotoSecici.hidden = true;
  fotoKutu.hidden = false; fotoAcik = true; document.body.style.overflow = "hidden";
  history.pushState({ foto: true }, "");
  $(".foto-kapat").focus();
}
// Fotoğraftan bir rotaya git: önce büyütme ekranı kapanır (geri tuşu düzgün çalışsın), sonra rota açılır
function fotodanRotaya(r) {
  const hedef = `#/rota/${r.sektor.id}/${r.sira}`;
  if (history.state?.foto) { addEventListener("popstate", () => { location.hash = hedef; }, { once: true }); fotoKapat(true); }
  else { fotoKapat(false); location.hash = hedef; }
}
fotoNoktalar.addEventListener("click", e => {
  const b = e.target.closest("[data-nokta]"); if (!b) return;
  const n = TOPO_NOKTALAR[fotoNoktalar.dataset.src][+b.dataset.nokta];
  if (n.rotalar.length === 1) return fotodanRotaya(n.rotalar[0]);
  // aynı dairede birden çok rota: seçtir
  fotoSecici.innerHTML = `<p>Bu dairede ${n.rotalar.length} rota var</p>${n.rotalar.map((r, i) =>
    `<button type="button" data-secim="${i}"><b>${esc(r.no)}</b> ${esc(r.isim)} <span>${esc(r.uiaa || r.fr || "")}</span></button>`).join("")}
    <button type="button" class="vazgec" data-secim="-1">Vazgeç</button>`;
  fotoSecici.hidden = false;
  fotoSecici.onclick = ev => {
    const s = ev.target.closest("[data-secim]"); if (!s) return;
    fotoSecici.hidden = true;
    if (+s.dataset.secim >= 0) fotodanRotaya(n.rotalar[+s.dataset.secim]);
  };
  $("button", fotoSecici).focus();
});
function fotoKapat(geriGit = true) {
  if (!fotoAcik) return;
  fotoAcik = false; fotoKutu.hidden = true; document.body.style.overflow = "";
  if (geriGit && history.state?.foto) history.back();
  odakOnce?.focus?.({ preventScroll: true });
}
$$("[data-zoom]").forEach(b => b.onclick = () => olcekUygula(+b.dataset.zoom > 0 ? olcek * 1.6 : olcek / 1.6));
$(".foto-kapat").onclick = () => fotoKapat();
fotoImg.addEventListener("dblclick", e => olcekUygula(olcek > 1.05 ? 1 : 2.5, kutuNoktasi(e)));
addEventListener("popstate", () => { if (fotoAcik) fotoKapat(false); });
addEventListener("keydown", e => { if (e.key === "Escape" && fotoAcik) fotoKapat(); });

/* ---------- Bildirim ---------- */
let bildiriZaman;
function bildir(m) {
  const b = $("#bildiri"); b.textContent = m; b.classList.add("goster");
  clearTimeout(bildiriZaman); bildiriZaman = setTimeout(() => b.classList.remove("goster"), 2200);
}

/* ---------- Başlat ---------- */
oncekiHash = location.hash;
goster();
if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
  // Açılışta zaten bir sürüm çalışıyorsa, sonradan devreye giren her yeni sürüm = güncelleme.
  // İlk kurulumda (önceden sürüm yokken) şerit çıkmaz.
  const oncedenVardi = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener("controllerchange", () => { if (oncedenVardi) $("#guncelleme").hidden = false; });
  addEventListener("load", () => navigator.serviceWorker.register("sw.js").then(kayit => {
    // Telefonlar uygulamayı arka planda bekletir; öne gelince yeni sürüm var mı diye bakılır
    document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") kayit.update().catch(() => {}); });
  }).catch(() => {}));
  $("#guncelleme-yenile").onclick = () => location.reload();
}
