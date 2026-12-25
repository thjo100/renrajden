// Rendering av årets lopp, resultatarkivet och partnerna till HTML-text.
//
// Sidorna har tomma platser: <dl data-cms="facts"></dl> och, i <head>, {{cms:title}}.
// Vid bygget fyller fillHtml() platserna (scripts/vite-cms.mjs). I webbläsaren ritar
// src/cms/runtime.js om de platser vars HTML har ändrats när färskt innehåll hämtats.
// Allt som kommer från data passerar esc(), och länkar kontrolleras mot HTTPS/WEB.
import { cap, edition, fmtDate, fmtKr, fmtNum, fmtTemp, formerNames, joinList, numWord, ordinal, yearOf, HTTPS, WEB } from "./model.js";

export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const NEW_TAB = " (öppnas i ny flik)";
const ext = (url, label, sr = NEW_TAB, cls = "ext") =>
  `<a${cls ? ` class="${cls}"` : ""} href="${esc(url)}" target="_blank" rel="noopener">${esc(label)}<span class="sr-only">${esc(sr)}</span></a>`;

/* ---------- Hjälpare för årets lopp ---------- */
const year = (e) => yearOf(e.date);
const longDate = (e) => cap(fmtDate(e.date, { weekday: true }));         // Lördag 30 januari 2027
const dayMonth = (e) => fmtDate(e.date, { weekday: true, year: false }); // lördag 30 januari
const kms = (e) => e.distances.map((d) => fmtNum(d.km));
const longest = (e) => e.distances.reduce((a, d) => (d.km > a.km ? d : a), e.distances[0]);
const waterText = (n) => (n === 0 ? "inga vätskekontroller" : numWord(n, "en") + (n === 1 ? " vätskekontroll" : " vätskekontroller"));
const cancelled = (e) => e.status === "cancelled";

/** Texten som läses upp när någon väljer distans. Används också av src/site.js. */
export function distanceSummary(e, d) {
  return `${fmtNum(d.km)} km: ${d.laps} varv, cirka ${d.laps * e.climbPerLap} höjdmeter och ${d.laps * e.waterPerLap} vätskekontroller. Avgift ${fmtKr(d.fee)}, efteranmälan ${fmtKr(d.lateFee)}.${d.note ? " " + d.note : ""}`;
}

/* ---------- Platser på startsidan ---------- */
function facts(e) {
  const map = e.mapUrl ? ` · ${ext(e.mapUrl, "Hitta hit", " (karta, öppnas i ny flik)")}` : "";
  const lapWords = e.distances.map((d) => numWord(d.laps));
  return [
    `<div class="fact"><dt>Datum</dt><dd>${esc(fmtDate(e.date))}<small>${esc(cap(fmtDate(e.date, { weekday: true }).split(" ")[0]))} · <a href="/inbjudan">Inbjudan ${year(e)}</a></small></dd></div>`,
    `<div class="fact"><dt>Start</dt><dd>Kl ${esc(e.startTime)}<small>Alla distanser</small></dd></div>`,
    `<div class="fact"><dt>Plats</dt><dd>${esc(e.venue)}<small>${esc(e.venueArea)}${map}</small></dd></div>`,
    `<div class="fact"><dt>Stil</dt><dd>Klassisk<small>Dubbelspår, stilkontroll längs banan</small></dd></div>`,
    `<div class="fact"><dt>Distanser</dt><dd>${esc(kms(e).join(" · "))} km<small>${esc(cap(joinList(lapWords, "eller")))} varv på samma slinga</small></dd></div>`,
    `<div class="fact"><dt>För vem</dt><dd>Alla<small>Motionär eller elit · <a href="#seedning">Seedning till Vasaloppet</a></small></dd></div>`,
  ].join("");
}

