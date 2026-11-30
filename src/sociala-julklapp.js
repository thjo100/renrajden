// Reklam för årets julklapp (/julklapp) till Instagram: ett inlägg (4:5) och en story (9:16).
// Bilden är paketet från presentkortet (src/presentkort.css): Renenblått med västens vit-röd-vita rand
// som snöre, rosetten där snörena korsas och nummerlappen med distansen. Innehållet kommer från
// giftPlan() i src/sociala.js. Laddas bara för administratörer.
import { C, F, font, fit, para, shadow, noShadow, U, rrect, chip } from "./sociala-rita.js";

// Rosetten, samma vektorer som på presentkortet (julklapp.html), ritad i en ruta på 120 × 84.
const BOW = [
  ["#B81B1C", "M56 44L37 80L46 76.5L50 84L63 48Z"],
  ["#B81B1C", "M64 44L83 80L74 76.5L70 84L57 48Z"],
  ["#E12627", "M60 40C44 12 10 4 7 29C5 50 40 53 60 40Z"],
  ["#E12627", "M60 40C76 12 110 4 113 29C115 50 80 53 60 40Z"],
];
function bow(ctx, cx, cy, w) {
  const s = w / 120;
  ctx.save();
  ctx.translate(cx - 60 * s, cy - 40 * s); ctx.scale(s, s);
  shadow(ctx, 12 / s, 6 / s, 0.35);
  ctx.lineJoin = "round"; ctx.lineWidth = 2.4; ctx.strokeStyle = C.white;
  for (const [fill, d] of BOW) { const p = new Path2D(d); ctx.fillStyle = fill; ctx.fill(p); }
  noShadow(ctx);
  for (const [, d] of BOW) ctx.stroke(new Path2D(d));
  ctx.lineCap = "round";
  ctx.strokeStyle = "#9E1516"; ctx.lineWidth = 2.2; ctx.globalAlpha = 0.75;
  ctx.stroke(new Path2D("M55 37C42 22 22 17 17 28M65 37C78 22 98 17 103 28"));
  ctx.strokeStyle = C.white; ctx.lineWidth = 1.6; ctx.globalAlpha = 0.5;
  ctx.stroke(new Path2D("M14 24C18 14 30 13 40 18M106 24C102 14 90 13 80 18"));
  ctx.globalAlpha = 1;
  rrect(ctx, 50.5, 30.5, 19, 19, 6.5); ctx.fillStyle = C.red; ctx.fill(); ctx.lineWidth = 2.4; ctx.strokeStyle = C.white; ctx.stroke();
  ctx.restore();
}

/** Snöflinga med sex armar, som på presentkortet. */
function flake(ctx, x, y, r) {
  ctx.save(); ctx.translate(x, y);
  ctx.strokeStyle = C.white; ctx.lineWidth = Math.max(2, r * 0.16); ctx.lineCap = "round";
  for (let i = 0; i < 6; i++) {
    ctx.rotate(Math.PI / 3);
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -r);
    ctx.moveTo(-r * 0.28, -r * 0.78); ctx.lineTo(0, -r * 0.55); ctx.lineTo(r * 0.28, -r * 0.78);
    ctx.stroke();
  }
  ctx.restore();
}

/** Snöret: västens rand, vit 20 %, röd 60 %, vit 20 %. */
function ribbon(ctx, x, y, w, h) {
  const vertical = h > w;
  ctx.fillStyle = C.white; ctx.fillRect(x, y, w, h);
  ctx.fillStyle = C.red;
  if (vertical) ctx.fillRect(x + w * 0.2, y, w * 0.6, h); else ctx.fillRect(x, y + h * 0.2, w, h * 0.6);
}

