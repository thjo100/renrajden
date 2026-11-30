// Klipp till Instagram ur filmen överst i Bilder (Renrajden 2024): 5–10 sekunder med utvalda scener,
// text över filmen och till sist affischen (inbjudan till årets lopp) som flyger in och zoomar.
// Laddas från src/sociala-admin.js först när administratören väljer "Klipp ur filmen".
//
// Klippet ritas bild för bild på en canvas. Filmscenerna spelas upp i ett dolt videoelement och varje
// ny bild i filmen blir en bild i klippet (25 bilder/s, som filmen), så att klippen mellan scenerna
// blir rena även om sökningen tar tid. Affischdelen ritas utan att vänta på klockan.
//
// Kodningen görs med WebCodecs (H.264) och mp4-muxer, vilket ger en vanlig MP4 som Instagram tar emot.
// Saknar webbläsaren WebCodecs spelas klippet in med MediaRecorder i stället (realtid, MP4 eller WebM).
// Klippen har inget ljud: musik läggs enklast till i Instagram.
import { Muxer, ArrayBufferTarget } from "mp4-muxer";
import { C, F, font, fit, para, wrap, shadow, noShadow, U, assets, bib, svg } from "./sociala-rita.js";
import { clipTimeline, FILM } from "./sociala.js";

export const FPS = 25;
const clamp = (x) => Math.max(0, Math.min(1, x));
const lerp = (a, b, t) => a + (b - a) * t;
const easeOutCubic = (t) => 1 - (1 - t) ** 3;
const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
const easeOutBack = (t) => { const c1 = 1.5, c3 = c1 + 1; return 1 + c3 * (t - 1) ** 3 + c1 * (t - 1) ** 2; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const canvas = (w, h) => Object.assign(document.createElement("canvas"), { width: w, height: h });

/** Kan webbläsaren göra klipp alls? */
export const canMakeClips = () => typeof window.VideoEncoder === "function" || (typeof window.MediaRecorder === "function" && "captureStream" in HTMLCanvasElement.prototype);

/* ---------- Filmen ---------- */
// Hela filmen hämtas en gång (cirka 9 MB), så att uppspelningen inte väntar på nätet mitt i en scen.
let filmUrl = null;
async function getFilmUrl() {
  if (!filmUrl) {
    filmUrl = (async () => {
      const r = await fetch(FILM.src);
      if (!r.ok) throw new Error("Filmen kunde inte hämtas.");
      return URL.createObjectURL(await r.blob());
    })();
    filmUrl.catch(() => { filmUrl = null; });
  }
  return filmUrl;
}

function once(target, ok, ms, what) {
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => { clean(); reject(new Error(what)); }, ms);
    const yes = () => { clean(); resolve(); }, no = () => { clean(); reject(new Error(what)); };
    const clean = () => { clearTimeout(t); target.removeEventListener(ok, yes); target.removeEventListener("error", no); };
    target.addEventListener(ok, yes);
    target.addEventListener("error", no);
  });
}

/** Ett videoelement i sidan (en del webbläsare visar inga bilder ur en film som inte finns i sidan). */
async function filmVideo(host) {
  const v = document.createElement("video");
  v.muted = true; v.playsInline = true; v.preload = "auto";
  v.setAttribute("aria-hidden", "true");
  v.style.cssText = "position:fixed;left:0;bottom:0;width:4px;height:4px;opacity:.01;pointer-events:none";
  host.append(v);
  const loaded = once(v, "loadeddata", 30000, "Filmen kunde inte läsas.");
  v.src = await getFilmUrl();
  await loaded;
  return v;
}

async function seek(v, t) {
  if (Math.abs(v.currentTime - t) < 0.02) return;
  const done = once(v, "seeked", 10000, "Filmen kunde inte spolas.");
  v.currentTime = t;
  await done;
}