function dist(e) {
  const first = e.distances[0];
  const maxLaps = Math.max(...e.distances.map((d) => d.laps));
  const lapWords = [...new Set(e.distances.map((d) => d.laps))].sort((a, b) => a - b).map((n) => numWord(n));
  const seg = e.distances.map((d, i) =>
    `<input type="radio" name="dist" id="d${i}" value="${i}"${i === 0 ? " checked" : ""}><label for="d${i}"><b>${esc(fmtNum(d.km))}</b><span>km · ${esc(d.classes)}</span></label>`).join("");
  const laps = Array.from({ length: maxLaps }, (_, i) =>
    `<div class="lap${i < first.laps ? " on" : ""}"><div class="lap-track"></div><span>Varv ${i + 1}</span></div>`).join("");
  return `<fieldset><legend>Välj distans</legend><div class="seg">${seg}</div>`
    + `<p class="note dist-note">Banan är en slinga på ca ${esc(fmtNum(e.lapKm))} km som åks ${esc(joinList(lapWords, "eller"))} varv. Du passerar stadion efter varje varv.</p></fieldset>`
    + `<div><div class="laps" aria-hidden="true">${laps}</div>`
    + `<dl class="dist-stats" id="dist-stats"><div><dt>Varv</dt><dd id="ds-laps">${first.laps}</dd></div>`
    + `<div><dt>Höjdmeter</dt><dd id="ds-hm">ca ${first.laps * e.climbPerLap}</dd></div>`
    + `<div><dt>Vätskekontroller</dt><dd id="ds-water">${first.laps * e.waterPerLap}</dd></div>`
    + `<div><dt id="ds-fee-label">Avgift</dt><dd id="ds-fee">${esc(fmtKr(first.fee))}</dd></div></dl>`
    + `<p class="note dist-note" id="ds-prize">${esc(first.note)}</p><p class="sr-only" id="dist-live" aria-live="polite"></p>`
    + (cancelled(e) ? "" : `<p class="dist-cta"><a class="btn btn-primary" href="#anmalan">Så anmäler du dig</a></p>`) + `</div>`;
}

function deadline(e) {
  if (cancelled(e)) return `Renrajden ${year(e)} är inställt. Läs mer under Nyheter.`;
  if (!e.deadline) return "Sista anmälningsdag publiceras här när anmälan öppnar.";
  return `Sista anmälningsdag är ${esc(fmtDate(e.deadline, { weekday: true }))}. Därefter gäller efteranmälan.`;
}

/**
 * Läget för föranmälan en viss dag (ÅÅÅÅ-MM-DD): "open" till och med sista anmälningsdag, "closed" till och med
 * tävlingsdagen och "over" efter loppet. Tom sträng om loppet är inställt eller sista anmälningsdag saknas.
 */
export function registrationState(e, today) {
  if (cancelled(e) || !e.deadline) return "";
  if (today > e.date) return "over";
  return today > e.deadline ? "closed" : "open";
}

/** Raden överst under Anmälan, räknad för en viss dag. Ren text. Bygget använder deadline(), som inte beror på dagen. */
export function deadlineText(e, today) {
  const day = fmtDate(e.deadline, { weekday: true });
  switch (registrationState(e, today)) {
    case "over": return `Renrajden ${year(e)} är avgjort. Sista anmälningsdag var ${day}.`;
    case "closed": return `Föranmälan stängde ${day}. Nu gäller efteranmälan på plats tävlingsdagen.`;
    case "open": {
      const n = Math.round((Date.parse(e.deadline) - Date.parse(today)) / 86400000);
      const left = n === 0 ? "alltså i dag" : n === 1 ? "alltså i morgon" : `om ${n} dagar`;
      return `Sista anmälningsdag är ${day}, ${left}. Därefter gäller efteranmälan.`;
    }
    default: return deadline(e);
  }
}

