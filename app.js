"use strict";
// ---------- helpers ----------
const $ = id => document.getElementById(id);
const AR = "٠١٢٣٤٥٦٧٨٩";
const ar = n => String(n).replace(/\d/g, d => AR[d]);
const asciiDigits = s => s.replace(/[\u0660-\u0669]/g, c => c.charCodeAt(0) - 0x660).replace(/[\u06F0-\u06F9]/g, c => c.charCodeAt(0) - 0x6F0);
const STRIP = /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640\u200A-\u200F\u08D3-\u08FF]/g;
const normalize = s => s.replace(STRIP, "").replace(/[أإآٱ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه").replace(/ؤ/g, "و").replace(/ئ/g, "ي").trim().split(/\s+/).filter(Boolean).join(" ");
const esc = s => s.replace(/[&<>]/g, c => ({"&": "&amp;", "<": "&lt;", ">": "&gt;"}[c]));
const P = {
  get(k, d) { try { const v = localStorage.getItem("q_" + k); return v === null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem("q_" + k, JSON.stringify(v)); } catch {} },
};
const TITLES = {muyassar: "التفسير الميسر", jalalayn: "الجلالين", saadi: "السعدي", wasit: "الوسيط (طنطاوي)",
  ibn_kathir: "ابن كثير", baghawi: "البغوي", qurtubi: "القرطبي", tabari: "الطبري"};
const FRAME_NAMES = ["الحالي", "الألوان الأصلية", "ذهب لامع", "ذهبي وفضي", "هادئ"];
const ICON = {
  menu: "M3 18h18v-2H3v2zm0-5h18v-2H3v2zm0-7v2h18V6H3z",
  search: "M15.5 14h-.79l-.28-.27A6.471 6.471 0 0 0 16 9.5 6.5 6.5 0 1 0 9.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79l5 4.99L20.49 19l-4.99-5zm-6 0C7.01 14 5 11.99 5 9.5S7.01 5 9.5 5 14 7.01 14 9.5 11.99 14 9.5 14z",
  set: "M19.14 12.94c.04-.3.06-.61.06-.94 0-.32-.02-.64-.07-.94l2.03-1.58a.49.49 0 0 0 .12-.61l-1.92-3.32a.488.488 0 0 0-.59-.22l-2.39.96c-.5-.38-1.03-.7-1.62-.94l-.36-2.54a.484.484 0 0 0-.48-.41h-3.84c-.24 0-.43.17-.47.41l-.36 2.54c-.59.24-1.13.57-1.62.94l-2.39-.96c-.22-.08-.47 0-.59.22L2.74 8.87c-.12.21-.08.47.12.61l2.03 1.58c-.05.3-.09.63-.09.94s.02.64.07.94l-2.03 1.58a.49.49 0 0 0-.12.61l1.92 3.32c.12.22.37.29.59.22l2.39-.96c.5.38 1.03.7 1.62.94l.36 2.54c.05.24.24.41.48.41h3.84c.24 0 .44-.17.47-.41l.36-2.54c.59-.24 1.13-.56 1.62-.94l2.39.96c.22.08.47 0 .59-.22l1.92-3.32c.12-.22.07-.47-.12-.61l-2.01-1.58zM12 15.6c-1.98 0-3.6-1.62-3.6-3.6s1.62-3.6 3.6-3.6 3.6 1.62 3.6 3.6-1.62 3.6-3.6 3.6z",
  close: "M19 6.41 17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z",
};
const ico = n => `<svg viewBox="0 0 24 24" width="24" height="24" fill="currentColor"><path d="${ICON[n]}"/></svg>`;

// ---------- data ----------
let S, A, byPage = {}, byKey = new Map(), juzStart = [], editions = [];
const surahName = id => S[id - 1][1];
const getAyah = (s, a) => byKey.get(s * 1000 + a);
function neighbor(s, a, d) {
  let ns = s, na = a + d;
  if (na < 1) { ns = s - 1; if (ns < 1) return null; na = S[ns - 1][2]; }
  else if (na > S[s - 1][2]) { ns = s + 1; if (ns > 114) return null; na = 1; }
  return getAyah(ns, na);
}
function resolveRef(s) {
  let m = s.match(/^(\d{1,3})\s*[:：/\-.,،\s]\s*(\d{1,3})$/);
  if (m) { const sn = +m[1]; return sn >= 1 && sn <= 114 ? getAyah(sn, +m[2]) : null; }
  m = s.match(/^(.*\D)\s*(\d{1,3})$/);
  if (m) {
    const name = normalize(m[1]).replace(/^سوره /, "").trim();
    if (name.length < 2) return null;
    const nn = x => normalize(x).replace(/^ال/, "");
    const hit = S.find(x => nn(x[1]) === name.replace(/^ال/, "")) || S.find(x => normalize(x[1]).includes(name));
    return hit ? getAyah(hit[0], +m[2]) : null;
  }
  return null;
}
function search(raw, limit = 200) {
  const q = raw.trim(); if (!q) return {ayahs: [], direct: null, page: null, truncated: false};
  const dg = asciiDigits(q), direct = resolveRef(dg), n = parseInt(dg, 10);
  const page = /^\d+$/.test(dg) && n >= 1 && n <= 604 ? n : null;
  if (page || direct) return {ayahs: [], direct, page, truncated: false};
  const words = normalize(q.replace(/[%_]/g, "")).split(" ").filter(Boolean);
  if (!words.length) return {ayahs: [], direct: null, page: null, truncated: false};
  const found = new Map();
  const run = (col, ws) => {
    if (!ws.length) return;
    for (const a of A) {
      if (found.size >= limit + 1) break;
      if (ws.every(w => a[col].includes(w))) found.set(a[0] * 1000 + a[1], a);
    }
  };
  run(5, words);
  run(6, words.map(w => w.replace(/[اوي]/g, "")).filter(Boolean));
  const all = [...found.values()];
  return {ayahs: all.slice(0, limit), direct: null, page: null, truncated: all.length > limit};
}

// ---------- tafsir ----------
const tCache = {};
async function loadTafsir(key) {
  if (!tCache[key]) tCache[key] = fetch(`data/tafsir_${key}.json`).then(r => { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); });
  return tCache[key];
}
async function tafsirOf(key, s, a) {
  const T = await loadTafsir(key);
  let x = T[`${s}:${a}`];
  if (x != null) return {text: x, from: a};
  for (let k = a - 1; k >= 1; k--) { x = T[`${s}:${k}`]; if (x != null) return {text: x, from: k}; }
  return null;
}

// ---------- theme / state ----------
const mq = matchMedia("(prefers-color-scheme: dark)");
const st = {
  theme: P.get("theme", 0), invert: P.get("invert_dark", true), stretch: P.get("stretch", true),
  frame: P.get("frame_style", 2), showTafsir: P.get("show_tafsir", false), frac: P.get("panel_frac", .62),
  font: P.get("font_size2", 20), edition: P.get("edition", null),
  page: Math.min(604, Math.max(1, P.get("last_page", 1))), selected: null, pending: null, bars: false,
  scale: 1, ox: 0, oy: 0, ayahs: [],
};
const isDark = () => st.theme === 2 || (st.theme === 0 && mq.matches);
const night = () => isDark() && st.invert;
function applyTheme() { document.body.classList.toggle("dark", isDark()); document.querySelector('meta[name=theme-color]').content = isDark() ? "#000" : "#fff"; }
mq.addEventListener("change", () => { applyTheme(); showPage(); });

// ---------- page images ----------
const worker = new Worker("night-worker.js");
let wid = 0; const wpend = new Map();
worker.onmessage = e => { const p = wpend.get(e.data.id); wpend.delete(e.data.id); e.data.error ? p.rej(e.data.error) : p.res(e.data); };
const imgCache = new Map(); // key -> Promise<url>
const keyOf = (p, n, f) => n ? `n${f}_${p}` : `d_${p}`;
function getPage(p, n, f) {
  const k = keyOf(p, n, f);
  if (imgCache.has(k)) { const v = imgCache.get(k); imgCache.delete(k); imgCache.set(k, v); return v; }
  const pr = (async () => {
    if (!n) { await new Promise((res, rej) => { const i = new Image(); i.onload = res; i.onerror = () => rej("missing"); i.src = `pages/${p}.png`; }); return `pages/${p}.png`; }
    const resp = await fetch(`pages/${p}.png`); if (!resp.ok) throw "missing";
    const bmp = await createImageBitmap(await resp.blob());
    const c = new OffscreenCanvas(bmp.width, bmp.height).getContext("2d");
    c.drawImage(bmp, 0, 0);
    const d = c.getImageData(0, 0, bmp.width, bmp.height);
    const id = ++wid;
    const r = await new Promise((res, rej) => { wpend.set(id, {res, rej}); worker.postMessage({id, rgba: d.data, w: d.width, h: d.height, thin: p <= 2, style: f}); });
    const oc = new OffscreenCanvas(r.w, r.h); oc.getContext("2d").putImageData(new ImageData(new Uint8ClampedArray(r.buf), r.w, r.h), 0, 0);
    return URL.createObjectURL(await oc.convertToBlob({type: "image/png"}));
  })();
  pr.catch(() => imgCache.delete(k));
  imgCache.set(k, pr);
  while (imgCache.size > 10) { const old = imgCache.keys().next().value; const op = imgCache.get(old); imgCache.delete(old); op.then(u => u.startsWith("blob:") && URL.revokeObjectURL(u), () => {}); }
  return pr;
}
let showToken = 0;
async function showPage() {
  const p = st.page, tok = ++showToken, n = night(), f = st.frame;
  const img = $("pg"); $("spin").style.display = "block"; $("miss").style.display = "none";
  try {
    const url = await getPage(p, n, f);
    if (tok !== showToken) return;
    img.onload = () => { fit(); $("spin").style.display = "none"; img.style.visibility = "visible"; };
    img.src = url; if (img.complete && img.naturalWidth) img.onload();
    setTimeout(() => { if (tok === showToken) [p + 1, p - 1].forEach(q => q >= 1 && q <= 604 && getPage(q, n, f).catch(() => {})); }, 400);
  } catch {
    if (tok !== showToken) return;
    img.style.visibility = "hidden"; $("spin").style.display = "none";
    $("miss").style.display = "flex"; $("miss").textContent = `صورة الصفحة ${ar(p)} غير موجودة (pages/${p}.png)`;
  }
}
function fit() {
  const img = $("pg"), box = $("stage").getBoundingClientRect();
  let sy = 1;
  if (st.stretch && img.naturalWidth && box.width && box.height) {
    const f = Math.min(box.width / img.naturalWidth, box.height / img.naturalHeight);
    sy = Math.min(1.12, box.height / (img.naturalHeight * f));
  }
  img.style.transform = `translate(${st.ox}px,${st.oy}px) scale(${st.scale},${st.scale * sy})`;
  st.sy = sy;
}

// ---------- navigation ----------
function goPage(p, animate) {
  p = Math.min(604, Math.max(1, p)); if (p === st.page && st.ayahs.length) { return; }
  st.page = p; P.set("last_page", p); st.scale = 1; st.ox = st.oy = 0;
  loadPageState(); showPage();
}
function loadPageState() {
  st.ayahs = byPage[st.page] || [];
  const pend = st.pending;
  if (pend) { const hit = st.ayahs.find(a => a[0] === pend[0] && a[1] === pend[1]); if (hit) { st.selected = hit; st.pending = null; } }
  else if (!st.selected || !st.ayahs.some(a => a[0] === st.selected[0] && a[1] === st.selected[1])) st.selected = st.ayahs[0] || null;
  renderBar(); renderPanel();
}
function jumpTo(page, s, a) {
  if (s) { st.pending = [s, a]; st.showTafsir = true; P.set("show_tafsir", true); }
  location.hash = ""; closeScreen();
  st.page = 0; goPage(page); applyPanel();
}

// ---------- top bar ----------
function renderBar() {
  const f = st.ayahs[0];
  $("bar").innerHTML = `<button class="ib" id="b_idx">${ico("menu")}</button>
  <div class="ttl"><b>سورة ${f ? surahName(f[0]) : ""}</b><small>الجزء ${f ? ar(f[3]) : ""} • ص ${ar(st.page)}</small></div>
  <button class="ib" id="b_srch">${ico("search")}</button><button class="ib" id="b_set">${ico("set")}</button>
  <button class="tb" id="b_taf">${st.showTafsir ? "إخفاء" : "تفسير"}</button>`;
  $("b_idx").onclick = () => location.hash = "#index";
  $("b_srch").onclick = () => location.hash = "#search";
  $("b_set").onclick = openSettings;
  $("b_taf").onclick = () => { st.showTafsir = !st.showTafsir; P.set("show_tafsir", st.showTafsir); applyPanel(); renderBar(); };
  $("bar").classList.toggle("show", st.bars);
}

// ---------- tafsir panel ----------
let tTok = 0;
function applyPanel() {
  const pn = $("panel"); pn.style.display = st.showTafsir ? "flex" : "none";
  pn.style.height = (st.frac * 100) + "%"; renderPanel(); setTimeout(fit, 0);
}
function chip(text, sel, attrs = "") { return `<button class="chip${sel ? " sel" : ""}" ${attrs}>${text}</button>`; }
function renderPanel() {
  if (!st.showTafsir) return;
  const sel = st.selected, first = st.ayahs[0];
  const chips = st.ayahs.map(a => chip(a[0] !== first[0] ? `${ar(a[0])}:${ar(a[1])}` : ar(a[1]), sel && a[0] === sel[0] && a[1] === sel[1], `data-s="${a[0]}" data-a="${a[1]}"`)).join("");
  const eds = editions.length ? editions.map(e => chip(e.title, e.key === st.edition, `data-e="${e.key}"`)).join("")
    : `<span class="err">مفيش تفاسير متاحة. ضع ملفات data/tafsir_*.json</span>`;
  const large = st.frac >= .8;
  $("panel").innerHTML = `<div class="grip" id="grip"><i></i></div>
  <div class="row"><button class="ib" id="p_close">${ico("close")}</button><span class="lbl">الآيات:</span><div class="chips" id="achips">${chips}</div></div>
  <div class="chips ed">${eds}</div>
  <div class="row btns"><button class="tbtn" id="p_prev">‹ السابقة</button><button class="tbtn" id="p_next">التالية ›</button><span style="flex:1"></span>
  <button class="tbtn" id="p_fm">أ−</button><button class="tbtn" id="p_fp">أ+</button><button class="tbtn" id="p_sz">${large ? "تصغير" : "تكبير"}</button></div>
  <div class="tbody" id="tbody"></div>`;
  $("p_close").onclick = () => { st.showTafsir = false; P.set("show_tafsir", false); applyPanel(); renderBar(); };
  $("achips").onclick = e => { const b = e.target.closest("[data-s]"); if (b) { st.selected = getAyah(+b.dataset.s, +b.dataset.a); renderPanel(); } };
  $("panel").querySelector(".ed").onclick = e => { const b = e.target.closest("[data-e]"); if (b) { st.edition = b.dataset.e; P.set("edition", st.edition); renderPanel(); } };
  $("p_prev").onclick = () => neighborGo(-1); $("p_next").onclick = () => neighborGo(1);
  $("p_fm").onclick = () => setFont(st.font - 2); $("p_fp").onclick = () => setFont(st.font + 2);
  $("p_sz").onclick = () => { st.frac = st.frac < .8 ? .9 : .6; P.set("panel_frac", st.frac); applyPanel(); };
  const cur = $("achips").querySelector(".sel"); if (cur) cur.scrollIntoView({inline: "center", block: "nearest"});
  bindGrip(); renderTafsirBody();
}
function setFont(v) { st.font = Math.min(40, Math.max(14, v)); P.set("font_size2", st.font); renderTafsirBody(); }
function neighborGo(d) {
  const c = st.selected; if (!c) return; const n = neighbor(c[0], c[1], d); if (!n) return;
  if (n[2] === st.page) { st.selected = n; renderPanel(); } else { st.pending = [n[0], n[1]]; goPage(n[2]); }
}
async function renderTafsirBody() {
  const el = $("tbody"); if (!el) return; const tok = ++tTok, sel = st.selected, fs = st.font;
  if (!sel) { el.textContent = ""; return; }
  const head = `<div class="ayabox"><small>${surahName(sel[0])} • آية ${ar(sel[1])}</small><div style="font-size:${fs + 4}px;line-height:${(fs + 4) * 1.9}px">${sel[4]}</div></div>`;
  el.innerHTML = head + (st.edition ? `<div class="mut">جاري التحميل… (أول مرة لكل تفسير تأخذ وقتًا أطول)</div>` : "");
  if (!st.edition) return;
  let body;
  try {
    const r = await tafsirOf(st.edition, sel[0], sel[1]);
    if (tok !== tTok) return;
    body = !r ? `<p style="font-size:14px">لا يوجد تفسير لهذه الآية في هذا الكتاب.</p>` :
      (r.from !== sel[1] ? `<small class="pri">ملحوظة: شرح هذه الآية مجمّع مع الآية ${ar(r.from)}</small>` : "") +
      r.text.split("\n").map(x => x.trim()).filter(Boolean).map(x => `<p style="font-size:${fs}px;line-height:${fs * 1.9}px">${esc(x)}</p>`).join("");
  } catch (e) { if (tok !== tTok) return; body = `<p class="err">تعذّر تحميل التفسير: ${esc(String(e.message || e))}</p>`; }
  el.innerHTML = head + body;
}
function bindGrip() {
  const g = $("grip"); let y0 = null;
  g.onpointerdown = e => { y0 = e.clientY; g.setPointerCapture(e.pointerId); };
  g.onpointermove = e => {
    if (y0 === null) return; const d = e.clientY - y0; y0 = e.clientY;
    st.frac = Math.min(.92, Math.max(.25, st.frac - d / $("reader").clientHeight));
    $("panel").style.height = st.frac * 100 + "%"; fit();
  };
  g.onpointerup = () => { y0 = null; P.set("panel_frac", st.frac); };
}

// ---------- settings sheet ----------
function openSettings() {
  const sw = (id, label, desc, on) => `<div class="swrow"><div><div class="sl">${label}</div><small>${desc}</small></div><button class="sw${on ? " on" : ""}" id="${id}"><i></i></button></div>`;
  $("sheet").innerHTML = `<div class="scrim" id="scrim"></div><div class="sh">
    <div class="shh"><b>الإعدادات</b><button class="tb" id="s_done">تم</button></div>
    <small>المظهر</small><div class="chips wrap">${["تلقائي", "فاتح (أبيض)", "داكن (أسود)"].map((t, i) => chip(t, st.theme === i, `data-t="${i}"`)).join("")}</div>
    ${sw("s_inv", "صفحات داكنة في الوضع الداكن", "خلفية سوداء ونص أبيض حاد وزخرفة ذهبية بدل الصفحة البيضاء", st.invert)}
    ${st.invert ? `<small>شكل البرواز والزخرفة (الوضع الداكن)</small><div class="chips wrap">${FRAME_NAMES.map((t, i) => chip(t, st.frame === i, `data-f="${i}"`)).join("")}</div>` : ""}
    ${sw("s_str", "تمديد الصفحة لملء الشاشة", "تمديد خفيف في الطول بدون تشويه ملحوظ", st.stretch)}</div>`;
  $("sheet").style.display = "block";
  const close = () => { $("sheet").style.display = "none"; };
  $("scrim").onclick = close; $("s_done").onclick = close;
  $("sheet").querySelectorAll("[data-t]").forEach(b => b.onclick = () => { st.theme = +b.dataset.t; P.set("theme", st.theme); applyTheme(); showPage(); openSettings(); });
  $("sheet").querySelectorAll("[data-f]").forEach(b => b.onclick = () => { st.frame = +b.dataset.f; P.set("frame_style", st.frame); showPage(); openSettings(); });
  $("s_inv").onclick = () => { st.invert = !st.invert; P.set("invert_dark", st.invert); showPage(); openSettings(); };
  $("s_str").onclick = () => { st.stretch = !st.stretch; P.set("stretch", st.stretch); fit(); openSettings(); };
}

// ---------- index / search screens ----------
function closeScreen() { $("screen").style.display = "none"; }
function screenShell(title, inner) {
  $("screen").innerHTML = `<div class="shead"><button class="ib" id="sc_close">${ico("close")}</button><b>${title}</b></div>${inner}`;
  $("screen").style.display = "flex"; $("sc_close").onclick = () => location.hash = "";
}
function showIndex(tab = 0) {
  const row = (t, sub, p) => `<div class="irow" data-p="${p}"><div><div class="it">${t}</div>${sub ? `<small>${sub}</small>` : ""}</div><span class="pri">ص ${ar(p)}</span></div>`;
  const list = tab === 0 ? S.map(s => row(`${ar(s[0])}.  سورة ${s[1]}`, `${s[3] === "meccan" ? "مكية" : "مدنية"} • ${ar(s[2])} آية`, s[4])).join("")
    : juzStart.map(([j, p]) => row(`الجزء ${ar(j)}`, "", p)).join("");
  screenShell("الفهرس", `<div class="chips" style="padding:8px 12px">${chip("السور", tab === 0, 'data-tab="0"')}${chip("الأجزاء", tab === 1, 'data-tab="1"')}</div><div class="list">${list}</div>`);
  $("screen").querySelectorAll("[data-tab]").forEach(b => b.onclick = () => showIndex(+b.dataset.tab));
  $("screen").querySelector(".list").onclick = e => { const r = e.target.closest("[data-p]"); if (r) jumpTo(+r.dataset.p); };
}
function showSearch() {
  screenShell("بحث في القرآن الكريم", `<input id="q" class="qin" placeholder="كلمة أو آية، أو ٢:٢٥٥ ، أو رقم صفحة" autocomplete="off"><div class="list" id="res"></div>`);
  const help = `<div class="help">أمثلة:<br>• الرحمن الرحيم<br>• يؤمنون بالغيب<br>• ٢:٢٥٥  أو  البقرة ٢٥٥<br>• ٣٠٠  (رقم صفحة)</div>`;
  $("res").innerHTML = help; let t;
  const arow = a => `<div class="arow" data-s="${a[0]}" data-a="${a[1]}" data-p="${a[2]}"><small class="pri">${surahName(a[0])} • آية ${ar(a[1])} • صفحة ${ar(a[2])}</small><div class="at">${a[4]}</div></div>`;
  $("q").oninput = () => { clearTimeout(t); t = setTimeout(() => {
    const q = $("q").value; if (!q.trim()) { $("res").innerHTML = help; return; }
    const r = search(q); let h = "";
    if (r.page) h += `<div class="irow pri" data-p="${r.page}"><b>الذهاب إلى صفحة ${ar(r.page)}  ›</b></div>`;
    if (r.direct) h += arow(r.direct);
    if (!r.ayahs.length && !r.page && !r.direct) h += `<div class="help">لا توجد نتائج.</div>`;
    if (r.ayahs.length) h += `<small class="pri cnt">${ar(r.ayahs.length)} نتيجة${r.truncated ? `  (أول ${ar(r.ayahs.length)} فقط — دقّق البحث)` : ""}</small>` + r.ayahs.map(arow).join("");
    $("res").innerHTML = h;
  }, 250); };
  $("res").onclick = e => { const r = e.target.closest("[data-p]"); if (!r) return; r.dataset.s ? jumpTo(+r.dataset.p, +r.dataset.s, +r.dataset.a) : jumpTo(+r.dataset.p); };
  $("q").focus();
}
function route() {
  const h = location.hash;
  if (h === "#index") showIndex(); else if (h === "#search") showSearch(); else closeScreen();
}

// ---------- gestures on the page ----------
function bindStage() {
  const stg = $("stage"), ptrs = new Map(); let last = null, tapT = 0, tapTimer = null, start = null;
  const clamp = () => {
    if (st.scale <= 1.001) { st.ox = st.oy = 0; return; }
    const r = stg.getBoundingClientRect(), mx = r.width * (st.scale - 1) / 2, my = r.height * (st.scale - 1) / 2;
    st.ox = Math.min(mx, Math.max(-mx, st.ox)); st.oy = Math.min(my, Math.max(-my, st.oy));
  };
  const rel = (x, y) => { const r = stg.getBoundingClientRect(); return [x - r.left - r.width / 2, y - r.top - r.height / 2]; };
  const zoomAt = (ns, cx, cy) => {
    ns = Math.min(6, Math.max(1, ns)); const z = ns / st.scale; const [rx, ry] = rel(cx, cy);
    st.ox = (st.ox - rx) * z + rx; st.oy = (st.oy - ry) * z + ry; st.scale = ns; clamp(); fit();
  };
  stg.addEventListener("pointerdown", e => {
    if (e.target.closest("#bar")) return;
    stg.setPointerCapture(e.pointerId); ptrs.set(e.pointerId, [e.clientX, e.clientY]);
    start = {x: e.clientX, y: e.clientY, t: performance.now(), moved: false}; last = null;
  });
  stg.addEventListener("pointermove", e => {
    if (!ptrs.has(e.pointerId)) return;
    const prev = ptrs.get(e.pointerId); ptrs.set(e.pointerId, [e.clientX, e.clientY]);
    if (start && Math.hypot(e.clientX - start.x, e.clientY - start.y) > 10) start.moved = true;
    if (ptrs.size >= 2) {
      const [a, b] = [...ptrs.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]), cx = (a[0] + b[0]) / 2, cy = (a[1] + b[1]) / 2;
      if (last) { zoomAt(st.scale * d / last.d, cx, cy); st.ox += cx - last.cx; st.oy += cy - last.cy; clamp(); fit(); }
      last = {d, cx, cy}; if (start) start.moved = true;
    } else if (st.scale > 1.001) { st.ox += e.clientX - prev[0]; st.oy += e.clientY - prev[1]; clamp(); fit(); }
  });
  const up = e => {
    if (!ptrs.has(e.pointerId)) return; ptrs.delete(e.pointerId); last = null;
    if (ptrs.size || !start) return;
    const dx = e.clientX - start.x, dy = e.clientY - start.y, dt = performance.now() - start.t, s0 = start; start = null;
    if (!s0.moved && dt < 350) {
      const now = performance.now();
      if (now - tapT < 300) { clearTimeout(tapTimer); tapT = 0;
        if (st.scale > 1.05) { st.scale = 1; st.ox = st.oy = 0; fit(); } else zoomAt(2.6, e.clientX, e.clientY);
      } else { tapT = now; tapTimer = setTimeout(() => { st.bars = !st.bars; $("bar").classList.toggle("show", st.bars); }, 280); }
    } else if (st.scale <= 1.001 && Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) goPage(st.page + (dx > 0 ? 1 : -1)); // RTL: swipe right = next page
  };
  stg.addEventListener("pointerup", up); stg.addEventListener("pointercancel", up);
  stg.addEventListener("wheel", e => { if (e.ctrlKey || st.scale > 1) { e.preventDefault(); zoomAt(st.scale * (e.deltaY < 0 ? 1.15 : 1 / 1.15), e.clientX, e.clientY); } }, {passive: false});
  addEventListener("keydown", e => {
    if (location.hash || $("sheet").style.display === "block" || e.target.tagName === "INPUT") return;
    if (e.key === "ArrowLeft") goPage(st.page + 1); else if (e.key === "ArrowRight") goPage(st.page - 1);
  });
  addEventListener("resize", fit);
}