/** Nummerlappen på paketet: "Startplats", längsta distansen och "Från …". */
function giftBib(ctx, g, cx, cy, w, rot) {
  const h = w * 1.18, head = h * 0.16;
  ctx.save();
  ctx.translate(cx, cy); ctx.rotate(rot); ctx.translate(-w / 2, -h / 2);
  shadow(ctx, 50, 26, 0.4);
  ctx.fillStyle = C.white; rrect(ctx, 0, 0, w, h, w * 0.06); ctx.fill();
  noShadow(ctx);
  ctx.save(); rrect(ctx, 0, 0, w, h, w * 0.06); ctx.clip(); ctx.fillStyle = C.red; ctx.fillRect(0, 0, w, head); ctx.restore();
  ctx.fillStyle = C.blue;
  for (const [hx, hy] of [[0.08, head + w * 0.09], [0.92, head + w * 0.09], [0.08, h - w * 0.08], [0.92, h - w * 0.08]]) {
    ctx.beginPath(); ctx.arc(w * hx, hy, w * 0.035, 0, Math.PI * 2); ctx.fill();
  }
  ctx.textAlign = "center";
  ctx.fillStyle = C.white; fit(ctx, "STARTPLATS", 900, F.display, head * 0.56, w * 0.8, 0.14); ctx.fillText("STARTPLATS", w / 2, head * 0.7);
  ctx.fillStyle = C.navy;
  const s = fit(ctx, g.longest.km, 900, F.display, h * 0.42, w * 0.78);
  ctx.fillText(g.longest.km, w / 2, head + h * 0.08 + s * 0.78);
  fit(ctx, "KM KLASSISKT", 600, F.mono, w * 0.075, w * 0.78, 0.1); ctx.fillText("KM KLASSISKT", w / 2, h * 0.76);
  ctx.strokeStyle = C.groove; ctx.lineWidth = Math.max(3, w * 0.01); ctx.setLineDash([w * 0.03, w * 0.025]);
  ctx.beginPath(); ctx.moveTo(w * 0.14, h * 0.82); ctx.lineTo(w * 0.86, h * 0.82); ctx.stroke(); ctx.setLineDash([]);
  const others = g.dists.filter((d) => d !== g.longest).map((d) => d.km);
  const foot = others.length ? `Eller ${others.join(" / ")} km` : "Klassisk stil";
  fit(ctx, foot, 500, F.body, w * 0.08, w * 0.8);
  ctx.fillText(foot, w / 2, h * 0.91);
  ctx.restore();
  ctx.textAlign = "left";
}

/** Rund stämpel: "24 dagar till jul". */
function stamp(ctx, cx, cy, r, big, small) {
  ctx.save(); ctx.translate(cx, cy); ctx.rotate(0.12);
  ctx.fillStyle = C.red; ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = C.white; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(0, 0, r - 12, 0, Math.PI * 2); ctx.stroke();
  ctx.textAlign = "center"; ctx.fillStyle = C.white;
  fit(ctx, big, 900, F.display, r * 0.8, r * 1.3);
  ctx.fillText(big, 0, r * 0.2);
  fit(ctx, U(small), 600, F.mono, r * 0.15, r * 1.25, 0.06);
  ctx.fillText(U(small), 0, r * 0.5);
  ctx.restore(); ctx.textAlign = "left";
}

/**
 * Reklamen för julklappen. p = plan() ur src/sociala.js, a = assets() (logga och renhuvud), [w, h] = storleken.
 * Storyn håller texten borta från Instagrams fält upptill och nedtill.
 */