// Swish-länk med OK Renens nummer, beloppet och "RR - " ifyllt. Meddelandet går att ändra, beloppet inte.
// Med editable går också beloppet att ändra (numret, som även används vid efteranmälan).
export const SWISH_NUMBER = "1230489575";
const SWISH_DISPLAY = "123 048 95 75";
export const swishUrl = (amount, editable = false) =>
  `https://app.swish.nu/1/p/sw/?sw=${SWISH_NUMBER}&amt=${encodeURIComponent(amount)}&cur=SEK&msg=RR%20-%20&edit=${editable ? "amt,msg" : "msg"}&src=qr`;

// Avgiften länkar till Swish-rutan, där man ser hur man betalar. Efteranmälan står som en diskret rad.
const payFee = (e, d) => (cancelled(e)
  ? esc(fmtKr(d.fee))
  : `<a class="pay-fee" href="#swish">${esc(fmtKr(d.fee))}<span class="sr-only">, betala med Swish</span></a>`);

const fees = (e) => e.distances.map((d) =>
  `<div><dt>${esc(fmtNum(d.km))} km</dt><dd>${payFee(e, d)}<small>Efteranmälan ${esc(fmtKr(d.lateFee))}</small></dd></div>`).join("")
  + `<div><dt>Inbjudan</dt><dd><a href="/inbjudan"><span class="sr-only">Inbjudan </span>${year(e)}</a></dd></div>`;

// Avgifterna i Swish-rutan: en kompakt rad per distans, ordinarie avgift i fokus och efteranmälan diskret under.
// Med pekskärm är raden en länk som öppnar Swish med avgiften ifylld; CSS visar antingen text (.no-touch) eller länk (.touch).
const swishFees = (e) => e.distances.map((d) => {
  const row = `<span class="km">${esc(fmtNum(d.km))} km</span><b>${esc(fmtKr(d.fee))}</b>`
    + `<small>Efteranmälan ${esc(fmtKr(d.lateFee))}</small>`;
  return `<li><span class="swish-fee no-touch">${row}</span>`
    + `<a class="swish-fee touch" href="${esc(swishUrl(d.fee))}">${row}<i aria-hidden="true">Swisha</i>`
    + `<span class="sr-only">, öppna Swish med ${esc(fmtKr(d.fee))}</span></a></li>`;
}).join("");

// Swishnumret. Med pekskärm öppnar det Swish med längsta distansens avgift, som går att ändra.
const swishNum = (e) => `<span class="no-touch">${SWISH_DISPLAY}</span>`
  + `<a class="touch" href="${esc(swishUrl(longest(e).fee, true))}">${SWISH_DISPLAY}<span class="sr-only">, öppna Swish</span></a>`;

// Utan direktlänk till tävlingen länkar vi till inloggningen i SSF TA, där man söker fram tävlingen.
export const SSFTA_LOGIN = "https://ssfta.skidor.com/logga-in";
const registration = (e) => (e.registrationUrl
  ? `<p>${ext(e.registrationUrl, "Anmäl dig i SSF TA", NEW_TAB, "btn btn-primary btn-sm ext")}</p>`
  : `<p>${ext(SSFTA_LOGIN, "Logga in i SSF TA", NEW_TAB, "btn btn-primary btn-sm ext")}</p>`
    + `<p class="note">Sök fram Renrajden ${year(e)} när du har loggat in.</p>`);

const banaStats = (e) => {
  const l = longest(e);
  return `<div><dt>Slinga</dt><dd>~${esc(fmtNum(e.lapKm))} km</dd></div><div><dt>Höjd/varv</dt><dd>~${e.climbPerLap} m</dd></div>`
    + `<div><dt>Varv, ${esc(fmtNum(l.km))} km</dt><dd>${l.laps}</dd></div>`;
};

const cold = (e) => `<b>${fmtTemp(e.coldLimit)} °C</b><p class="note">Köldgräns: under ${fmtTemp(e.coldLimit)} °C får tävlingen inte genomföras. 2014 ställdes Renrajden in på grund av kyla.</p>`;

