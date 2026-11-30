// Bilder till Instagram: vad bilderna och texten ska innehålla en viss dag. Bara data, ingen ritning,
// så att det går att testa i Node (tests/sociala.test.mjs). Ritningen görs i src/sociala-admin.js.
//
// "Dagens" = ett inlägg (4:5) och en story (9:16). "Veckans" = en karusell på 3 eller 4 bilder som
// ritas som en enda bred bild (panorama) och delas i rutor, så att spåret och fotona fortsätter
// från en ruta till nästa när man sveper.
import { fmtDate, fmtNum, fmtKr, cap, joinList, yearOf, edition, ordinal } from "./cms/model.js";
import { winDist, winSex } from "./cms/render.js";

export const SIZES = { post: [1080, 1350], story: [1080, 1920] };
export const SLIDE_COUNTS = [3, 4];
export const HASHTAGS = "#renrajden #okrenen #vasaloppet #seedning #längdskidor #klassiskt #långlopp #luleå #ormberget";
export const GIFT_HASHTAGS = "#julklapp #julklappstips #renrajden #okrenen #längdskidor #långlopp #luleå #ormberget";
export const GIFT_URL = "renrajden.se/julklapp";

/* ---------- Datum ---------- */
const dayNum = (iso) => { const [y, m, d] = iso.split("-").map(Number); return Date.UTC(y, m - 1, d) / 86400000; };
const isoOf = (n) => new Date(n * 86400000).toISOString().slice(0, 10);
export const addDays = (iso, n) => isoOf(dayNum(iso) + n);
export const daysBetween = (from, to) => dayNum(to) - dayNum(from);
/** Samma lägen som på sidan (src/site.js). */
export const phaseFor = (d) => (d > 7 ? "before" : d > 0 ? "raceweek" : d === 0 ? "raceday" : "after");

/** Måndag och söndag i veckan som iso ligger i. */
export function weekRange(iso) {
  const n = dayNum(iso), wd = (new Date(n * 86400000).getUTCDay() + 6) % 7;
  return { from: isoOf(n - wd), to: isoOf(n - wd + 6) };
}

/** Veckonummer enligt ISO 8601, som i svenska kalendrar. */
export function isoWeek(iso) {
  const n = dayNum(iso), wd = (new Date(n * 86400000).getUTCDay() + 6) % 7;
  const thursday = n - wd + 3, y = new Date(thursday * 86400000).getUTCFullYear();
  return 1 + Math.floor((thursday - dayNum(`${y}-01-01`)) / 7);
}

