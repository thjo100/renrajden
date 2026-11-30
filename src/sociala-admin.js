// Adminläget: bilder till OK Renens Instagram. Knappen "Instagram" i adminraden öppnar dialogen.
//
// Bilderna ritas i webbläsaren på en canvas, med årets lopp, veckans nyheter och foton ur Bilder.
// Inget publiceras härifrån: administratören kopierar eller laddar ner bilderna (eller delar dem
// direkt till Instagram från mobilen) och lägger upp dem själv. Innehållet bestäms i src/sociala.js.
//
// Veckans karusell ritas som en enda bred bild och delas i rutor på 1080 × 1350 px. Spåret, fotona
// och km-skyltarna går över skarvarna, så att bilden hänger ihop när man sveper. Text hamnar aldrig
// på en skarv.
import { $, el, toast, openDialog, initDialog, todayIso } from "./ui.js";
import { getContent } from "./cms/runtime.js";
import { S as newsState } from "./news.js";
import { getMedia, refreshMedia } from "./bilder.js";
import { plan, slidesFor, photoPlan, fileName, clipName, extraName, SIZES, SLIDE_COUNTS, FILM, PHOTO_SOURCES, CLIPS, CLIP_LENGTHS, CLIP_FORMATS, SHOTS, HISTORY_VIEWS } from "./sociala.js";
import { C, F, font, fit, para, fitPara, dims, cover, shadow, noShadow, U, cache, loadImg, assets, bib, chip, eyebrow, blueBg } from "./sociala-rita.js";
import { giftAd } from "./sociala-julklapp.js";
import { winnersImage } from "./sociala-segrare.js";

const SLIDE = SIZES.post[0], H = SIZES.post[1];
const PAD = 96;

/* ---------- Stillbilder ur filmen ---------- */
// Filmen ligger på sajten (samma adress), så stillbilderna går att spara från canvasen.
let filmP = null;
function film() {
  return (filmP ??= new Promise((resolve, reject) => {
    const v = document.createElement("video");
    v.muted = true; v.playsInline = true; v.preload = "auto";
    const t = setTimeout(() => fail(), 30000);
    const fail = () => { clearTimeout(t); filmP = null; reject(new Error("film")); };
    v.addEventListener("loadeddata", () => { clearTimeout(t); resolve(v); }, { once: true });
    v.addEventListener("error", fail, { once: true });
    v.src = FILM.src;
    v.load();
  }));
}
let filmQueue = Promise.resolve(); // en sökning i taget i samma videoelement
function frame(sec) {
  const key = "film@" + sec;
  if (!cache.has(key)) {
    const p = (filmQueue = filmQueue.catch(() => {}).then(async () => {
      const v = await film();
      await new Promise((resolve, reject) => {
        const t = setTimeout(() => reject(new Error("seek")), 10000);
        v.addEventListener("seeked", () => { clearTimeout(t); resolve(); }, { once: true });
        v.currentTime = Math.min(sec, (v.duration || sec + 1) - 0.1);
      });
      const c = Object.assign(document.createElement("canvas"), { width: v.videoWidth, height: v.videoHeight });
      c.getContext("2d").drawImage(v, 0, 0);
      return c;
    }));
    cache.set(key, p);
    p.catch(() => cache.delete(key));
  }
  return cache.get(key);
}

/** Laddar n foton, ur Bilder och/eller filmen (se photoPlan). Ett foto som inte går att hämta byts mot nästa. */
async function photos(n, seed, source) {
  if (source !== "film" && getMedia().source === "loading") await refreshMedia();
  const out = [];
  for (const x of photoPlan(getMedia().items, n, seed, source)) {
    if (out.length >= n) break;
    try { out.push(x.frame != null ? await frame(x.frame) : await loadImg(x.media.src, !x.media.src.startsWith("/"))); }
    catch { /* nästa */ }
  }
  for (let i = 0; out.length && out.length < n; i++) out.push(out[i]); // för få foton: samma igen
  return out;
}