/* ---------- Upplaga ---------- */
/** "11:e upplagan", räknat ur resultatarkivet (edition i model.js). */
export const editionText = (c) => `${ordinal(edition(c.event, c.years))} upplagan`;

/* ---------- Resultatarkivet ---------- */
function resultsEyebrow({ years }) {
  const held = years.filter((y) => y.status === "held").map((y) => y.year);
  const none = years.filter((y) => y.status === "cancelled").length;
  const parts = [held.length ? `Resultat sedan ${Math.min(...held)}` : "Resultat"];
  if (none) parts.push(`${numWord(none)} år utan tävling`);
  return esc(parts.join(" · "));
}

/**
 * Distansgruppen för en segrarklass, för filtret i arkivet: "42" för långloppet (40–42 km) och "21" för halva
 * distansen (20–22 km). Den största siffran i klassen avgör, så "H21" blir "21", och "H42", "42 km" och
 * "H 21- 42" blir "42". En klass utan siffra räknas till långloppet.
 */
const winKm = (cls) => Math.max(0, ...(String(cls).match(/\d+/g) || []).map(Number));
export const winDist = (cls) => {
  const n = winKm(cls);
  return n && n < 30 ? "21" : "42";
};

/** "H" eller "D" utifrån klassens första bokstav ("H42", "Herrar 21", "D42", "Damer"). Annars tom sträng. */
export const winSex = (cls) => (/^\s*([HD])/i.exec(String(cls)) || ["", ""])[1].toUpperCase();

const NO_CLASS = '<span aria-hidden="true">–</span><span class="sr-only">ingen klass</span>';

/**
 * Raderna för ett år i tabellen Segrare i arkivet: en rad per distans, med herr- och damsegraren i var sin kolumn.
 * Långloppet står bara med årtal (eller "40 km" om distansen var en annan), halva distansen med "21 km".
 * Segrare vars klass inte börjar med H eller D får en egen rad över båda kolumnerna.
 */
function winnerRows(y) {
  return ["42", "21"].flatMap((dist) => {
    const ws = y.winners.filter((w) => winDist(w.class) === dist);
    if (!ws.length) return [];
    const kms = [...new Set(ws.map((w) => winKm(w.class)).filter(Boolean))];
    const head = `<th scope="row"><span class="win-yr">${y.year}</span>${kms.length === 1 && kms[0] !== 42 ? ` <small>${kms[0]} km</small>` : ""}</th>`;
    const names = (sex) => ws.filter((w) => winSex(w.class) === sex).map((w) => esc(w.names)).join(", ");
    const other = ws.filter((w) => !winSex(w.class)).map((w) => `${w.class ? esc(w.class) + ": " : ""}${esc(w.names)}`).join(", ");
    const rows = [];
    if (names("H") || names("D")) rows.push(`<tr data-dist="${dist}">${head}<td>${names("H") || NO_CLASS}</td><td>${names("D") || NO_CLASS}</td></tr>`);
    if (other) rows.push(`<tr data-dist="${dist}">${head}<td colspan="2">${other}</td></tr>`);
    return rows;
  });
}

const yearLinks = (links, y) => (links.length
  ? `<ul class="year-links">${links.map((l) => `<li>${ext(l.url, l.label, ` ${y}${NEW_TAB}`)}</li>`).join("")}</ul>`
  : "");

function yearItem(y) {
  const no = y.status === "cancelled";
  const body = [
    y.date ? `<p>${esc(fmtDate(y.date))}</p>` : "",
    y.text ? `<p>${esc(y.text)}</p>` : "",
    ...y.winners.map((w) => `<p class="winners" data-dist="${winDist(w.class)}">Segrare${w.class ? " " + esc(w.class) : ""}: ${esc(w.names)}</p>`),
    yearLinks(y.links.filter((l) => WEB.test(l.url)), y.year),
  ].join("");
  return `<li class="year${no ? " cancelled" : ""}" data-year="${y.year}"><span class="year-num">${y.year}${no ? '<span class="sr-only"> (ingen tävling)</span>' : ""}</span><div class="year-body">${body}</div></li>`;
}