/** Spelar från from och anropar draw(i) för varje ny bild i filmen, n gånger. */
async function playFrames(v, from, n, draw, cancelled) {
  v.pause();
  await seek(v, from);
  await new Promise((resolve, reject) => {
    let i = 0, last = -1, finished = false;
    const rvfc = typeof v.requestVideoFrameCallback === "function";
    const finish = () => {
      if (finished) return;
      finished = true; clearTimeout(guard); v.pause();
      while (i < n) draw(i++); // filmen stannade: upprepa sista bilden
      resolve();
    };
    const step = () => {
      if (finished) return;
      if (cancelled()) { finished = true; clearTimeout(guard); v.pause(); reject(new Error("cancelled")); return; }
      if (v.currentTime !== last) { last = v.currentTime; draw(i++); if (i >= n) { finish(); return; } }
      if (rvfc) v.requestVideoFrameCallback(step); else requestAnimationFrame(step);
    };
    const guard = setTimeout(finish, (n / FPS) * 1000 + 6000);
    if (rvfc) v.requestVideoFrameCallback(step); else requestAnimationFrame(step);
    v.play().catch((e) => { finished = true; clearTimeout(guard); reject(e); });
  });
}

/* ---------- Kodning ---------- */
async function encoderConfig(w, h) {
  if (typeof window.VideoEncoder !== "function") return null;
  for (const codec of ["avc1.640028", "avc1.4d0028", "avc1.420028"]) {
    const cfg = { codec, width: w, height: h, bitrate: 8_000_000, framerate: FPS, avc: { format: "avc" } };
    try { if ((await VideoEncoder.isConfigSupported(cfg)).supported) return cfg; } catch { /* nästa */ }
  }
  return null;
}

/** Tar emot bilderna från canvasen och gör en film av dem. */
async function makeSink(c) {
  const cfg = await encoderConfig(c.width, c.height);
  if (cfg) {
    const muxer = new Muxer({ target: new ArrayBufferTarget(), video: { codec: "avc", width: c.width, height: c.height, frameRate: FPS }, fastStart: "in-memory" });
    let err = null;
    const enc = new VideoEncoder({ output: (chunk, meta) => muxer.addVideoChunk(chunk, meta), error: (e) => { err = e; } });
    enc.configure(cfg);
    return {
      ext: "mp4", type: "video/mp4",
      frame(k) {
        if (err) throw err;
        const f = new VideoFrame(c, { timestamp: Math.round((k * 1e6) / FPS), duration: Math.round(1e6 / FPS) });
        enc.encode(f, { keyFrame: k % (FPS * 2) === 0 });
        f.close();
      },
      async idle() { while (enc.encodeQueueSize > 6) await sleep(4); },
      async end() {
        await enc.flush();
        if (err) throw err;
        enc.close(); muxer.finalize();
        return new Blob([muxer.target.buffer], { type: "video/mp4" });
      },
      abort() { try { enc.close(); } catch { /* redan stängd */ } },
    };
  }
  // Reserv: spela in canvasen i realtid.
  const mime = ["video/mp4;codecs=avc1", "video/mp4", "video/webm;codecs=vp9", "video/webm"].find((t) => window.MediaRecorder?.isTypeSupported?.(t));
  if (!mime) throw new Error("Webbläsaren kan inte spara film. Använd Chrome, Edge eller Safari.");
  const stream = c.captureStream(0), track = stream.getVideoTracks()[0];
  const rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 8_000_000 });
  const parts = [];
  rec.ondataavailable = (e) => { if (e.data.size) parts.push(e.data); };
  rec.start(250);
  let last = performance.now();
  const type = mime.split(";")[0];
  return {
    ext: type === "video/mp4" ? "mp4" : "webm", type,
    frame() { track.requestFrame?.(); },
    async idle() { const w = last + 1000 / FPS - performance.now(); if (w > 0) await sleep(w); last = performance.now(); },
    async end() { await new Promise((r) => { rec.onstop = r; rec.stop(); }); return new Blob(parts, { type }); },
    abort() { try { rec.stop(); } catch { /* redan stoppad */ } },
  };
}

