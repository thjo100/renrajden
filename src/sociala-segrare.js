// Segrarna genom åren till Instagram: en bild per distans (42 och 21 km), som lista eller matris,
// i inlägg (4:5) och story (9:16). Innehållet kommer från winnerHistory() i src/sociala.js, alltså
// resultatarkivet. Laddas bara för administratörer.
//
// Lista: ett år per rad, senaste först, med herrar och damer i var sin kolumn (som tabellen Segrare i
// arkivet på sajten). Matris: en ruta per år, äldst först, tre i bredd. År utan tävling står kvar,
// överstrukna, och årets lopp är en röd ruta: vem vinner?
import { C, F, font, fit, para, U, rrect, chip, blueBg } from "./sociala-rita.js";

const PAD = 84;
const MARK = 9; // radie på pricken för den som vunnit flera gånger

/** Namn med röd prick framför om personen vunnit distansen flera gånger. Krymper för att rymmas. */
function name(ctx, text, x, y, width, size, champs, min = 18) {
  if (!text) { font(ctx, 500, size, F.body); ctx.fillStyle = "rgba(255,255,255,.45)"; ctx.fillText("–", x, y); return; }
  const multi = text.split(/,\s*/).some((n) => champs.has(n));
  const off = multi ? MARK * 2 + 10 : 0;
  let s = fit(ctx, text, 700, F.body, size, width - off, 0, min);
  // Ett långt namn med mellannamn krymper för mycket: förkorta mellannamnen ("Samuel M. Nordlund").
  const short = text.replace(/^(\S+) (.+) (\S+)$/, (_, a, mid, b) => `${a} ${mid.split(" ").map((m) => m[0] + ".").join(" ")} ${b}`);
  if (s < size * 0.75 && short !== text) { text = short; s = fit(ctx, text, 700, F.body, size, width - off, 0, min); }
  ctx.fillStyle = C.white; ctx.fillText(text, x + off, y);
  if (multi) { ctx.fillStyle = C.red; ctx.strokeStyle = C.white; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(x + MARK, y - s * 0.34, MARK, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); }
}

function header(ctx, p, a, dist, w, top) {
  const h = p.history;
  ctx.drawImage(a.logo, PAD, top, 81, 120);
  font(ctx, 600, 28, F.mono, 3); ctx.fillStyle = C.soft;
  ctx.fillText("OK RENEN · RESULTATARKIVET", PAD + 108, top + 40);
  chip(ctx, `${dist} KM`, w - PAD, top, "right");
  ctx.fillStyle = C.white;
  const s = fit(ctx, "SEGRARNA", 900, F.display, 170, w - 2 * PAD - 110, 0.02);
  ctx.fillText("SEGRARNA", PAD + 104, top + 64 + s * 0.8);
  ctx.fillStyle = C.soft;
  const sub = U(`${dist} km klassiskt · ${h.first}–${h.last} · ${h.held} lopp`);
  fit(ctx, sub, 700, F.display, 44, w - 2 * PAD, 0.03);
  ctx.fillText(sub, PAD, top + 64 + s * 0.8 + 70);
  return top + 64 + s * 0.8 + 70;
}

