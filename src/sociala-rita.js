// Gemensamma ritverktyg för bilderna och klippen till Instagram (src/sociala-admin.js och
// src/sociala-film.js): färger och typsnitt från sajten, text som krymper eller bryts, logga,
// renhuvud och nummerlappen. Laddas bara för administratörer.

export const C = {
  blue: "#005DB9", deep: "#004A94", navy: "#0A2A52", red: "#E12627", white: "#FFFFFF",
  soft: "#DDE9F7", ren: "#1F72C6", snow: "#F3F6FA", groove: "#C3D2E4", ink: "#0E1B2E",
};
export const F = {
  display: '"Big Shoulders Display", "Arial Narrow", sans-serif',
  body: '"Familjen Grotesk", system-ui, sans-serif',
  mono: '"JetBrains Mono", ui-monospace, monospace',
};
/* ---------- Ritverktyg ---------- */
export function font(ctx, weight, size, fam, spacing = 0) {
  ctx.font = `${weight} ${size}px ${fam}`;
  if ("letterSpacing" in ctx) ctx.letterSpacing = `${spacing}px`;
}
/** Största storlek (ner till min) där texten ryms på en rad. */
export function fit(ctx, text, weight, fam, max, width, spacing = 0, min = 12) {
  let s = max;
  for (; s > min; s -= 2) { font(ctx, weight, s, fam, spacing * s); if (ctx.measureText(text).width <= width) break; }
  font(ctx, weight, s, fam, spacing * s);
  return s;
}
export function wrap(ctx, text, width) {
  const out = [];
  let line = "";
  for (const w of String(text).split(/\s+/).filter(Boolean)) {
    const t = line ? line + " " + w : w;
    if (!line || ctx.measureText(t).width <= width) line = t; else { out.push(line); line = w; }
  }
  if (line) out.push(line);
  return out;
}
/** Text på flera rader, med … om den inte ryms. Returnerar y under sista raden. */
export function para(ctx, text, x, y, width, lh, maxLines = 99) {
  let ls = wrap(ctx, text, width);
  if (ls.length > maxLines) {
    ls = ls.slice(0, maxLines);
    let last = ls[maxLines - 1] + "…";
    while (ctx.measureText(last).width > width && last.includes(" ")) last = last.replace(/\s*\S+…$/, "…");
    ls[maxLines - 1] = last;
  }
  ls.forEach((l, i) => ctx.fillText(l, x, y + i * lh));
  return y + ls.length * lh;
}
/** Rubrik som krymper tills den ryms på högst maxLines rader och inom höjden. */
export function fitPara(ctx, text, { weight, fam, max, min, x, y, width, height, lh = 0.95, maxLines = 4, spacing = 0 }) {
  let s = max;
  for (; s > min; s -= 4) {
    font(ctx, weight, s, fam, spacing * s);
    const n = wrap(ctx, text, width).length;
    if (n <= maxLines && n * s * lh <= height) break;
  }
  font(ctx, weight, s, fam, spacing * s);
  return para(ctx, text, x, y + s * 0.82, width, s * lh, maxLines);
}
export function rrect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(x, y, w, h, r); else ctx.rect(x, y, w, h);
}
/** Bredd och höjd för en bild, en canvas eller en film. */
export const dims = (img) => [img.naturalWidth || img.videoWidth || img.width, img.naturalHeight || img.videoHeight || img.height];
/** Som object-fit: cover, lite ovanför mitten så att huvuden kommer med. */
export function cover(ctx, img, x, y, w, h) {
  const [iw, ih] = dims(img), s = Math.max(w / iw, h / ih);
  const sw = w / s, sh = h / s;
  ctx.drawImage(img, (iw - sw) / 2, (ih - sh) * 0.4, sw, sh, x, y, w, h);
}
export function shadow(ctx, blur, dy, alpha = 0.35) {
  ctx.shadowColor = `rgba(4, 24, 52, ${alpha})`; ctx.shadowBlur = blur; ctx.shadowOffsetY = dy;
}
export const noShadow = (ctx) => { ctx.shadowColor = "transparent"; ctx.shadowBlur = 0; ctx.shadowOffsetY = 0; };
export const U = (s) => String(s).toLocaleUpperCase("sv");