/* ---------- Affischen ---------- */
/** Text längs en båge, som rubriken på sajten och inbjudan. */
function arcText(ctx, text, cx, cy, r, spacing) {
  const chars = [...text], widths = chars.map((ch) => ctx.measureText(ch).width + spacing);
  const total = widths.reduce((a, b) => a + b, 0) - spacing;
  let a = -Math.PI / 2 - total / r / 2;
  chars.forEach((ch, i) => {
    const mid = a + widths[i] / 2 / r;
    ctx.save();
    ctx.translate(cx + r * Math.cos(mid), cy + r * Math.sin(mid));
    ctx.rotate(mid + Math.PI / 2);
    ctx.fillText(ch, -ctx.measureText(ch).width / 2, 0);
    ctx.restore();
    a += widths[i] / r;
  });
}

// Affischen är sajtens förstasida så som den ser ut i mobilen (renrajden.se): sidhuvudet med loggan,
// den blå heron med den röd-vita randen, bågen RENRAJDEN, året, datumet, ingressen och nummerlappen.
// Ingressen och raden ovanför läses från sidan, så att affischen följer sajten.
export const POSTER = { w: 900, h: 1640, bib: { x: 110, y: 1170, w: 380, h: 430 } };
const pageText = (sel, fallback) => (document.querySelector(sel)?.textContent || "").replace(/\s+/g, " ").trim() || fallback;

function drawPoster(p, a, logo) {
  const { w: W, h: H } = POSTER, c = canvas(W, H), ctx = c.getContext("2d");
  // Sidhuvudet
  ctx.fillStyle = C.white; ctx.fillRect(0, 0, W, 170);
  ctx.drawImage(logo, 30, 24, 82, 122);
  ctx.fillStyle = C.blue; font(ctx, 900, 84, F.display, 1); ctx.fillText("RENRAJDEN", 136, 98);
  ctx.fillStyle = "#46566E"; font(ctx, 600, 26, F.mono, 5); ctx.fillText("OK RENEN · LULEÅ", 138, 142);
  font(ctx, 700, 30, F.body);
  const url = "renrajden.se", uw = ctx.measureText(url).width + 56;
  ctx.strokeStyle = "#C3D2E4"; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.roundRect ? ctx.roundRect(W - 30 - uw, 52, uw, 72, 36) : ctx.rect(W - 30 - uw, 52, uw, 72); ctx.stroke();
  ctx.fillStyle = C.blue; ctx.fillText(url, W - 30 - uw + 28, 99);
  ctx.fillStyle = C.navy; ctx.fillRect(0, 170, W, 34);
  // Heron
  const top = 204;
  ctx.fillStyle = C.blue; ctx.fillRect(0, top, W, H - top);
  ctx.save(); ctx.globalAlpha = 0.13; ctx.drawImage(a.ren, 330, 760, 740, 835); ctx.restore();
  ctx.fillStyle = C.white; ctx.fillRect(0, top, 70, H - top);
  ctx.fillStyle = C.red; ctx.fillRect(14, top, 40, H - top);
  const x = 110, tw = W - x - 50;
  ctx.fillStyle = C.soft; font(ctx, 600, 28, F.mono, 4);
  // Punkten följer med ordet före vid radbrytningen, som på sajten
  wrap(ctx, U(pageText(".hero .eyebrow", `${p.editionText} · Ormberget · Luleå · Klassisk stil · Arrangör OK Renen`)).replace(/ ·/g, "\u0001·"), tw)
    .slice(0, 2).forEach((l, i) => ctx.fillText(l.replace(/\u0001/g, " "), x, top + 110 + i * 40));
  ctx.fillStyle = C.white; font(ctx, 900, 140, F.display, 0);
  arcText(ctx, "RENRAJDEN", x + tw / 2 - 10, top + 1085, 760, 8);
  ctx.textAlign = "center"; font(ctx, 900, 120, F.display, 6);
  ctx.fillText(String(p.year), x + tw / 2, top + 530);
  ctx.textAlign = "left";
  fit(ctx, U(p.dateLines[0]), 700, F.display, 74, tw, 0.01); ctx.fillText(U(p.dateLines[0]), x, top + 680);
  font(ctx, 400, 34, F.body);
  para(ctx, pageText(".hero-lede", "Seedningsgrundande långlopp inför Vasaloppet."), x, top + 770, tw, 52, 4);
  return c;
}