/** Foten: de som vunnit flera gånger och adressen. Returnerar y där foten börjar. */
function footer(ctx, champs, w, bottom) {
  ctx.fillStyle = C.white;
  fit(ctx, "RENRAJDEN.SE", 900, F.display, 56, 400, 0.02);
  ctx.textAlign = "right"; ctx.fillText("RENRAJDEN.SE", w - PAD, bottom); ctx.textAlign = "left";
  if (!champs.length) return bottom - 60;
  const text = champs.map((c) => `${c.name} ${c.wins}`).join(" · ");
  ctx.fillStyle = C.red; ctx.strokeStyle = C.white; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(PAD + MARK, bottom - 16, MARK, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  font(ctx, 600, 24, F.mono, 2); ctx.fillStyle = C.soft;
  ctx.fillText("FLERA SEGRAR", PAD + MARK * 2 + 12, bottom - 8);
  const lx = PAD + MARK * 2 + 12 + ctx.measureText("FLERA SEGRAR").width + 18;
  ctx.fillStyle = C.white; fit(ctx, text, 700, F.body, 30, w - PAD - 420 - lx, 0, 18);
  ctx.fillText(text, lx, bottom - 8);
  return bottom - 60;
}

const yearLabel = (r) => String(r.year);
const kmTag = (r, dist) => (r.km && String(r.km) !== dist ? `${r.km} km` : "");

/* ---------- Lista ---------- */
function list(ctx, p, rows, champs, dist, w, y0, y1, story) {
  const TW = w - 2 * PAD, yc = 170, colW = (TW - yc) / 2, k = story ? 1.2 : 1;
  font(ctx, 600, 24, F.mono, 3); ctx.fillStyle = C.soft;
  ctx.fillText("ÅR", PAD, y0 + 26); ctx.fillText("HERRAR", PAD + yc, y0 + 26); ctx.fillText("DAMER", PAD + yc + colW, y0 + 26);
  const items = [...rows].reverse(); // senaste först, som på sajten
  const weight = (r) => (r.kind === "cancelled" ? 0.6 : r.kind === "next" ? 1.15 : 1);
  const top = y0 + 50, total = items.reduce((t, r) => t + weight(r), 0);
  const rh = Math.min(96 * k, (y1 - top) / total);
  let y = top;
  items.forEach((r, i) => {
    const hh = rh * weight(r), mid = y + hh / 2;
    if (r.kind === "next") {
      ctx.fillStyle = C.red; rrect(ctx, PAD - 20, y + 4, TW + 40, hh - 8, 10); ctx.fill();
      font(ctx, 900, Math.min(60 * k, hh * 0.62), F.display, 1); ctx.fillStyle = C.white; ctx.fillText(yearLabel(r), PAD, mid + hh * 0.2);
      const t = `${r.note} · Vem vinner den ${p.editionText}?`;
      fit(ctx, t, 700, F.body, Math.min(36 * k, hh * 0.4), TW - yc, 0, 18); ctx.fillText(t, PAD + yc, mid + hh * 0.13);
    } else if (r.kind === "cancelled") {
      font(ctx, 900, Math.min(40 * k, hh * 0.68), F.display, 1); ctx.fillStyle = "rgba(255,255,255,.45)";
      const yw = ctx.measureText(yearLabel(r)).width;
      ctx.fillText(yearLabel(r), PAD, mid + hh * 0.22);
      ctx.strokeStyle = "rgba(255,255,255,.6)"; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(PAD - 4, mid + 2); ctx.lineTo(PAD + yw + 4, mid + 2); ctx.stroke();
      font(ctx, 500, Math.min(28 * k, hh * 0.5), F.body); ctx.fillStyle = "rgba(221,233,247,.7)";
      ctx.fillText(r.note, PAD + yc, mid + hh * 0.18);
    } else {
      if (i % 2 === 0) { ctx.fillStyle = "rgba(255,255,255,.06)"; ctx.fillRect(PAD - 20, y + 2, TW + 40, hh - 4); }
      font(ctx, 900, Math.min(60 * k, hh * 0.62), F.display, 1); ctx.fillStyle = C.white; ctx.fillText(yearLabel(r), PAD, mid + hh * 0.2);
      const tag = kmTag(r, dist);
      if (tag) { font(ctx, 600, 18, F.mono, 1); ctx.fillStyle = C.soft; ctx.fillText(U(tag), PAD, mid + hh * 0.2 + 22); }
      const size = Math.min(38 * k, hh * 0.44);
      if (r.h || r.d) {
        name(ctx, r.h, PAD + yc, mid + size * 0.35, colW - 20, size, champs);
        name(ctx, r.d, PAD + yc + colW, mid + size * 0.35, colW - 10, size, champs);
      } else name(ctx, r.other, PAD + yc, mid + size * 0.35, TW - yc, size, champs);
    }
    y += hh;
  });
}

/* ---------- Matris ---------- */
function matrix(ctx, p, rows, champs, dist, w, y0, y1) {
  const TW = w - 2 * PAD, cols = 3, gap = 18;
  const n = rows.length, lines = Math.ceil(n / cols);
  const cw = (TW - gap * (cols - 1)) / cols, ch = Math.min(260, (y1 - y0 - gap * (lines - 1)) / lines);
  rows.forEach((r, i) => {
    const x = PAD + (i % cols) * (cw + gap), y = y0 + Math.floor(i / cols) * (ch + gap);
    const ys = Math.min(64, ch * 0.34), inner = cw - 44;
    if (r.kind === "next") {
      ctx.fillStyle = C.red; rrect(ctx, x, y, cw, ch, 14); ctx.fill();
      font(ctx, 900, ys, F.display, 1); ctx.fillStyle = C.white; ctx.fillText(yearLabel(r), x + 22, y + 22 + ys * 0.8);
      fit(ctx, "VEM VINNER?", 900, F.display, Math.min(48, ch * 0.22), inner, 0.02); ctx.fillText("VEM VINNER?", x + 22, y + ch * 0.68);
      fit(ctx, r.note, 700, F.body, Math.min(26, ch * 0.13), inner, 0, 14); ctx.fillText(r.note, x + 22, y + ch * 0.68 + Math.min(40, ch * 0.2));
      return;
    }
    if (r.kind === "cancelled") {
      ctx.strokeStyle = "rgba(255,255,255,.35)"; ctx.lineWidth = 3; ctx.setLineDash([12, 10]);
      rrect(ctx, x + 2, y + 2, cw - 4, ch - 4, 14); ctx.stroke(); ctx.setLineDash([]);
      font(ctx, 900, ys, F.display, 1); ctx.fillStyle = "rgba(255,255,255,.45)";
      const yw = ctx.measureText(yearLabel(r)).width;
      ctx.fillText(yearLabel(r), x + 22, y + 22 + ys * 0.8);
      ctx.strokeStyle = "rgba(255,255,255,.6)"; ctx.beginPath(); ctx.moveTo(x + 18, y + 22 + ys * 0.45); ctx.lineTo(x + 26 + yw, y + 22 + ys * 0.45); ctx.stroke();
      font(ctx, 500, Math.min(26, ch * 0.13), F.body); ctx.fillStyle = "rgba(221,233,247,.75)";
      para(ctx, r.note, x + 22, y + 22 + ys + Math.min(44, ch * 0.2), inner, Math.min(32, ch * 0.16), 2);
      return;
    }
    ctx.fillStyle = "rgba(255,255,255,.1)"; rrect(ctx, x, y, cw, ch, 14); ctx.fill();
    font(ctx, 900, ys, F.display, 1); ctx.fillStyle = C.white; ctx.fillText(yearLabel(r), x + 22, y + 22 + ys * 0.8);
    const tag = kmTag(r, dist);
    if (tag) { const yw = ctx.measureText(yearLabel(r)).width; font(ctx, 600, 18, F.mono, 1); ctx.fillStyle = C.soft; ctx.fillText(U(tag), x + 32 + yw, y + 22 + ys * 0.8); }
    const size = Math.min(30, ch * 0.15), lab = Math.min(20, ch * 0.1);
    const line = (label, text, yy) => {
      font(ctx, 600, lab, F.mono, 2); ctx.fillStyle = C.soft; ctx.fillText(label, x + 22, yy);
      name(ctx, text, x + 22 + lab * 1.6, yy, inner - lab * 1.6, size, champs, 14);
    };
    const yA = y + 22 + ys + (ch - 22 - ys) * 0.38, yB = y + 22 + ys + (ch - 22 - ys) * 0.78;
    if (r.h || r.d) { line("H", r.h, yA); line("D", r.d, yB); } else line("", r.other, yA);
  });
}

/**
 * En bild med segrarna på en distans. dist = "42" eller "21", view = "list" eller "matrix", [w, h] = storleken.
 * Storyn håller texten borta från Instagrams fält upptill och nedtill.
 */
export function winnersImage(p, a, dist, view, [w, h]) {
  const c = Object.assign(document.createElement("canvas"), { width: w, height: h }), ctx = c.getContext("2d");
  const story = h > w * 1.5, top = story ? 220 : 64, bottom = story ? h - 260 : h - 56;
  blueBg(ctx, w, h);
  // Renhuvudet svagt i bakgrunden, och randen längs vänsterkanten
  ctx.save(); ctx.globalAlpha = 0.08; ctx.drawImage(a.ren, w - 640, h - 820, 700, 790); ctx.restore();
  ctx.fillStyle = C.white; ctx.fillRect(0, 0, 32, h); ctx.fillStyle = C.red; ctx.fillRect(7, 0, 18, h);
  const { rows, champs } = p.history[dist];
  const champSet = new Set(champs.map((x) => x.name));
  const y0 = header(ctx, p, a, dist, w, top) + (story ? 70 : 44);
  const y1 = footer(ctx, champs, w, bottom) - (story ? 30 : 10);
  (view === "matrix" ? matrix : list)(ctx, p, rows, champSet, dist, w, y0, y1, story);
  return c;
}