/** Årets lopp visas överst i arkivet tills resultatet för året har lagts in. */
function nextYearItem(e, ed) {
  const y = year(e);
  const text = cancelled(e) ? `Inställt. Loppet var planerat till ${dayMonth(e)}.` : `${cap(dayMonth(e))}, ${ed}. Resultaten publiceras här samma dag.`;
  const links = [["Startlista", e.startListUrl], ["Liveresultat", e.liveResultsUrl]].filter(([, u]) => u).map(([label, url]) => ({ label, url }));
  return `<li class="year next-year" data-next-year="${y}"><span class="year-num">${y}</span><div class="year-body"><p>${esc(text)}</p>${yearLinks(links, y)}</div></li>`;
}

function years(c) {
  const hasCurrent = c.years.some((y) => y.year === year(c.event));
  return (hasCurrent ? "" : nextYearItem(c.event, editionText(c))) + c.years.map(yearItem).join("");
}

function historySide(c) {
  const winners = c.years.flatMap(winnerRows);
  const inv = c.years.filter((y) => y.invitation && WEB.test(y.invitation.url))
    .map((y) => `<li>${ext(y.invitation.url, y.invitation.label, NEW_TAB, "")}</li>`);
  return (winners.length ? `<section class="side-box"><h3>Segrare i arkivet</h3><table class="win-table">`
      + `<thead><tr><th scope="col">År</th><th scope="col">Herrar</th><th scope="col">Damer</th></tr></thead>`
      + `<tbody>${winners.join("")}</tbody></table></section>` : "")
    + (inv.length ? `<section class="side-box"><h3>Tidigare inbjudningar</h3><ul class="inv-list">${inv.join("")}</ul></section>` : "");
}

/* ---------- Partners ---------- */
// Ett kort per partner. Med webbadress är hela kortet en länk till partnerns webbplats.
function partnerCard(p) {
  const inner = esc(p.name) + (p.text ? `<small>${esc(p.text)}</small>` : "");
  return HTTPS.test(p.url)
    ? `<li><a class="partner" href="${esc(p.url)}" target="_blank" rel="noopener">${inner}<span class="sr-only">${NEW_TAB}</span></a></li>`
    : `<li><span class="partner">${inner}</span></li>`;
}

function partners(c) {
  const { partners: list, former } = c.partners, names = formerNames(former);
  return (list.length
      ? `<ul class="partners" aria-labelledby="partners-h">${list.map(partnerCard).join("")}</ul>`
      : `<p>Partners för Renrajden ${year(c.event)} presenteras här.</p>`)
    + (names.length ? `<p class="note partners-former">Tidigare år: ${esc(joinList(names))}.</p>` : "");
}

/* ---------- Platser i inbjudan ---------- */
const invFacts = (e) => `<div><dt>Start</dt><dd>${esc(e.startTime)}<small>Alla distanser</small></dd></div>`
  + `<div><dt>Plats</dt><dd>${esc(e.venue)}<small>${esc(e.venueArea)}</small></dd></div>`
  + `<div><dt>Stil</dt><dd>Klassisk<small>Dubbelspår, stilkontroll</small></dd></div>`
  + `<div><dt>Bana</dt><dd>${esc(fmtNum(e.lapKm))} km<small>Slinga, ca ${e.climbPerLap} höjdmeter</small></dd></div>`;

const invFees = (e) => e.distances.map((d) =>
  `<tr><th scope="row"><b>${esc(fmtNum(d.km))} km</b> <span>${d.laps} varv</span></th><td>${esc(d.classes)}</td>`
  + `<td class="num price">${esc(fmtKr(d.fee))}</td><td class="num price late">${esc(fmtKr(d.lateFee))}</td></tr>`).join("");