function bibCard(p) {
  const { w, h } = POSTER.bib, c = canvas(w + 120, h + 120), ctx = c.getContext("2d");
  bib(ctx, p, 60, 40, w, h, 0);
  return c;
}

/* ---------- Ritningen ---------- */
function drawShot(ctx, v, W, H, prog, idx) {
  const vw = v.videoWidth, vh = v.videoHeight;
  const z = 1.04 + 0.08 * prog; // långsam inzoomning
  let cw = Math.min(vw, ((vh / z) * W) / H), ch = (cw * H) / W;
  if (ch > vh) { ch = vh; cw = (ch * W) / H; }
  const range = vw - cw, dir = idx % 2 ? 1 : -1; // panorering åt varannat håll
  const sx = Math.max(0, Math.min(range, range / 2 + dir * range * 0.3 * (prog - 0.5)));
  ctx.drawImage(v, sx, (vh - ch) / 2, cw, ch, 0, 0, W, H);
}

function filmOverlay(ctx, p, a, clip, W, H, t, cutAge) {
  const s = W / 720;
  let g = ctx.createLinearGradient(0, 0, 0, H * 0.24);
  g.addColorStop(0, "rgba(4, 13, 26, .55)"); g.addColorStop(1, "rgba(4, 13, 26, 0)");
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H * 0.24);
  g = ctx.createLinearGradient(0, H * 0.45, 0, H);
  g.addColorStop(0, "rgba(4, 13, 26, 0)"); g.addColorStop(1, "rgba(4, 13, 26, .65)");
  ctx.fillStyle = g; ctx.fillRect(0, H * 0.45, W, H * 0.55);
  // Randen längs vänsterkanten och loggan
  ctx.fillStyle = C.white; ctx.fillRect(0, 0, 22 * s, H);
  ctx.fillStyle = C.red; ctx.fillRect(5 * s, 0, 12 * s, H);
  const ly = H * (W / H < 0.7 ? 0.075 : 0.05);
  ctx.drawImage(a.logo, 46 * s, ly, 54 * s, 80 * s);
  font(ctx, 600, 20 * s, F.mono, 2 * s); ctx.fillStyle = C.white;
  ctx.fillText(U(`Renrajden ${p.year}`), 116 * s, ly + 30 * s);
  ctx.fillStyle = C.soft; ctx.fillText(U(`${p.editionText} · OK Renen`), 116 * s, ly + 58 * s);

  const [l1, l2] = clip.text(p).map(U);
  if (clip.id === "snabb") {
    // Stor nedräkning mitt i bild som studsar vid varje klipp, och en blixt
    const punch = 1 + 0.18 * (1 - easeOutCubic(clamp(cutAge / 0.22)));
    ctx.save(); ctx.translate(W / 2, H * 0.5); ctx.scale(punch, punch);
    ctx.textAlign = "center"; shadow(ctx, 30 * s, 6 * s, 0.6);
    ctx.fillStyle = C.white; const big = fit(ctx, l1, 900, F.display, 340 * s, W - 120 * s);
    ctx.fillText(l1, 0, big * 0.32);
    fit(ctx, l2, 700, F.display, 64 * s, W - 140 * s, 0.06); ctx.fillText(l2, 0, big * 0.32 + 80 * s);
    noShadow(ctx); ctx.restore(); ctx.textAlign = "left";
    const flash = 0.45 * (1 - clamp(cutAge / 0.12));
    if (flash > 0) { ctx.fillStyle = `rgba(255,255,255,${flash})`; ctx.fillRect(0, 0, W, H); }
    return;
  }
  // Nedre tredjedel: etikett, rubrik och underrubrik glider in
  const y0 = H * (W / H < 0.7 ? 0.62 : 0.6), x0 = 46 * s;
  const k = easeOutCubic(clamp((t - 0.15) / 0.35));
  font(ctx, 600, 22 * s, F.mono, 3 * s);
  const kick = U(p.kicker), kw = ctx.measureText(kick).width + 32 * s;
  ctx.fillStyle = C.red; ctx.fillRect(lerp(-kw, x0, k), y0, kw, 42 * s);
  ctx.fillStyle = C.white; ctx.fillText(kick, lerp(-kw, x0, k) + 16 * s, y0 + 29 * s);
  shadow(ctx, 24 * s, 4 * s, 0.55);
  const k1 = easeOutCubic(clamp((t - 0.35) / 0.4));
  ctx.globalAlpha = k1; ctx.fillStyle = C.white;
  const size = fit(ctx, l1, 900, F.display, 120 * s, W - x0 - 40 * s, 0.01);
  ctx.fillText(l1, x0, y0 + 42 * s + size * 0.92 + (1 - k1) * 40 * s);
  const k2 = easeOutCubic(clamp((t - 0.6) / 0.4));
  ctx.globalAlpha = k2; ctx.fillStyle = C.soft;
  fit(ctx, l2, 700, F.display, 56 * s, W - x0 - 40 * s, 0.04);
  ctx.fillText(l2, x0, y0 + 42 * s + size * 0.92 + 66 * s + (1 - k2) * 40 * s);
  ctx.globalAlpha = 1; noShadow(ctx);
}