/* ---------- Delar som används i flera bilder ---------- */
/** Den röd-vita randen från sidans hero, liggande. */
function stripe(ctx, x, y, w) {
  ctx.fillStyle = C.white; ctx.fillRect(x, y, w, 48);
  ctx.fillStyle = C.red; ctx.fillRect(x, y + 10, w, 28);
}
function photoCard(ctx, img, cx, cy, maxW, maxH, rot) {
  const [iw, ih] = dims(img);
  const r = Math.min(1.45, Math.max(0.78, iw / ih));
  let w = maxW, h = w / r;
  if (h > maxH) { h = maxH; w = h * r; }
  const b = 18;
  ctx.save();
  ctx.translate(cx, cy); ctx.rotate(rot);
  shadow(ctx, 50, 24, 0.4);
  ctx.fillStyle = C.white; ctx.fillRect(-w / 2 - b, -h / 2 - b, w + 2 * b, h + 2 * b);
  noShadow(ctx);
  cover(ctx, img, -w / 2, -h / 2, w, h);
  ctx.restore();
}
/** Rund "stämpel" med text. */
function badge(ctx, cx, cy, r, lines, rot = -0.12) {
  ctx.save(); ctx.translate(cx, cy); ctx.rotate(rot);
  ctx.strokeStyle = C.white; ctx.lineWidth = 6;
  ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.stroke();
  ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, r - 16, 0, Math.PI * 2); ctx.stroke();
  ctx.textAlign = "center"; ctx.fillStyle = C.white;
  const lh = r * 0.36, top = -((lines.length - 1) * lh) / 2;
  lines.forEach((l, i) => {
    const mono = l.startsWith("~");
    const t = mono ? l.slice(1) : l;
    if (mono) fit(ctx, t, 600, F.mono, r * 0.16, r * 1.4, 0.1); else fit(ctx, t, 900, F.display, r * 0.4, r * 1.5, 0.03);
    ctx.fillText(t, 0, top + i * lh + r * 0.12);
  });
  ctx.restore();
}
/* ---------- Dagens: inlägg 4:5 och story 9:16 ---------- */
// Fotot överst, randen, nummerlappen över skarven och till höger namn, datum och plats.
// Under nummerlappen dagens "Visste du?". Storyn håller texten borta från Instagrams fält upptill och nedtill.
function single(p, a, photo, [w, h]) {
  const c = Object.assign(document.createElement("canvas"), { width: w, height: h }), ctx = c.getContext("2d");
  const story = h > w * 1.5;
  const ph = story ? 1000 : 700, top = story ? 210 : 56;
  const bw = story ? 440 : 400, bh = story ? 600 : 540, by = ph - (story ? 140 : 150);
  blueBg(ctx, w, h);
  if (photo) cover(ctx, photo, 0, 0, w, ph); else { ctx.fillStyle = C.navy; ctx.fillRect(0, 0, w, ph); }
  const g = ctx.createLinearGradient(0, 0, 0, top + 260);
  g.addColorStop(0, "rgba(4, 13, 26, .55)"); g.addColorStop(1, "rgba(4, 13, 26, 0)");
  ctx.fillStyle = g; ctx.fillRect(0, 0, w, top + 260);
  ctx.drawImage(a.logo, 64, top, 101, 150);
  font(ctx, 600, 28, F.mono, 3); ctx.fillStyle = C.white;
  ctx.fillText("OK RENEN · LULEÅ", 190, top + 40);
  ctx.fillStyle = C.soft; ctx.fillText(U(p.editionText), 190, top + 84);
  chip(ctx, U(p.kicker), w - 64, top, "right");
  stripe(ctx, 0, ph, w);
  // Renhuvudet svagt i bakgrunden, som på sidan
  ctx.save(); ctx.globalAlpha = 0.12; ctx.drawImage(a.ren, w - 520, ph + 120, 700, 790); ctx.restore();

  bib(ctx, p, 64, by, bw, bh, -0.045);
  const x = bw + 130, cw = w - x - 64;
  ctx.fillStyle = C.white;
  const s = fit(ctx, "RENRAJDEN", 900, F.display, 150, cw, 0.02);
  let y = ph + 64 + s * 0.8;
  ctx.fillText("RENRAJDEN", x, y);
  ctx.fillStyle = C.soft;
  const dl = story ? 58 : 52;
  p.dateLines.forEach((t, i) => { fit(ctx, U(t), 700, F.display, story ? 52 : 46, cw, 0.03); ctx.fillText(U(t), x, y + (story ? 72 : 64) + i * dl); });
  y += (story ? 72 : 64) + p.dateLines.length * dl;
  ctx.fillStyle = C.white; font(ctx, 500, story ? 38 : 34, F.body);
  y = para(ctx, p.place, x, y + 8, cw, story ? 48 : 42, 2);
  ctx.fillStyle = C.white; fit(ctx, "RENRAJDEN.SE", 900, F.display, story ? 64 : 48, cw, 0.03);
  ctx.fillText("RENRAJDEN.SE", x, Math.max(y + (story ? 60 : 44), story ? 1440 : 0));

  const fy = by + bh + (story ? 90 : 70);
  eyebrow(ctx, "Visste du?", 64, fy);
  ctx.fillStyle = C.white; font(ctx, 500, story ? 44 : 36, F.body);
  para(ctx, p.fact, 64, fy + (story ? 62 : 52), w - 128, story ? 56 : 46, story ? 3 : 2);
  return c;
}