/* ---------- Filer: bilder, logga och renhuvud ---------- */
export const cache = new Map();
export function loadImg(src, cors) {
  if (!cache.has(src)) {
    cache.set(src, new Promise((resolve, reject) => {
      const i = new Image();
      if (cors) i.crossOrigin = "anonymous"; // filer i Storage: utan CORS går bilden inte att spara från canvasen
      i.decoding = "async";
      i.onload = () => resolve(i);
      i.onerror = () => { cache.delete(src); reject(new Error(src)); };
      i.src = src;
    }));
  }
  return cache.get(src);
}
export async function svg(url, w, h, recolor) {
  const key = url + "|" + (recolor || "");
  if (!cache.has(key)) {
    cache.set(key, (async () => {
      let t = await (await fetch(url)).text();
      if (recolor) t = t.replace(/fill="#[0-9A-Fa-f]{6}"/g, `fill="${recolor}"`);
      t = t.replace("<svg ", `<svg width="${w}" height="${h}" `);
      return loadImg(URL.createObjectURL(new Blob([t], { type: "image/svg+xml" })));
    })());
  }
  return cache.get(key);
}
export const assets = () => Promise.all([
  svg("/grafik/okrenen-logo-vit-rod.svg", 203, 301),
  svg("/grafik/okrenen-ren.svg", 1003, 1131, C.white),
  ...["900 100px", "700 100px"].map((f) => document.fonts.load(`${f} ${F.display}`)),
  ...["400 40px", "500 40px", "700 40px"].map((f) => document.fonts.load(`${f} ${F.body}`)),
  ...["400 30px", "600 30px"].map((f) => document.fonts.load(`${f} ${F.mono}`)),
]).then(([logo, ren]) => ({ logo, ren }));

/** Nummerlappen, som nedräkningen på sidan. */
export function bib(ctx, p, x, y, w, h, rot) {
  ctx.save();
  ctx.translate(x + w / 2, y + h / 2); ctx.rotate(rot); ctx.translate(-w / 2, -h / 2);
  shadow(ctx, 60, 30);
  ctx.fillStyle = C.white; rrect(ctx, 0, 0, w, h, w * 0.035); ctx.fill();
  noShadow(ctx);
  ctx.save(); rrect(ctx, 0, 0, w, h, w * 0.035); ctx.clip();
  const head = h * 0.12;
  ctx.fillStyle = C.red; ctx.fillRect(0, 0, w, head);
  ctx.restore();
  ctx.textAlign = "center"; ctx.fillStyle = C.white;
  fit(ctx, U(`Renrajden · ${p.year}`), 900, F.display, head * 0.52, w * 0.8, 0.12);
  ctx.fillText(U(`Renrajden · ${p.year}`), w / 2, head * 0.68);
  ctx.fillStyle = C.blue;
  for (const [hx, hy] of [[0.06, head + w * 0.07], [0.94, head + w * 0.07], [0.06, h - w * 0.06], [0.94, h - w * 0.06]]) {
    ctx.beginPath(); ctx.arc(w * hx, hy, w * 0.025, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = C.navy;
  const s = fit(ctx, U(p.big), 900, F.display, h * 0.46, w * 0.8);
  ctx.fillText(U(p.big), w / 2, head + h * 0.08 + s * 0.8);
  ctx.fillStyle = C.ink;
  fit(ctx, U(p.label), 600, F.mono, w * 0.07, w * 0.8, 0.1);
  ctx.fillText(U(p.label), w / 2, h * 0.75);
  ctx.strokeStyle = C.groove; ctx.lineWidth = Math.max(3, w * 0.008); ctx.setLineDash([w * 0.025, w * 0.02]);
  ctx.beginPath(); ctx.moveTo(w * 0.12, h * 0.81); ctx.lineTo(w * 0.88, h * 0.81); ctx.stroke(); ctx.setLineDash([]);
  fit(ctx, p.bibFoot, 500, F.body, w * 0.065, w * 0.8);
  ctx.fillText(p.bibFoot, w / 2, h * 0.9);
  ctx.restore();
  ctx.textAlign = "left";
}
export function chip(ctx, text, x, y, align = "left") {
  font(ctx, 600, 28, F.mono, 3);
  const w = ctx.measureText(text).width + 40, x0 = align === "right" ? x - w : x;
  ctx.fillStyle = C.red; ctx.fillRect(x0, y, w, 52);
  ctx.fillStyle = C.white; ctx.fillText(text, x0 + 20, y + 36);
}
export function eyebrow(ctx, text, x, y, color = C.soft) {
  font(ctx, 600, 30, F.mono, 3); ctx.fillStyle = color; ctx.fillText(U(text), x, y);
}
export function blueBg(ctx, w, h) {
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, C.blue); g.addColorStop(1, C.deep);
  ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
}