const ENTRIES = {
  bottom: { x: 0.5, y: 1.7, r: 0.55, s: 1 },
  top: { x: 0.5, y: -0.8, r: -0.5, s: 1 },
  right: { x: 1.8, y: 0.35, r: 0.9, s: 1 },
  left: { x: -0.8, y: 0.6, r: -0.9, s: 1 },
  slam: { x: 0.5, y: 0.48, r: 0.12, s: 3.2 },
};

function posterScene(ctx, still, poster, bibC, entry, W, H, u, P) {
  const s = W / 720, canFilter = "filter" in ctx;
  // Bakgrunden: sista bilden ur filmen, suddas, mörknar och zoomar sakta
  const fade = clamp(u / 0.5), zb = 1 + 0.1 * easeInOut(clamp(u / P));
  ctx.save();
  ctx.translate(W / 2, H / 2); ctx.scale(zb, zb); ctx.translate(-W / 2, -H / 2);
  if (canFilter) ctx.filter = `blur(${(10 * fade * s).toFixed(1)}px)`;
  ctx.drawImage(still, 0, 0);
  if (canFilter) ctx.filter = "none";
  ctx.restore();
  ctx.fillStyle = `rgba(4, 13, 26, ${0.5 * fade})`; ctx.fillRect(0, 0, W, H);

  // Affischen flyger in (studsar till lite) och zoomar sedan in mot rubriken
  const fly = 0.85, e = ENTRIES[entry] || ENTRIES.bottom;
  const a = clamp(u / fly), k = entry === "slam" ? easeOutCubic(a) : easeOutBack(a);
  const zoomT = easeInOut(clamp((u - fly - 0.2) / Math.max(0.5, P - fly - 0.55)));
  const ratio = POSTER.h / POSTER.w, pw = Math.min(W * 0.8, (H * 0.84) / ratio), ph = pw * ratio, ps = pw / POSTER.w;
  const tx = W / 2, ty = H * 0.48;
  const x = lerp(W * e.x, tx, k), y = lerp(H * e.y, ty, k);
  const rot = lerp(e.r, -0.03, k) * (1 - zoomT);
  const sc = lerp(e.s, 1, k);
  const z = 1 + 0.34 * zoomT, fx = W / 2, fy = ty - ph * 0.1; // zooma mot bågen och året
  ctx.save();
  ctx.translate(fx, fy); ctx.scale(z, z); ctx.translate(-fx, -fy);
  ctx.translate(x, y); ctx.rotate(rot); ctx.scale(sc, sc);
  if (entry === "slam") ctx.globalAlpha = clamp(a * 2.5);
  shadow(ctx, 50 * s, 24 * s, 0.55);
  ctx.fillStyle = C.white; ctx.fillRect(-pw / 2, -ph / 2, pw, ph);
  noShadow(ctx);
  ctx.drawImage(poster, -pw / 2, -ph / 2, pw, ph);
  // Nummerlappen med nedräkningen poppar upp på sin plats, som på sajten
  const b = easeOutBack(clamp((u - fly - 0.05) / 0.4));
  if (b > 0) {
    const B = POSTER.bib, bw = bibC.width * ps, bh = bibC.height * ps;
    ctx.save();
    ctx.translate(-pw / 2 + (B.x + B.w / 2) * ps, -ph / 2 + (B.y + B.h / 2) * ps);
    ctx.rotate(-0.045); ctx.scale(b, b);
    ctx.drawImage(bibC, -bw / 2, -(40 + B.h / 2) * ps, bw, bh);
    ctx.restore();
  }
  ctx.restore();
}