/* ---------- Veckans: karusell som panorama ---------- */
function panorama(p, a, imgs, n) {
  const W = SLIDE * n;
  const c = Object.assign(document.createElement("canvas"), { width: W, height: H }), ctx = c.getContext("2d");
  blueBg(ctx, W, H);
  const kinds = slidesFor(p, n);

  // Renhuvudet stort och svagt över de två sista rutorna
  ctx.save(); ctx.globalAlpha = 0.1; ctx.drawImage(a.ren, W - 1250, 260, 1003, 1131); ctx.restore();
  // Randen längs vänsterkanten på första rutan
  ctx.fillStyle = C.white; ctx.fillRect(0, 0, 68, H); ctx.fillStyle = C.red; ctx.fillRect(14, 0, 40, H);

  // Spåret: snö med dubbelspår som går genom alla rutor
  const y = (x) => 1150 + 48 * Math.sin((x / W) * Math.PI * n * 0.85 + 0.5) + 18 * Math.sin(x / 210);
  ctx.beginPath(); ctx.moveTo(0, H);
  for (let x = 0; x <= W; x += 8) ctx.lineTo(x, y(x) - 80);
  ctx.lineTo(W, H); ctx.closePath();
  ctx.fillStyle = C.snow; ctx.fill();
  ctx.strokeStyle = C.white; ctx.lineWidth = 8; ctx.beginPath();
  for (let x = 0; x <= W; x += 8) ctx[x ? "lineTo" : "moveTo"](x, y(x) - 96);
  ctx.globalAlpha = 0.6; ctx.stroke(); ctx.globalAlpha = 1;
  ctx.strokeStyle = C.groove; ctx.lineWidth = 7;
  for (const off of [0, 30, 82, 112]) {
    ctx.beginPath();
    for (let x = 0; x <= W; x += 8) ctx[x ? "lineTo" : "moveTo"](x, y(x) + off);
    ctx.stroke();
  }

  // Foton över skarvarna
  for (let k = 1; k < n; k++) {
    const img = imgs[k - 1];
    if (img) photoCard(ctx, img, k * SLIDE + (k % 2 ? 30 : -30), k % 2 ? 805 : 790, 620, 470, k % 2 ? -0.06 : 0.05);
  }

  // Km-skyltar på snökanten, som km-mätaren på sidan. En skylt flyttas om den skulle hamna på en skarv.
  const laps = Math.max(...p.distances.map((d) => d.laps));
  const lapKm = Number(String(p.lapKm).replace(",", "."));
  const x0 = 110, x1 = W - 70;
  for (let i = 0; i <= laps; i++) {
    const last = i === laps;
    const label = i === 0 ? "START" : `${String(Math.round(i * lapKm * 10) / 10).replace(".", ",")} KM${last ? " · MÅL" : ""}`;
    font(ctx, 600, 26, F.mono, 2);
    const fw = ctx.measureText(label).width + 32;
    let fx = last ? x1 - fw : x0 + ((x1 - x0) * i) / laps;
    for (let k = 1; k < n; k++) {
      const seam = k * SLIDE;
      if (fx - 24 < seam && fx + fw + 24 > seam) fx = last || fx + fw / 2 < seam ? seam - 30 - fw : seam + 30;
    }
    const ty = y(fx + fw / 2) - 70;
    ctx.fillStyle = last ? C.navy : C.red; ctx.fillRect(fx, ty, fw, 46);
    ctx.fillStyle = C.white; ctx.fillText(label, fx + 16, ty + 33);
  }

  kinds.forEach((kind, i) => { ctx.save(); ctx.translate(i * SLIDE, 0); SLIDES[kind](ctx, p, a, i, n); ctx.restore(); });
  return c;
}

const TW = SLIDE - 2 * PAD; // textens bredd i en ruta
const MID = { x: 540, y: 790 }; // mitten av ytan mellan fotona