/* ---------- Slump som går att upprepa ---------- */
// Samma dag och samma "omgång" ger samma bilder. "Andra bilder" ökar omgången.
function hash(s) { let h = 2166136261; for (const c of String(s)) { h ^= c.codePointAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }
export function rng(seed) {
  let a = hash(seed);
  return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
export function shuffle(list, seed) {
  const r = rng(seed), a = [...list];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

/**
 * n foton ur galleriet. Foton i första hand, sedan affischer. Sponsorer, banor och seedningslistor
 * passar inte som stämningsbild. Bilder som är för små eller extremt avlånga hoppas över.
 */
export function pickPhotos(items, n, seed) {
  const notPhoto = /tidningsklipp|skärmbild|skarmbild/i; // urklipp och skärmbilder ligger också bland fotona
  const ok = (m) => m.type === "image" && !notPhoto.test(`${m.text} ${m.file}`) && m.width >= 600 && m.height >= 400 && m.width / m.height < 2.6 && m.height / m.width < 2.2;
  const pool = [...shuffle(items.filter((m) => ok(m) && m.category === "foton"), seed + "/f"), ...shuffle(items.filter((m) => ok(m) && m.category === "affischer"), seed + "/a")];
  if (!pool.length) return [];
  return Array.from({ length: n }, (_, i) => pool[i % pool.length]);
}

/**
 * Filmen överst i Bilder. Stillbilderna tas på de här sekunderna, som är utvalda för hand:
 * starten, drönarbilder över startfältet och spåret, åkare i skogen och vid vätskekontrollen.
 * Efter cirka 24 s kommer slutskylten med text, den används inte.
 */
export const FILM = { src: "/video/renrajden-2024.mp4", year: 2024, frames: [2.5, 4.5, 8.2, 10.5, 12, 16.5, 18, 19.5, 22] };
/**
 * Scenerna i filmen (sekunder, mellan klippen i filmen). Efter 24,1 s kommer slutskylten med text.
 * Uppmätt med ffmpeg (scendetektering) och kontrollerat för hand.
 */
export const SHOTS = {
  stadion: [0.1, 2.0],   // drönare: startfältet uppställt på stadion
  startled: [2.1, 4.9],  // starten från marken
  dronstart: [5.0, 7.1], // drönare: startfältet sätter av
  startled2: [7.2, 9.8], // starten från marken, åkarna i rörelse
  skogen: [9.9, 11.85],  // drönare: spåret genom snöig skog
  spar: [11.9, 13.85],   // åkare i skogen
  vatska: [15.8, 17.7],  // åkare 176 dricker
  akare: [17.8, 19.0],   // åkare 127
  rosa: [19.1, 20.4],    // åkare i rosa i skogen
  depa: [20.5, 24.0],    // depån, åkare 178
};

/**
 * Klippen till Reels och inlägg. Alla slutar med affischen (inbjudan) som flyger in och zoomar.
 * shots = scenerna i ordning (de används så långt tiden räcker), cut = ungefärlig längd per scen,
 * text = två rader som läggs in över filmen, entry = varifrån affischen kommer.
 */
export const CLIPS = [
  { id: "starten", name: "Starten", about: "Startfältet från marken och drönaren.", shots: ["startled", "dronstart", "startled2", "stadion"], cut: 1.8, entry: "bottom",
    text: (p) => [p.phase === "before" || p.phase === "raceweek" ? `${p.big} ${p.label}` : p.big, p.dateLines[0]] },
  { id: "dronaren", name: "Drönaren", about: "Ormberget uppifrån: stadion, startfältet och spåret.", shots: ["dronstart", "skogen", "stadion", "dronstart"], cut: 2, entry: "top",
    text: (p) => [`${Math.max(...p.distances.map((d) => d.laps))} varv runt Ormberget`, `${p.lapKm} km per varv`] },
  { id: "sparet", name: "I spåret", about: "Åkare i dubbelspåret genom skogen.", shots: ["spar", "rosa", "skogen", "akare"], cut: 1.8, entry: "right",
    text: (p) => ["Klassiskt i dubbelspår", p.distances.map((d) => d.km).join(" · ") + " km"] },
  { id: "kampen", name: "Kämpaglöd", about: "Vätskekontrollen och depån.", shots: ["vatska", "akare", "depa", "spar"], cut: 1.8, entry: "left",
    text: () => ["Seedningsgrundande", "inför Vasaloppet"] },
  { id: "snabb", name: "Snabbklipp", about: "Korta klipp i takt med nedräkningen.", shots: ["startled2", "skogen", "vatska", "rosa", "dronstart", "akare", "depa", "spar", "stadion", "startled"], cut: 0.6, entry: "slam",
    text: (p) => [p.big, p.label] },
];
export const CLIP_LENGTHS = [5, 8, 10];
export const CLIP_FORMATS = [["reel", "Reels 9:16", 720, 1280], ["post", "Inlägg 4:5", 864, 1080]];

/**
 * Tidslinjen för ett klipp på T sekunder: filmscenerna först, sedan affischen (poster sekunder).
 * Varje scen tas från mitten av scenen och blir högst cut sekunder och aldrig längre än scenen.
 */
export function clipTimeline(clip, T) {
  const film = T - Math.min(3.2, Math.max(2.2, T * 0.38));
  const segs = [];
  let left = film;
  for (let i = 0; left >= 0.3 && i < 40; i++) {
    const shot = clip.shots[i % clip.shots.length], [a, b] = SHOTS[shot];
    const dur = Math.round(Math.min(clip.cut, b - a, left) * 100) / 100;
    segs.push({ shot, from: Math.round(Math.max(a, (a + b) / 2 - dur / 2) * 100) / 100, dur });
    left -= dur;
  }
  const used = segs.reduce((t, x) => t + x.dur, 0);
  return { segs, film: used, poster: T - used, total: T };
}

export const PHOTO_SOURCES = [["mix", "Blandat"], ["bilder", "Bilder"], ["film", "Filmen 2024"]];

/**
 * Vilka foton som ska användas, i ordning: { frame: sekund } ur filmen eller { media: bild } ur Bilder.
 * "mix" varvar filmen och Bilder, med filmen först. Listan är längre än n så att ett foto som inte
 * går att hämta kan bytas mot nästa.
 */
export function photoPlan(items, n, seed, source = "mix") {
  const frames = shuffle(FILM.frames, seed + "/film").map((t) => ({ frame: t }));
  const media = [...new Set(pickPhotos(items, Math.min(items.length, n + 12), seed))].map((m) => ({ media: m }));
  if (source === "film") return frames;
  if (source === "bilder") return media.length ? media : frames;
  const out = [];
  for (let i = 0; i < Math.max(frames.length, media.length); i++) { if (frames[i]) out.push(frames[i]); if (media[i]) out.push(media[i]); }
  return out;
}

/* ---------- Innehållet ---------- */
const kms = (e) => e.distances.map((d) => fmtNum(d.km));

/** Fakta som roterar dag för dag i dagens bild ("Visste du?"). */
export function facts(e, years) {
  const list = [
    `Banan är en slinga på ${fmtNum(e.lapKm)} km som åks ${joinList([...new Set(e.distances.map((d) => d.laps))].sort((a, b) => a - b).map(String), "eller")} varv.`,
    `Varje varv har cirka ${e.climbPerLap} höjdmeter.`,
    "Renrajden är seedningsgrundande för Vasaloppet.",
    "Klassisk stil i dubbelspår, med stilkontroll längs banan.",
    `Alla distanser startar samtidigt, kl ${e.startTime}.`,
    `Start och mål på ${e.venue}.`,
  ];
  if (e.waterPerLap) list.push(`Det finns ${e.waterPerLap} vätskekontroller på varje varv.`);
  const held = years.filter((y) => y.status === "held" && y.year < yearOf(e.date));
  if (held.length) list.push(`Renrajden ${yearOf(e.date)} är den ${ordinal(held.length + 1)} upplagan. Första loppet gick ${Math.min(...held.map((y) => y.year))}.`);
  const last = years.find((y) => y.status === "held" && y.winners.length && y.year < yearOf(e.date));
  if (last) {
    const h = last.winners.find((w) => /^H\s*42/i.test(w.class)), d = last.winners.find((w) => /^D\s*42/i.test(w.class));
    if (h && d) list.push(`${last.year} vann ${h.names} och ${d.names} 42 km.`);
  }
  return list;
}

/**
 * Allt som ska stå på bilderna och i texten. Indata: årets lopp och arkivet (getContent()), nyheterna,
 * dagens datum (YYYY-MM-DD) och omgången (0, 1, 2 … för "Andra bilder").
 */
export function plan({ event: e, years = [], news = [], today, round = 0 }) {
  const days = daysBetween(today, e.date);
  const cancelled = e.status === "cancelled";
  const phase = cancelled ? "cancelled" : phaseFor(days);
  const year = yearOf(e.date);
  const week = weekRange(today);
  const weekNo = isoWeek(today);
  const raceDay = cap(fmtDate(e.date, { weekday: true, year: false }));

  let big, label, kicker;
  if (phase === "cancelled") { big = "Inställt"; label = `Renrajden ${year}`; kicker = "Viktigt"; }
  else if (phase === "raceday") { big = "Idag"; label = `Start kl ${e.startTime}`; kicker = "Tävlingsdag"; }
  else if (phase === "after") { big = "Tack"; label = "för i år!"; kicker = "Efter loppet"; }
  else { big = String(days); label = days === 1 ? "dag kvar" : "dagar kvar"; kicker = phase === "raceweek" ? "Tävlingsvecka" : "Nedräkning"; }

  const deadlineOpen = !!e.deadline && daysBetween(today, e.deadline) >= 0;
  const signup = phase === "before" || phase === "raceweek"
    ? deadlineOpen
      ? { head: "Anmäl dig", text: `Sista anmälningsdag är ${fmtDate(e.deadline, { weekday: true, year: false })}.`, small: `Från ${fmtKr(Math.min(...e.distances.map((d) => d.fee)))}` }
      : e.deadline
        ? { head: "Efteranmälan", text: "Sista anmälningsdagen har passerat, men efteranmälan gäller.", small: "" }
        : { head: "Anmälan", text: "Anmälan öppnar snart. Håll utkik!", small: "" }
    : phase === "raceday"
      ? { head: "Lycka till!", text: `Start kl ${e.startTime} på ${e.venue}. Heja på åkarna längs spåret!`, small: "" }
      : phase === "after"
        ? { head: "Resultat", text: "Resultat och bilder finns på renrajden.se.", small: "" }
        : { head: "Läs mer", text: "Allt om beskedet finns på renrajden.se.", small: "" };

  const inWeek = news.filter((n) => n.date >= week.from && n.date <= week.to).sort((a, b) => b.date.localeCompare(a.date));
  const latest = inWeek[0] ? { title: inWeek[0].title, date: fmtDate(inWeek[0].date, { year: false }), tag: inWeek[0].tag } : null;

  const thisYear = years.find((y) => y.year === year);
  const winners = phase === "after" && thisYear ? thisYear.winners.slice(0, 4) : [];

  const factList = facts(e, years);
  const fact = factList[(dayNum(today) + round) % factList.length];

  const ed = edition(e, years);
  const p = {
    phase, days, year, big, label, kicker, fact, signup, latest, winners,
    edition: ed, editionText: `${ordinal(ed)} upplagan`,
    week: { ...week, no: weekNo },
    dateLine: `${raceDay} ${year} · Start kl ${e.startTime}`,
    dateLines: [`${raceDay} ${year}`, `Start kl ${e.startTime}`],
    place: `${e.venue}, ${e.venueArea.replace(/^Ormberget,\s*/, "")}`,
    distances: e.distances.map((d) => ({ km: fmtNum(d.km), laps: d.laps, classes: d.classes })),
    lapKm: fmtNum(e.lapKm),
    bibFoot: `${fmtDate(e.date, { year: false })} · ${e.venue}`,
    today, round,
    seed: `${today}/${round}`,
  };
  p.gift = giftPlan(e, today);
  p.history = winnerHistory(e, years);
  p.caption = { day: dayCaption(p, e), week: weekCaption(p, e), clip: clipCaption(p), gift: giftCaption(p), history: historyCaption(p) };
  return p;
}

const tail = `Allt om loppet: renrajden.se (länk i bion)\n\n${HASHTAGS}`;

function dayCaption(p, e) {
  const dist = joinList(kms(e), "eller") + " km";
  if (p.phase === "cancelled") return `Renrajden ${p.year} är inställt. Läs mer på renrajden.se.\n\n${HASHTAGS}`;
  if (p.phase === "raceday") return `Idag är det Renrajden! ⛷️ Start kl ${e.startTime} på ${e.venue}. Kom och heja längs spåret på Ormberget!\n\n${tail}`;
  if (p.phase === "after") return `Tack alla åkare, funktionärer och publik för Renrajden ${p.year}! 💙❤️\n\nResultaten finns på renrajden.se.\n\n${HASHTAGS}`;
  const intro = p.days === 1 ? "I morgon är det Renrajden! ⛷️" : `${p.days} dagar kvar till Renrajden ${p.year}! ⛷️`;
  return `${intro}\n\n${p.dateLine.replace(` ${p.year}`, "")}. Klassiskt långlopp på Ormberget i Luleå: ${dist}. Seedningsgrundande för Vasaloppet. Den ${p.editionText}!\n\nVisste du? ${p.fact}${p.signup.head === "Anmäl dig" ? `\n\n${p.signup.text}` : ""}\n\n${tail}`;
}

function clipCaption(p) {
  const head = p.phase === "before" ? `${p.days} dagar kvar till Renrajden ${p.year}! ⛷️`
    : p.phase === "raceweek" ? `Tävlingsvecka! Renrajden ${p.year} går ${p.dateLines[0].toLowerCase()}. ⛷️`
      : p.phase === "raceday" ? `Idag är det Renrajden ${p.year}! ⛷️`
        : p.phase === "after" ? `Tack för Renrajden ${p.year}! 💙❤️` : `Renrajden ${p.year} är inställt.`;
  return `${head}\n\n${p.dateLine}, ${p.place}. Den ${p.editionText} av det klassiska långloppet på Ormberget, seedningsgrundande för Vasaloppet.\n\n🎬 Bilder från Renrajden ${FILM.year}.\n\n${tail}`;
}

function weekCaption(p, e) {
  const head = p.phase === "before" ? `Vecka ${p.week.no}: ${p.days} dagar kvar till Renrajden ${p.year}! 👉 Svep för hela spåret.`
    : p.phase === "raceweek" ? `Det är tävlingsvecka! ${p.days === 1 ? "I morgon" : `Om ${p.days} dagar`} går Renrajden ${p.year}. 👉 Svep!`
      : p.phase === "raceday" ? `Idag är det Renrajden ${p.year}! 👉 Svep för allt du behöver veta.`
        : p.phase === "after" ? `Renrajden ${p.year} är avgjort. Tack alla som var med! 👉 Svep.`
          : `Renrajden ${p.year} är inställt.`;
  const news = p.latest ? `\n\nVeckans nyhet: ${p.latest.title}` : "";
  return `${head}\n\n${p.dateLine}, ${p.place}. Den ${p.editionText}: ${joinList(kms(e), "eller")} km i klassisk stil.${news}\n\n${p.signup.text}\n\n${tail}`;
}

/** Rutorna i veckans karusell, i ordning. */
export function slidesFor(p, n) {
  const middle = p.phase === "after" && p.winners.length ? ["winners"] : p.latest ? ["news"] : [];
  const four = ["cover", "distances", ...(middle.length ? middle : ["seedning"]), "signup"];
  if (n >= 4) return four;
  return ["cover", middle[0] || "distances", "signup"];
}

/** Filnamn för ett klipp, till exempel renrajden-2026-11-29-starten-reels.mp4 */
export const clipName = (p, clip, format, ext = "mp4") => `renrajden-${p.today}-${clip.id}-${format === "reel" ? "reels" : "inlagg"}.${ext}`;

/** Filnamn, till exempel renrajden-2026-11-29-inlagg.jpg eller renrajden-vecka-48-2av4.jpg */
export const fileName = (p, kind, i = 0, n = 1) =>
  kind === "slide" ? `renrajden-vecka-${p.week.no}-${i + 1}av${n}.jpg` : `renrajden-${p.today}-${kind === "post" ? "inlagg" : "story"}.jpg`;

/* ---------- Årets julklapp: reklam för presentkortet (/julklapp) ---------- */
/** Dagar kvar till julafton, eller null efter julafton (och före november, då julklappen inte gäller än). */
export function daysToChristmas(today) {
  const y = Number(today.slice(0, 4)), d = daysBetween(today, `${y}-12-24`);
  return d >= 0 && d <= 60 ? d : null;
}

/** Vad som står på reklamen för julklappen: distanserna med avgift, billigaste priset och dagar till jul. */
export function giftPlan(e, today) {
  const dists = e.distances.map((d) => ({ km: fmtNum(d.km), laps: d.laps, classes: d.classes, fee: fmtKr(d.fee) }));
  const toXmas = daysToChristmas(today);
  return {
    dists,
    from: fmtKr(Math.min(...e.distances.map((d) => d.fee))),
    longest: dists[e.distances.reduce((best, d, i) => (d.km > e.distances[best].km ? i : best), 0)],
    toXmas,
    xmas: toXmas == null ? "" : toXmas === 0 ? "Idag är det julafton" : toXmas === 1 ? "1 dag till jul" : `${toXmas} dagar till jul`,
    url: GIFT_URL,
  };
}

function giftCaption(p) {
  const g = p.gift;
  if (p.phase === "cancelled") return `Renrajden ${p.year} är inställt, så i år blir det ingen startplats i julklapp. Läs mer på renrajden.se.\n\n${HASHTAGS}`;
  const xmas = g.toXmas == null ? "" : g.toXmas === 0 ? " Det hinns fortfarande i dag!" : ` ${cap(g.xmas)}, och presentkortet är klart på en minut.`;
  return `🎁 Årets julklapp: en startplats på Renrajden ${p.year}!\n\n`
    + `Ge bort ${joinList(g.dists.map((d) => d.km), "eller")} km klassiskt på Ormberget, ${p.dateLines[0].toLowerCase()}. `
    + `Välj distans, skriv kortet, betala med Swish och lägg presentkortet under granen. Från ${g.from}.${xmas}\n\n`
    + `Gör presentkortet på ${g.url} (länk i bion) ⛷️🎄\n\n${GIFT_HASHTAGS}`;
}

/* ---------- Segrarna genom åren (resultatarkivet), 42 km och 21 km ---------- */
export const HISTORY_DISTS = [["42", "42 km"], ["21", "21 km"]];
export const HISTORY_VIEWS = [["list", "Lista"], ["matrix", "Matris"]];

/** Kort text för ett år utan tävling: "Inställt på grund av kyla." → "Inställt på grund av kyla", "Paus. Klubben …" → "Paus". */
const shortNote = (t) => (String(t).split(".")[0].trim() || "Ingen tävling");

/**
 * Segrarna år för år, per distans. rows har alla år från första till senaste i arkivet, äldst först:
 * { year, kind: "held" | "cancelled" | "next", h, d, other, km, note }. Årets lopp kommer sist som "next"
 * tills resultatet lagts in. champs = de som vunnit distansen mer än en gång, flest först.
 */
export function winnerHistory(e, years) {
  const y0 = yearOf(e.date);
  const sorted = [...years].sort((a, b) => a.year - b.year);
  const held = sorted.filter((y) => y.status === "held");
  const per = (dist) => {
    const rows = sorted.map((y) => {
      if (y.status === "cancelled") return { year: y.year, kind: "cancelled", h: "", d: "", other: "", km: 0, note: shortNote(y.text) };
      const ws = y.winners.filter((w) => winDist(w.class) === dist);
      const names = (sex) => ws.filter((w) => winSex(w.class) === sex).map((w) => w.names).join(", ");
      const kms = [...new Set(ws.map((w) => Math.max(0, ...(w.class.match(/\d+/g) || []).map(Number))).filter(Boolean))];
      return { year: y.year, kind: "held", h: names("H"), d: names("D"), other: ws.filter((w) => !winSex(w.class)).map((w) => w.names).join(", "), km: kms.length === 1 ? kms[0] : 0, note: "" };
    });
    if (!sorted.some((y) => y.year === y0) && e.status !== "cancelled") rows.push({ year: y0, kind: "next", h: "", d: "", other: "", km: 0, note: cap(fmtDate(e.date, { weekday: true, year: false })) });
    const count = new Map();
    rows.filter((r) => r.kind === "held").forEach((r) => [r.h, r.d, r.other].flatMap((n) => n.split(/,\s*/)).filter(Boolean)
      .forEach((n) => count.set(n, [...(count.get(n) || []), r.year])));
    const champs = [...count].filter(([, ys]) => ys.length > 1).map(([name, ys]) => ({ name, years: ys, wins: ys.length }))
      .sort((a, b) => b.wins - a.wins || a.years[0] - b.years[0]);
    return { rows, champs };
  };
  return {
    first: held.length ? held[0].year : null,
    last: held.length ? held[held.length - 1].year : null,
    held: held.length,
    edition: edition(e, years),
    next: y0,
    42: per("42"),
    21: per("21"),
  };
}

function historyCaption(p) {
  const h = p.history;
  if (!h.held) return `Segrarna i Renrajden publiceras på renrajden.se.\n\n${HASHTAGS}`;
  const champ = (dist, label) => {
    const c = h[dist].champs[0];
    return c ? `${c.name} har vunnit ${label} flest gånger: ${c.wins} segrar (${joinList(c.years.map(String))}).` : "";
  };
  const champs = [champ("42", "42 km"), champ("21", "21 km")].filter(Boolean).join(" ");
  const next = p.phase === "before" || p.phase === "raceweek"
    ? `\n\nVem vinner den ${p.editionText}, ${p.dateLines[0].toLowerCase()}? ⛷️`
    : "";
  return `🏆 Segrarna i Renrajden, ${h.first}–${h.last}. ${h.held} lopp på Ormberget, 42 och 21 km klassiskt. 👉 Svep!`
    + (champs ? `\n\n${champs}` : "") + next + `\n\nAlla resultat finns på renrajden.se (länk i bion)\n\n${HASHTAGS}`;
}

/** Filnamn för julklappen och segrarna: renrajden-julklapp-inlagg.jpg, renrajden-segrare-42-lista-story.jpg */
export const extraName = (kind, format, dist = "", view = "") =>
  `renrajden-${kind}${dist ? "-" + dist : ""}${view ? "-" + (view === "list" ? "lista" : "matris") : ""}-${format === "story" ? "story" : "inlagg"}.jpg`;