const invKnow = (e) => `<li>Stavar max 83 % av kroppslängden.</li><li>${esc(cap(waterText(e.waterPerLap)))} per varv.</li>`
  + `<li>Prisutdelning direkt efter målgång och lottade priser på startnummer.</li><li>Köldgräns ${fmtTemp(e.coldLimit)} °C.</li>`;

/* ---------- Platser på julklappssidan ---------- */
// Distansvalet för presentkortet. Värdet är distansens plats i listan, src/julklapp.js läser resten ur innehållet.
const giftDist = (e) => e.distances.map((d, i) =>
  `<label class="gd"><input type="radio" name="gift-dist" value="${i}"${i === 0 ? " checked" : ""}>`
  + `<span class="gd-km"><b>${esc(fmtNum(d.km))}</b> km</span><span class="gd-sub">${d.laps} varv · ${esc(d.classes)}</span>`
  + `<span class="gd-fee">${esc(fmtKr(d.fee))}</span></label>`).join("");

const dateTime = (e) => `<time datetime="${e.date}">${esc(longDate(e))}</time>${cancelled(e) ? " · Inställt" : ""}`;

/**
 * HTML för varje plats (data-cms="namn"). En plats som inte finns på en sida ignoreras.
 * @param {ReturnType<import("./model.js").cleanContent>} c
 */
export function renderSlots(c) {
  const e = c.event, mail = esc(e.email);
  return {
    "title-text": `Renrajden ${year(e)}`,
    edition: esc(editionText(c)),
    year: String(year(e)),
    "hero-date": dateTime(e),
    "bib-head": `Renrajden · ${year(e)}`,
    "bib-foot": `${esc(cap(dayMonth(e)))} · ${esc(e.venue)}`,
    facts: facts(e),
    dist: dist(e),
    "anm-eyebrow": `Anmälan ${year(e)}`,
    deadline: deadline(e),
    fees: fees(e),
    registration: registration(e),
    "swish-fees": swishFees(e),
    "swish-num": swishNum(e),
    mail: `<a class="mail" href="mailto:${mail}">${mail}</a>`,
    "footer-mail": `<a class="mono" href="mailto:${mail}">${mail}</a>`,
    "bana-intro": `En flack slinga med cirka ${e.climbPerLap} höjdmeter per varv. Start och mål på ${esc(e.venue)}.`,
    "bana-stats": banaStats(e),
    "bana-text": `Banan är dubbelspårad och markerad hela vägen. ${esc(cap(waterText(e.waterPerLap)))} per varv, med skräpzoner direkt efter.`,
    cold: cold(e),
    "results-eyebrow": resultsEyebrow(c),
    years: years(c),
    "history-side": historySide(c),
    partners: partners(c),
    "inv-date": dateTime(e),
    "inv-facts": invFacts(e),
    "inv-fees": invFees(e),
    "inv-deadline": e.deadline ? `Senast <b>${esc(fmtDate(e.deadline, { weekday: true }))}</b>.` : "Sista anmälningsdagen publiceras på renrajden.se.",
    "inv-know": invKnow(e),
    "inv-mail": `<span>Frågor och kvitto för friskvårdsbidrag</span> <a href="mailto:${mail}">${mail}</a>`,
    "gift-dist": giftDist(e),
    "gift-km": esc(fmtNum(e.distances[0].km)),
    "gift-laps": `${e.distances[0].laps} varv · ${esc(e.distances[0].classes)}`,
    "gift-when": `${esc(longDate(e))} · Start ${esc(e.startTime)}`,
    "gift-where": `${esc(e.venue)}, ${esc(e.venueArea)}`,
    "gift-mail": `<a href="mailto:${mail}">${mail}</a>`,
  };
}