export function giftAd(p, a, [w, h]) {
  const c = Object.assign(document.createElement("canvas"), { width: w, height: h }), ctx = c.getContext("2d");
  const g = p.gift, story = h > w * 1.5;
  const top = story ? 220 : 64, PAD = 72;
  const side = 300;                  // högra fältet, för nummerlappen
  const rib = 54;                    // snörets bredd
  const rx = w - side - rib;         // det lodräta snöret
  const ry = story ? 1340 : 960;     // det vågräta snöret

  // Paketet: Renenblått med ljusare hörn uppe till vänster
  const bg = ctx.createRadialGradient(w * 0.2, 0, 0, w * 0.2, 0, h * 1.1);
  bg.addColorStop(0, "#0B6BCB"); bg.addColorStop(0.55, C.blue); bg.addColorStop(1, "#00509F");
  ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h);
  // Renhuvudet och snöflingor i bakgrunden
  ctx.save(); ctx.globalAlpha = 0.16; ctx.drawImage(a.ren, -120, ry - (story ? 520 : 420), 560, 632); ctx.restore();
  ctx.save(); ctx.globalAlpha = 0.22;
  const flakes = story
    ? [[80, 150, 26], [420, 110, 18], [700, 170, 30], [990, 120, 20], [560, 980, 18], [980, 1180, 24], [640, 1560, 22], [980, 1760, 18], [120, 1820, 16]]
    : [[60, 40, 18], [470, 30, 14], [980, 46, 20], [990, 860, 16], [560, 880, 14], [700, 1250, 20], [990, 1300, 16]];
  flakes.forEach(([x, y, r]) => flake(ctx, x, y, r));
  ctx.restore();

  // Snörena och rosetten där de korsas
  shadow(ctx, 20, 6, 0.25);
  ribbon(ctx, rx, 0, rib, h);
  ribbon(ctx, 0, ry, w, rib);
  noShadow(ctx);
  ribbon(ctx, rx, ry - 2, rib, rib + 4); // lodräta snöret över det vågräta
  bow(ctx, rx + rib / 2, ry + rib / 2, story ? 330 : 300);

  // Övre vänstra fältet: logga, rubrik, loppet och upplagan
  const cw = rx - PAD - 40;
  ctx.drawImage(a.logo, PAD, top, 81, 120);
  font(ctx, 600, 26, F.mono, 3); ctx.fillStyle = C.white;
  ctx.fillText("OK RENEN · LULEÅ", PAD + 104, top + 34);
  chip(ctx, "ÅRETS JULKLAPP", PAD + 104, top + 58);
  // Rubriken på två rader, lika stor som den bredaste raden tillåter
  ctx.fillStyle = C.white;
  const lines = ["GE BORT EN", "STARTPLATS"];
  const ts = Math.min(...lines.map((t) => fit(ctx, t, 900, F.display, story ? 190 : 150, cw, 0.01)));
  font(ctx, 900, ts, F.display, ts * 0.01);
  let y = top + (story ? 200 : 170);
  lines.forEach((t) => { y += ts * 0.92; ctx.fillText(t, PAD - 4, y); });
  ctx.fillStyle = C.soft;
  y += story ? 90 : 72;
  fit(ctx, U(`på Renrajden ${p.year}`), 700, F.display, story ? 64 : 54, cw, 0.03);
  ctx.fillText(U(`på Renrajden ${p.year}`), PAD, y);
  font(ctx, 500, story ? 38 : 32, F.body); ctx.fillStyle = C.white;
  y = para(ctx, `${p.dateLines[0]}, Ormberget i Luleå. Den ${p.editionText}.`, PAD, y + (story ? 62 : 52), cw, story ? 50 : 42, 2);

  // Avgifterna, en rad per distans, med en tunn linje emellan
  const rowH = story ? 76 : 60;
  let fy = Math.max(y + (story ? 40 : 18), ry - 36 - g.dists.length * rowH);
  g.dists.forEach((d, i) => {
    const yy = fy + i * rowH + rowH * 0.72;
    ctx.fillStyle = "rgba(255,255,255,.25)"; ctx.fillRect(PAD, fy + i * rowH, cw, 2);
    font(ctx, 900, story ? 54 : 46, F.display, 1); ctx.fillStyle = C.white; ctx.fillText(`${d.km} KM`, PAD, yy);
    font(ctx, 700, story ? 44 : 38, F.body); ctx.fillStyle = C.white; ctx.textAlign = "right";
    ctx.fillText(d.fee, PAD + cw, yy); ctx.textAlign = "left";
    const kx = PAD + (story ? 220 : 190), kw = cw - (kx - PAD) - ctx.measureText(d.fee).width - 24;
    fit(ctx, U(`${d.laps} varv · ${d.classes}`), 600, F.mono, story ? 28 : 24, kw, 0.08, 14); ctx.fillStyle = C.soft;
    ctx.fillText(U(`${d.laps} varv · ${d.classes}`), kx, yy - 4);
  });

  // Övre högra fältet: nummerlappen och dagar till jul
  const bx = rx + rib + side / 2;
  giftBib(ctx, g, bx, top + (story ? 420 : 330), 236, -0.07);
  if (g.toXmas != null) {
    const [big, small] = g.toXmas === 0 ? ["IDAG", "är det julafton"] : [String(g.toXmas), g.toXmas === 1 ? "dag till jul" : "dagar till jul"];
    stamp(ctx, bx + 10, top + (story ? 820 : 680), 104, big, small);
  }

  // Nedre fältet: så går det till och adressen
  const ly = ry + rib + (story ? 90 : 64);
  const lw = rx - PAD - 40;
  font(ctx, 600, story ? 30 : 26, F.mono, 3); ctx.fillStyle = C.soft;
  ctx.fillText(U("Välj distans · Swisha · Mejla"), PAD, ly);
  ctx.fillStyle = C.white;
  fit(ctx, U(g.url), 900, F.display, story ? 92 : 80, lw, 0.02);
  ctx.fillText(U(g.url), PAD - 2, ly + (story ? 100 : 86));
  font(ctx, 600, 28, F.mono, 3);
  const t = "LÄNK I BION", tw = ctx.measureText(t).width + 40;
  ctx.fillStyle = C.red; ctx.fillRect(PAD, ly + (story ? 140 : 116), tw, 52);
  ctx.fillStyle = C.white; ctx.fillText(t, PAD + 20, ly + (story ? 176 : 152));
  // Nedre högra hörnet: priset
  ctx.textAlign = "center"; ctx.fillStyle = C.soft;
  font(ctx, 600, 26, F.mono, 3); ctx.fillText("FRÅN", bx, ly + 4);
  ctx.fillStyle = C.white; fit(ctx, U(g.from), 900, F.display, 84, side - 50, 0.01);
  ctx.fillText(U(g.from), bx, ly + 92);
  font(ctx, 600, 24, F.mono, 2); ctx.fillStyle = C.soft; ctx.fillText("SWISH", bx, ly + 140);
  ctx.textAlign = "left";
  return c;
}