// ---------- init ----------
async function init() {
  applyTheme();
  const d = await (await fetch("data/quran.json")).json();
  S = d.s; A = d.a; const jm = new Map();
  for (const a of A) { (byPage[a[2]] ||= []).push(a); byKey.set(a[0] * 1000 + a[1], a); if (!jm.has(a[3]) || jm.get(a[3]) > a[2]) jm.set(a[3], a[2]); }
  juzStart = [...jm.entries()].sort((x, y) => x[0] - y[0]);
  const keys = [...Object.keys(TITLES)];
  const ok = await Promise.all(keys.map(k => fetch(`data/tafsir_${k}.json`, {method: "HEAD"}).then(r => r.ok).catch(() => false)));
  editions = keys.filter((k, i) => ok[i]).map(k => ({key: k, title: TITLES[k]}));
  if (!editions.some(e => e.key === st.edition)) st.edition = editions[0]?.key || null;
  $("loading").remove(); $("reader").style.visibility = "visible";
  bindStage(); loadPageState(); applyPanel(); showPage();
  addEventListener("hashchange", route); route();
}
init().catch(e => { document.body.insertAdjacentHTML("beforeend", `<p style="padding:20px;color:red">حصل خطأ أثناء تجهيز البيانات:<br>${esc(String(e))}</p>`); });