const SLIDES = {
  cover(ctx, p, a) {
    ctx.drawImage(a.logo, PAD, 80, 81, 120);
    eyebrow(ctx, `OK Renen · Vecka ${p.week.no}`, PAD + 110, 130);
    font(ctx, 600, 30, F.mono, 3); ctx.fillStyle = C.white; ctx.textAlign = "right";
    ctx.fillText("SVEP →", SLIDE - PAD, 130); ctx.textAlign = "left";
    ctx.fillStyle = C.white;
    const s = fit(ctx, "RENRAJDEN", 900, F.display, 250, TW, 0.02);
    ctx.fillText("RENRAJDEN", PAD - 6, 210 + s * 0.8);
    ctx.fillStyle = C.soft;
    fit(ctx, U(p.dateLine), 700, F.display, 52, TW, 0.03);
    ctx.fillText(U(p.dateLine), PAD, 500);
    bib(ctx, p, PAD + 10, 560, 360, 470, -0.04);
    // Upplagan som en stämpel bredvid nummerlappen, före fotot över skarven
    const [n, e] = p.editionText.split(" ");
    badge(ctx, 625, 650, 128, ["~RENRAJDEN", U(n), "~" + U(e)], 0.1);
  },
  distances(ctx, p) {
    eyebrow(ctx, "Klassisk stil · Dubbelspår", PAD, 150);
    ctx.fillStyle = C.white;
    fit(ctx, "VÄLJ DISTANS", 900, F.display, 110, TW, 0.02);
    ctx.fillText("VÄLJ DISTANS", PAD, 260);
    const n = p.distances.length, cw = TW / n;
    p.distances.forEach((d, i) => {
      const x = PAD + i * cw;
      ctx.fillStyle = C.white;
      fit(ctx, d.km, 900, F.display, 170, cw - 70);
      ctx.fillText(d.km, x, 440);
      const kw = ctx.measureText(d.km).width;
      font(ctx, 700, 48, F.display, 1); ctx.fillStyle = C.soft; ctx.fillText("KM", x + kw + 8, 440);
      fit(ctx, U(`${d.laps} varv · ${d.classes}`), 600, F.mono, 26, cw - 16, 0.08);
      ctx.fillText(U(`${d.laps} varv · ${d.classes}`), x, 494);
    });
    ctx.textAlign = "center"; ctx.fillStyle = C.white;
    fit(ctx, "EN SLINGA", 900, F.display, 76, 360, 0.02); ctx.fillText("EN SLINGA", MID.x, MID.y - 20);
    ctx.fillStyle = C.soft; ctx.fillText(`${p.lapKm} KM`, MID.x, MID.y + 62);
    ctx.textAlign = "left";
  },
  news(ctx, p) {
    eyebrow(ctx, `Veckans nyhet · ${p.latest.date}`, PAD, 150);
    ctx.fillStyle = C.white;
    fitPara(ctx, U(p.latest.title), { weight: 900, fam: F.display, max: 120, min: 56, x: PAD, y: 190, width: TW, height: 330, maxLines: 4, spacing: 0.01 });
    ctx.textAlign = "center"; ctx.fillStyle = C.soft;
    font(ctx, 600, 30, F.mono, 3); ctx.fillText("LÄS MER PÅ", MID.x, MID.y - 10);
    font(ctx, 900, 64, F.display, 2); ctx.fillStyle = C.white; ctx.fillText("RENRAJDEN.SE", MID.x, MID.y + 60);
    ctx.textAlign = "left";
  },
  seedning(ctx) {
    eyebrow(ctx, "Seedningsgrundande", PAD, 150);
    ctx.fillStyle = C.white;
    fitPara(ctx, "INFÖR VASALOPPET", { weight: 900, fam: F.display, max: 150, min: 70, x: PAD, y: 180, width: TW, height: 230, maxLines: 2 });
    font(ctx, 500, 36, F.body); ctx.fillStyle = C.white;
    para(ctx, "Ett bra resultat i Renrajden kan ge dig en bättre startgrupp i Vasaloppet.", PAD, 470, TW, 46, 2);
    badge(ctx, MID.x, MID.y + 10, 150, ["~VASALOPPET", "SEEDNINGS-", "GRUNDANDE"]);
  },
  winners(ctx, p) {
    eyebrow(ctx, `Segrare ${p.year}`, PAD, 150);
    ctx.fillStyle = C.white;
    font(ctx, 900, 100, F.display, 2); ctx.fillText("GRATTIS!", PAD, 250);
    p.winners.forEach((w, i) => {
      const y = 330 + i * 64;
      font(ctx, 600, 28, F.mono, 2); ctx.fillStyle = C.soft; ctx.fillText(U(w.class), PAD, y);
      ctx.fillStyle = C.white; fit(ctx, w.names, 700, F.body, 40, TW - 140); ctx.fillText(w.names, PAD + 140, y);
    });
    badge(ctx, MID.x, MID.y + 10, 140, ["~RENRAJDEN", String(p.year), "~TACK!"]);
  },
  signup(ctx, p, a, i, n) {
    eyebrow(ctx, p.kicker, PAD, 150);
    ctx.fillStyle = C.white;
    fitPara(ctx, U(p.signup.head), { weight: 900, fam: F.display, max: 160, min: 70, x: PAD, y: 170, width: TW, height: 170, maxLines: 1 });
    font(ctx, 500, 38, F.body); ctx.fillStyle = C.white;
    const yy = para(ctx, p.signup.text, PAD, 400, TW, 48, 2);
    if (p.signup.small) { font(ctx, 600, 28, F.mono, 2); ctx.fillStyle = C.soft; ctx.fillText(U(p.signup.small), PAD, yy + 6); }
    // Sista rutan har inget foto till höger, så adressen får mer plats.
    const cx = i === n - 1 ? 660 : MID.x;
    ctx.textAlign = "center";
    ctx.fillStyle = C.white; fit(ctx, "RENRAJDEN.SE", 900, F.display, 110, i === n - 1 ? 520 : 380, 0.02); ctx.fillText("RENRAJDEN.SE", cx, MID.y + 10);
    ctx.textAlign = "left";
    font(ctx, 600, 28, F.mono, 3);
    const t = "LÄNK I BION", w = ctx.measureText(t).width + 40;
    ctx.fillStyle = C.red; ctx.fillRect(cx - w / 2, MID.y + 50, w, 52);
    ctx.fillStyle = C.white; ctx.fillText(t, cx - w / 2 + 20, MID.y + 86);
  },
};

function split(pano, n) {
  return Array.from({ length: n }, (_, i) => {
    const c = Object.assign(document.createElement("canvas"), { width: SLIDE, height: H });
    c.getContext("2d").drawImage(pano, i * SLIDE, 0, SLIDE, H, 0, 0, SLIDE, H);
    return c;
  });
}

const toBlob = (c, type = "image/jpeg", q = 0.92) => new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error("blob"))), type, q));

/* ---------- Dialogen ---------- */
let D = null;
const st = { mode: "day", date: "", slides: 4, source: "mix", view: "list", round: 0, out: [], urls: [], plan: null, drawing: 0,
  format: "reel", seconds: 8, clips: new Map(), making: null, queue: [] };