/** Texter i <head> och den inbäddade datan. Värdena är oescapade, fillHtml() escapar dem. */
export function renderHead(c) {
  const e = c.event, y = year(e), distances = joinList(kms(e)) + " km", ed = editionText(c);
  const ld = {
    "@context": "https://schema.org",
    "@type": "SportsEvent",
    name: `Renrajden ${y}`,
    description: `Den ${ed} av Renrajden. Klassiskt långlopp på Ormberget i Luleå för alla, från motionär till elit. Seedningsgrundande för Vasaloppet.`,
    sport: "Längdskidåkning",
    startDate: e.date,
    eventStatus: cancelled(e) ? "https://schema.org/EventCancelled" : "https://schema.org/EventScheduled",
    eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode",
    location: { "@type": "Place", name: e.venue, address: { "@type": "PostalAddress", addressLocality: "Luleå", addressCountry: "SE" } },
    organizer: { "@type": "SportsOrganization", name: "OK Renen", url: "https://www.okrenen.se/" },
    url: "https://renrajden.se/",
  };
  return {
    title: `Renrajden ${y} – klassiskt långlopp på ${e.venueArea || "Ormberget, Luleå"}`,
    description: `Renrajden ${fmtDate(e.date, { weekday: true })}${cancelled(e) ? " är inställt" : ""}: OK Renens klassiska långlopp på Ormberget i Luleå, för motionärer och elit. Seedningsgrundande för Vasaloppet. ${distances}.`,
    "og-title": `Renrajden ${y} – ${dayMonth(e)} på Ormberget`,
    jsonld: ld,
    "inv-title": `Inbjudan Renrajden ${y}`,
    "inv-description": `Inbjudan till Renrajden ${fmtDate(e.date, { weekday: true })} på Ormberget i Luleå, den ${ed}. Distanser, avgifter och anmälan.`,
    "inv-og-title": `Inbjudan Renrajden ${y} – ${dayMonth(e)} på Ormberget`,
    "inv-og-description": `Den ${ed}. ${distances} klassiskt, för motionärer och elit. Seedningsgrundande för Vasaloppet. Arrangör: OK Renen, Luleå.`,
    "gift-title": `Ge bort en startplats på Renrajden ${y} – årets julklapp`,
    "gift-description": `Ge bort en startplats på Renrajden ${fmtDate(e.date, { weekday: true })} i julklapp. Välj distans, gör ett presentkort, betala med Swish och mejla oss, så ordnar vi resten.`,
    "gift-og-title": `Årets julklapp: en startplats på Renrajden ${y}`,
    "gift-og-description": `${distances} klassiskt på Ormberget i Luleå. Gör ett presentkort att lägga under granen.`,
    data: { source: c.source, event: e, years: c.years, partners: c.partners },
  };
}

// JSON i <script> får inte innehålla "</script>".
export const jsonInScript = (v) => JSON.stringify(v).replace(/</g, "\\u003c");

/**
 * Fyller platserna i en HTML-sida. Kastar fel för okända eller icke-tomma platser,
 * så att ett stavfel i index.html stoppar bygget i stället för att ge en tom ruta.
 */
export function fillHtml(html, c) {
  const slots = renderSlots(c), head = renderHead(c);
  const out = html.replace(/\{\{cms:([\w-]+)\}\}/g, (_, k) => {
    if (!(k in head)) throw new Error(`Okänd plats {{cms:${k}}}`);
    return typeof head[k] === "string" ? esc(head[k]) : jsonInScript(head[k]);
  });
  let filled = 0;
  const result = out.replace(/(<([a-zA-Z][\w-]*)\b[^>]*?\sdata-cms="([\w-]+)"[^>]*>)(<\/\2>)/g, (_, open, _tag, name, close) => {
    if (!(name in slots)) throw new Error(`Okänd plats data-cms="${name}"`);
    filled++;
    return open + slots[name] + close;
  });
  const total = (html.match(/\sdata-cms="/g) || []).length;
  if (filled !== total) throw new Error(`${total - filled} plats(er) med data-cms är inte tomma i källfilen. Platserna ska vara tomma, innehållet kommer från src/cms/.`);
  return result;
}
