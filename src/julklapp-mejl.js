// Mejlet som julklappssidan gör till arrangören. Egen fil utan DOM, så att den går att testa i Node.
import { fmtDate, fmtKr, fmtNum, yearOf } from "./cms/model.js";
import { SWISH_NUMBER } from "./cms/render.js";

const clampDist = (e, dist) => Math.min(Math.max(0, dist), e.distances.length - 1);

/** Swish: belopp, meddelande (högst 50 tecken) och länk som öppnar appen med beloppet och meddelandet låsta. */
export function giftSwish(e, { dist = 0, to = "" }) {
  // Beloppet är startavgiften vid föranmälan för vald distans i årets lopp (adminläget, Årets lopp).
  const d = e.distances[clampDist(e, dist)], fee = d.fee;
  // Swish tillåter bara bokstäver, siffror, mellanslag och några skiljetecken i meddelandet, högst 50 tecken.
  const name = String(to).replace(/[^\p{L}\p{N} .,:!?()'-]/gu, "").replace(/\s+/g, " ").trim();
  const msg = ("RR julklapp - " + name).trim().replace(/\s*-$/, "").slice(0, 50).trim();
  const href = `https://app.swish.nu/1/p/sw/?sw=${SWISH_NUMBER}&amt=${encodeURIComponent(fee)}&cur=SEK&msg=${encodeURIComponent(msg)}&edit=msg&src=qr`;
  return { fee, amount: fmtKr(fee), msg, href };
}

/**
 * Ämne, text och mailto-länk för en beställning av en startplats i julklapp.
 * @param {object} e årets lopp (cleanEvent)
 * @param {{ dist: number, to: string, from: string, msg: string, info: string }} v
 */
export function giftMail(e, { dist = 0, to = "", from = "", msg = "", info = "" }) {
  const d = e.distances[clampDist(e, dist)];
  const swish = giftSwish(e, { dist, to });
  const y = yearOf(e.date);
  const subject = `Julklapp: startplats på Renrajden ${y}` + (to ? ` till ${to}` : "");
  const lines = [
    "Hej!",
    "",
    `Jag vill ge bort en startplats på Renrajden ${y} (${fmtDate(e.date, { weekday: true })}) i julklapp.`,
    "",
    `Distans: ${fmtNum(d.km)} km (${d.classes}), ${swish.amount}`,
    `Till, den som ska åka: ${to}`,
    `Födelseår och klubb: ${info || "vet inte"}`,
    `Från: ${from}`,
    "",
    "Hälsning på presentkortet:",
    msg,
    "",
    `Betalat med Swish: ${swish.amount}, märkt "${swish.msg}"`,
    "",
    "Hälsningar",
    from,
  ];
  // CRLF mellan raderna, som RFC 6068 föreskriver för mailto-länkar.
  const body = lines.join("\r\n");
  const href = `mailto:${e.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  return { subject, body, href };
}