function seg(name, options, current, onPick) {
  const box = el("div", { class: "so-seg", role: "group", "aria-label": name });
  options.forEach(([v, t]) => {
    const b = el("button", { type: "button", class: "galleri-chip", "aria-pressed": String(v === current), "data-v": String(v), text: t });
    b.addEventListener("click", () => { box.querySelectorAll("button").forEach((x) => x.setAttribute("aria-pressed", String(x === b))); onPick(v); });
    box.append(b);
  });
  return box;
}

function build() {
  const live = el("p", { class: "sr-only", "aria-live": "polite", id: "so-live" });
  const date = el("input", { type: "date", id: "so-date", value: todayIso() });
  date.addEventListener("change", () => { if (date.value) { st.date = date.value; resetClips(false); draw(); } });
  const again = el("button", { class: "btn btn-quiet btn-sm", type: "button", id: "so-again", text: "Andra foton" });
  again.addEventListener("click", () => { st.round++; draw(); });
  const count = seg("Antal bilder i karusellen", SLIDE_COUNTS.map((n) => [n, `${n} bilder`]), st.slides, (v) => { st.slides = v; draw(); });
  count.id = "so-count";
  const source = seg("Foton från", PHOTO_SOURCES, st.source, (v) => { st.source = v; draw(); });
  const mode = seg("Vilka bilder", [["day", "Dagens"], ["week", "Veckans karusell"], ["clips", "Klipp ur filmen"], ["gift", "Julklappen"], ["history", "Segrare"]], st.mode, (v) => { st.mode = v; draw(); });
  const view = seg("Visa segrarna som", HISTORY_VIEWS, st.view, (v) => { st.view = v; draw(); });
  view.id = "so-view";
  const format = seg("Format", CLIP_FORMATS.map(([id, name]) => [id, name]), st.format, (v) => { st.format = v; resetClips(); });
  const length = seg("Längd", CLIP_LENGTHS.map((n) => [n, `${n} s`]), st.seconds, (v) => { st.seconds = v; resetClips(); });

  const caption = el("textarea", { id: "so-caption", rows: "9", "aria-describedby": "so-caption-hint" });
  const copyText = el("button", { class: "btn btn-quiet btn-sm", type: "button", text: "Kopiera texten" });
  copyText.addEventListener("click", async () => {
    try { await navigator.clipboard.writeText(caption.value); toast("Texten är kopierad"); }
    catch { caption.select(); toast("Markera texten och kopiera den själv (Ctrl+C)."); }
  });
  const share = el("button", { class: "btn btn-red btn-sm", type: "button", id: "so-share", text: "Dela till Instagram…", hidden: true });
  share.addEventListener("click", shareAll);
  const all = el("button", { class: "btn btn-quiet btn-sm", type: "button", id: "so-all", text: "Ladda ner alla" });
  all.addEventListener("click", downloadAll);

  const body = el("div", { class: "dlg-body" },
    el("p", { class: "note", text: "Bilderna ritas av årets lopp, veckans nyheter, foton ur Bilder och stillbilder ur filmen från 2024. Inget läggs upp automatiskt: kopiera eller ladda ner bilderna och lägg upp dem på OK Renens Instagram." }),
    el("div", { class: "so-controls" },
      mode,
      el("div", { class: "field so-date" }, el("label", { for: "so-date", text: "Datum" }), date),
      count, view),
    el("div", { class: "so-controls", id: "so-photos" }, el("span", { class: "so-label", text: "Foton från" }), source, again),
    el("div", { class: "so-controls", id: "so-clipopts", hidden: true }, el("span", { class: "so-label", text: "Format" }), format, el("span", { class: "so-label", text: "Längd" }), length),
    el("div", { class: "so-out", id: "so-out", "aria-busy": "true" }),
    el("div", { class: "so-actions" }, share, all),
    el("div", { class: "field" },
      el("label", { for: "so-caption", text: "Text till inlägget" }),
      el("span", { class: "hint", id: "so-caption-hint", text: "Förslag. Ändra gärna innan du kopierar." }),
      caption),
    el("div", {}, copyText),
    live);
  const dlg = el("dialog", { id: "sociala-dialog", class: "dlg-wide so-dlg", "aria-labelledby": "so-h" },
    el("div", { class: "dlg-head" }, el("h2", { id: "so-h", text: "Bilder till Instagram" }), el("button", { class: "dlg-close", type: "button", "data-close": "", "aria-label": "Stäng" }, "×")),
    body,
    el("div", { class: "dlg-foot" }, el("button", { class: "btn btn-quiet", type: "button", "data-close": "", text: "Stäng" })));
  document.body.append(dlg);
  initDialog(dlg);
  return { dlg, caption, share, all, out: $("#so-out", dlg), count, view, live, date, photosRow: $("#so-photos", dlg), clipRow: $("#so-clipopts", dlg) };
}

const say = (t) => { D.live.textContent = ""; setTimeout(() => { D.live.textContent = t; }, 80); };

function freeUrls() { st.urls.forEach((u) => URL.revokeObjectURL(u)); st.urls = []; }