/**
 * Gör ett klipp. format = [id, namn, bredd, höjd] (CLIP_FORMATS). host = elementet där det dolda
 * videoelementet läggs. onProgress(0–1). cancelled() = true avbryter. Svarar { blob, ext, type }.
 */
export async function renderClip({ p, clip, seconds, format, host, onProgress = () => {}, cancelled = () => false }) {
  const [, , W, H] = format;
  const a = await assets();
  const tl = clipTimeline(clip, seconds);
  const total = Math.round(seconds * FPS);
  const c = canvas(W, H), ctx = c.getContext("2d", { alpha: false });
  const v = await filmVideo(host);
  const sink = await makeSink(c);
  const poster = drawPoster(p, a, await svg("/grafik/okrenen-logo.svg", 203, 301)), bibC = bibCard(p);
  let k = 0;
  const emit = () => { sink.frame(k++); onProgress(Math.min(1, k / total)); };
  try {
    let t0 = 0;
    for (const [si, seg] of tl.segs.entries()) {
      const n = Math.round(seg.dur * FPS);
      await playFrames(v, seg.from, n, (i) => {
        const t = t0 + i / FPS;
        drawShot(ctx, v, W, H, i / Math.max(1, n - 1), si);
        filmOverlay(ctx, p, a, clip, W, H, t, i / FPS + (si === 0 ? 1 : 0));
        emit();
      }, cancelled);
      t0 += n / FPS;
      await sink.idle();
    }
    const still = canvas(W, H);
    still.getContext("2d").drawImage(c, 0, 0);
    const rest = total - k, P = rest / FPS;
    for (let i = 0; i < rest; i++) {
      if (cancelled()) throw new Error("cancelled");
      posterScene(ctx, still, poster, bibC, clip.entry, W, H, i / FPS, P);
      emit();
      await sink.idle();
    }
    const blob = await sink.end();
    return { blob, ext: sink.ext, type: sink.type };
  } catch (e) {
    sink.abort();
    throw e;
  } finally {
    v.pause(); v.removeAttribute("src"); v.load(); v.remove();
  }
}

/** Affischen ensam (för förhandsvisning och tester). */
export async function posterImage(p) {
  const c = drawPoster(p, await assets(), await svg("/grafik/okrenen-logo.svg", 203, 301)), ctx = c.getContext("2d");
  const B = POSTER.bib, bc = bibCard(p);
  ctx.save(); ctx.translate(B.x + B.w / 2, B.y + B.h / 2); ctx.rotate(-0.045); ctx.drawImage(bc, -bc.width / 2, -(40 + B.h / 2)); ctx.restore();
  return c;
}