async function draw() {
  const job = ++st.drawing;
  D.count.hidden = st.mode !== "week";
  D.view.hidden = st.mode !== "history";
  D.photosRow.hidden = !["day", "week"].includes(st.mode);
  D.clipRow.hidden = st.mode !== "clips";
  D.share.closest(".so-actions").hidden = st.mode === "clips";
  if (st.mode === "clips") { drawClips(job); return; }
  D.out.setAttribute("aria-busy", "true");
  D.out.replaceChildren(el("p", { class: "note", text: "Bilderna ritas…" }));
  try {
    const c = getContent();
    const p = plan({ event: c.event, years: c.years, news: newsState.news, today: st.date, round: st.round });
    const a = await assets();
    let canvases, items;
    if (st.mode === "day") {
      const [ph1, ph2] = await photos(2, p.seed, st.source);
      canvases = [single(p, a, ph1, SIZES.post), single(p, a, ph2 || ph1, SIZES.story)];
      items = [
        { title: "Inlägg", info: "4:5 · 1080 × 1350 px", name: fileName(p, "post") },
        { title: "Story", info: "9:16 · 1080 × 1920 px", name: fileName(p, "story"), story: true },
      ];
    } else if (st.mode === "gift") {
      canvases = [giftAd(p, a, SIZES.post), giftAd(p, a, SIZES.story)];
      items = [
        { title: "Inlägg", info: "4:5 · 1080 × 1350 px", name: extraName("julklapp", "post"), alt: "julklapp" },
        { title: "Story", info: "9:16 · 1080 × 1920 px", name: extraName("julklapp", "story"), story: true, alt: "julklapp" },
      ];
    } else if (st.mode === "history") {
      // 42 km och 21 km, som inlägg (en karusell på två bilder) och som story. En distans utan segrare hoppas över.
      const dists = ["42", "21"].filter((d) => p.history[d].rows.some((r) => r.h || r.d || r.other));
      canvases = []; items = [];
      for (const [fmt, size, label] of [["post", SIZES.post, "4:5 · 1080 × 1350 px"], ["story", SIZES.story, "9:16 · 1080 × 1920 px"]]) {
        for (const d of dists) {
          canvases.push(winnersImage(p, a, d, st.view, size));
          items.push({ title: `${d} km, ${fmt === "post" ? "inlägg" : "story"}`, info: label, name: extraName("segrare", fmt, d, st.view), story: fmt === "story", alt: `segrare-${d}` });
        }
      }
    } else {
      const n = st.slides;
      const imgs = await photos(n - 1, p.seed, st.source);
      canvases = split(panorama(p, a, imgs, n), n);
      items = canvases.map((_, i) => ({ title: `Bild ${i + 1} av ${n}`, info: "4:5 · 1080 × 1350 px", name: fileName(p, "slide", i, n) }));
    }
    const blobs = await Promise.all(canvases.map((cv) => toBlob(cv)));
    if (job !== st.drawing) return;
    freeUrls();
    st.plan = p;
    st.out = items.map((it, i) => ({ ...it, canvas: canvases[i], blob: blobs[i] }));
    render();
    D.caption.value = { day: p.caption.day, week: p.caption.week, gift: p.caption.gift, history: p.caption.history }[st.mode];
    say({ day: "Dagens inlägg och story är klara.", week: `Veckans karusell med ${st.slides} bilder är klar.`,
      gift: "Reklamen för julklappen är klar.", history: "Bilderna med segrarna är klara." }[st.mode]);
  } catch (e) {
    if (job !== st.drawing) return;
    D.out.replaceChildren(el("p", { class: "note", text: e && e.name === "SecurityError"
      ? "Ett foto från Storage gick inte att använda. Välj Andra foton."
      : "Bilderna kunde inte ritas. Ladda om sidan och försök igen." }));
  } finally {
    if (job === st.drawing) D.out.removeAttribute("aria-busy");
  }
}

function render() {
  const week = st.mode === "week";
  const cards = st.out.map((o, i) => {
    const url = URL.createObjectURL(o.blob);
    st.urls.push(url);
    const copy = el("button", { class: "btn btn-quiet btn-sm", type: "button", text: "Kopiera", "aria-label": `Kopiera ${o.title.toLowerCase()}` });
    copy.addEventListener("click", () => copyImage(o));
    const dl = el("a", { class: "btn btn-quiet btn-sm", href: url, download: o.name, text: "Ladda ner", "aria-label": `Ladda ner ${o.title.toLowerCase()}` });
    return el("figure", { class: "so-card" + (week ? " so-slide" : o.story ? " so-story" : "") },
      el("img", { src: url, alt: `${o.title}: ${altText(i)}`, width: o.canvas.width, height: o.canvas.height }),
      el("figcaption", {}, el("b", { text: o.title }), el("span", { text: o.info })),
      el("div", { class: "so-btns" }, copy, dl));
  });
  const list = el("div", { class: week ? "so-strip" : "so-grid" }, ...cards);
  const nodes = [list];
  if (week) nodes.unshift(el("p", { class: "note", text: "Svep i raden för att se hur karusellen ser ut på Instagram. Lägg upp bilderna i ordning, 1 först." }));
  D.out.replaceChildren(...nodes);
  D.all.textContent = st.out.length === 2 ? "Ladda ner båda" : `Ladda ner alla ${st.out.length}`;
  const files = st.out.map((o) => new File([o.blob], o.name, { type: "image/jpeg" }));
  D.share.hidden = !(navigator.canShare && navigator.canShare({ files }));
}

function altText(i) {
  const p = st.plan;
  const alt = st.out[i] && st.out[i].alt;
  if (alt === "julklapp") return `Årets julklapp: ge bort en startplats på Renrajden ${p.year}, ${p.dateLines[0].toLowerCase()}. Från ${p.gift.from}. ${p.gift.url}.`;
  if (alt && alt.startsWith("segrare-")) {
    const d = alt.slice(8), rows = p.history[d].rows.filter((r) => r.kind === "held" && (r.h || r.d || r.other));
    return `Segrarna på ${d} km i Renrajden: ` + rows.map((r) => `${r.year} ${[r.h, r.d, r.other].filter(Boolean).join(" och ")}`).join(", ") + ".";
  }
  if (st.mode === "day") return `${p.big} ${p.label}, Renrajden ${p.year}, den ${p.editionText}, ${p.dateLine}.`;
  const kind = slidesFor(p, st.slides)[i];
  return {
    cover: `Renrajden ${p.year}, den ${p.editionText}, ${p.big} ${p.label}.`, distances: "Välj distans: " + p.distances.map((d) => d.km + " km").join(", ") + ".",
    news: p.latest ? `Veckans nyhet: ${p.latest.title}.` : "", seedning: "Seedningsgrundande inför Vasaloppet.",
    winners: `Segrare ${p.year}.`, signup: `${p.signup.head}. ${p.signup.text}`,
  }[kind] || "";
}

async function copyImage(o) {
  try {
    if (!navigator.clipboard || !window.ClipboardItem) throw new Error("clipboard");
    // Urklippet tar bara PNG. Ett löfte i ClipboardItem gör att Safari godkänner kopieringen.
    await navigator.clipboard.write([new ClipboardItem({ "image/png": toBlob(o.canvas, "image/png") })]);
    toast(`${o.title} är kopierad. Klistra in där du vill ha den.`);
  } catch {
    toast("Webbläsaren kan inte kopiera bilder. Ladda ner bilden i stället.");
  }
}

async function downloadAll() {
  for (const [i, o] of st.out.entries()) {
    const a = el("a", { href: st.urls[i], download: o.name });
    document.body.append(a); a.click(); a.remove();
    await new Promise((r) => setTimeout(r, 350)); // annars stoppar en del webbläsare de följande filerna
  }
  toast(st.out.length === 1 ? "Bilden laddas ner" : `${st.out.length} bilder laddas ner`);
}

async function shareAll() {
  const files = st.out.map((o) => new File([o.blob], o.name, { type: "image/jpeg" }));
  try { await navigator.share({ files }); }
  catch (e) { if (!e || e.name !== "AbortError") toast("Det gick inte att dela. Ladda ner bilderna i stället."); }
}

/* ---------- Klipp ur filmen (src/sociala-film.js) ---------- */
let filmMod = null;
const loadFilm = () => (filmMod ??= import("./sociala-film.js").catch((e) => { filmMod = null; throw e; }));
const fmt = () => CLIP_FORMATS.find((f) => f[0] === st.format);
const clipKey = (c) => `${c.id}|${st.format}|${st.seconds}|${st.date}`;

/** Glömmer gjorda klipp när format, längd eller datum ändras. */
function resetClips(redraw = true) {
  if (st.making) st.making.cancel = true;
  st.queue = [];
  st.clips.forEach((x) => URL.revokeObjectURL(x.url));
  st.clips.clear();
  if (redraw && st.mode === "clips") draw();
}

function clipPlan() {
  const c = getContent();
  return plan({ event: c.event, years: c.years, news: newsState.news, today: st.date, round: st.round });
}

async function drawClips(job) {
  const p = clipPlan();
  st.plan = p;
  D.caption.value = p.caption.clip;
  let mod;
  try { mod = await loadFilm(); }
  catch { D.out.replaceChildren(el("p", { class: "note", text: "Klippen kunde inte laddas. Ladda om sidan och försök igen." })); D.out.removeAttribute("aria-busy"); return; }
  if (job !== st.drawing) return;
  if (!mod.canMakeClips()) {
    D.out.replaceChildren(el("p", { class: "note", text: "Den här webbläsaren kan inte göra filmklipp. Använd Chrome, Edge eller Safari." }));
    D.out.removeAttribute("aria-busy");
    return;
  }
  const [, fname] = fmt();
  const all = el("button", { class: "btn btn-red btn-sm", type: "button", id: "so-clips-all", text: "Skapa alla klipp" });
  all.addEventListener("click", () => { st.queue = CLIPS.filter((c) => !st.clips.has(clipKey(c))); next(); });
  D.out.replaceChildren(
    el("p", { class: "note", text: `${st.seconds} sekunder, ${fname}. Utvalda scener ur filmen från ${FILM.year} med text, och sist sajtens förstasida som flyger in och zoomar. Ett klipp tar ungefär lika lång tid att göra som det är långt, ha fliken öppen under tiden. Klippen har inget ljud: lägg till musik i Instagram.` }),
    el("div", {}, all),
    el("div", { class: "so-grid so-clips" }, ...CLIPS.map((c) => clipCard(c))));
  D.out.removeAttribute("aria-busy");
}

function clipCard(c) {
  const [, fname, W, H] = fmt();
  const card = el("figure", { class: "so-card so-clip", "data-clip": c.id });
  const media = el("div", { class: "so-media", style: `aspect-ratio: ${W} / ${H}` });
  const done = st.clips.get(clipKey(c));
  if (done) {
    media.append(el("video", { src: done.url, controls: true, muted: true, loop: true, playsinline: true, "aria-label": `Klippet ${c.name}` }));
  } else {
    // Stillbild ur klippets första scen som förhandsvisning
    const [a, b] = SHOTS[c.shots[0]];
    const cv = el("canvas", { width: String(Math.round(W / 2)), height: String(Math.round(H / 2)), "aria-hidden": "true" });
    media.append(cv, el("span", { class: "so-media-name", text: c.name }));
    frame(Math.round(((a + b) / 2) * 10) / 10).then((img) => cover(cv.getContext("2d"), img, 0, 0, cv.width, cv.height)).catch(() => {});
  }
  const status = el("p", { class: "md-status", "aria-live": "polite" });
  const prog = el("progress", { class: "md-prog", max: "100", value: "0", hidden: true, "aria-label": `Skapar ${c.name}` });
  const btns = el("div", { class: "so-btns" });
  if (done) {
    btns.append(el("a", { class: "btn btn-quiet btn-sm", href: done.url, download: done.name, text: "Ladda ner", "aria-label": `Ladda ner klippet ${c.name}` }));
    const file = new File([done.blob], done.name, { type: done.type });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      const sh = el("button", { class: "btn btn-red btn-sm", type: "button", text: "Dela…", "aria-label": `Dela klippet ${c.name}` });
      sh.addEventListener("click", async () => { try { await navigator.share({ files: [file] }); } catch (e) { if (!e || e.name !== "AbortError") toast("Det gick inte att dela. Ladda ner klippet i stället."); } });
      btns.append(sh);
    }
    if (done.ext !== "mp4") status.textContent = "Sparat som WebM. Instagram vill ha MP4: gör klippet i Chrome, Edge eller Safari.";
  } else {
    const make = el("button", { class: "btn btn-quiet btn-sm", type: "button", "data-make": c.id, text: "Skapa klipp", "aria-label": `Skapa klippet ${c.name}` });
    make.addEventListener("click", () => { if (!st.queue.includes(c)) st.queue.push(c); next(); });
    btns.append(make);
  }
  card.append(media,
    el("figcaption", {}, el("b", { text: c.name }), el("span", { text: `${fname} · ${st.seconds} s` })),
    el("p", { class: "so-about", text: c.about }), status, prog, btns);
  card._ui = { status, prog, btns };
  return card;
}

/** Gör klippen i kön, ett i taget. */
async function next() {
  if (st.making || !st.queue.length) return;
  const c = st.queue.shift(), key = clipKey(c), job = { cancel: false };
  st.making = job;
  const card = () => D.out.querySelector(`[data-clip="${c.id}"]`);
  const ui = () => card()?._ui;
  const show = (text, pct) => { const u = ui(); if (!u) return; u.status.textContent = text; u.prog.hidden = pct == null; if (pct != null) u.prog.value = pct; };
  if (ui()) {
    const cancel = el("button", { class: "btn btn-quiet btn-sm", type: "button", text: "Avbryt", "aria-label": `Avbryt klippet ${c.name}` });
    cancel.addEventListener("click", () => { job.cancel = true; st.queue = []; });
    ui().btns.replaceChildren(cancel);
  }
  show("Förbereder filmen…", 0);
  say(`Skapar klippet ${c.name}.`);
  try {
    const mod = await loadFilm();
    const p = clipPlan();
    const r = await mod.renderClip({
      p, clip: c, seconds: st.seconds, format: fmt(), host: D.dlg,
      onProgress: (x) => show(`Skapar … ${Math.round(x * 100)} %`, Math.round(x * 100)),
      cancelled: () => job.cancel,
    });
    const name = clipName(p, c, st.format, r.ext);
    st.clips.set(key, { blob: r.blob, url: URL.createObjectURL(r.blob), name, ext: r.ext, type: r.type });
    say(`Klippet ${c.name} är klart.`);
  } catch (e) {
    if (!job.cancel) { toast(`Klippet ${c.name} kunde inte skapas. ${(e && e.message && !/^[a-z]+$/.test(e.message)) ? e.message : "Försök igen."}`); }
  } finally {
    st.making = null;
    const old = card();
    if (old && st.mode === "clips") old.replaceWith(clipCard(c));
    if (st.queue.length && !job.cancel) next();
  }
}

/** Öppnar dialogen. Anropas från admin.js. */
export function openSociala() {
  if (!D) {
    D = build();
    D.dlg.addEventListener("close", () => { st.drawing++; if (st.making) st.making.cancel = true; st.queue = []; });
  }
  st.date = D.date.value || todayIso();
  openDialog(D.dlg);
  draw();
}
