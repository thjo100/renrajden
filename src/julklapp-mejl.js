// Mejlet som julklappssidan gör till arrangören. Egen fil utan DOM, så att den går att testa i Node.
import { fmtDate, fmtKr, fmtNum, yearOf } from "./cms/model.js";
import { SWISH_NUMBER } from "./cms/render.js";

const clampDist = (e, dist) => Math.min(Math.max(0, dist), e.distances.length - 1);
const todayIso = () => { const d = new Date(); return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10); };

/** Avgiften för distansen enligt årets lopp: föranmälan, eller efteranmälan efter sista anmälningsdag. */
export const giftFee = (e, d, today = todayIso()) => (e.deadline && today > e.deadline ? d.lateFee : d.fee);

/** Swish: belopp, meddelande (högst 50 tecken) och länk som öppnar appen med beloppet och meddelandet låsta. */
export function giftSwish(e, { dist = 0, to = "" }, today) {
  const d = e.distances[clampDist(e, dist)], fee = giftFee(e, d, today);
  const msg = ("RR julklapp - " + to).trim().replace(/\s*-$/, "").slice(0, 50);
  const href = `https://app.swish.nu/1/p/sw/?sw=${SWISH_NUMBER}&amt=${encodeURIComponent(fee)}&cur=SEK&msg=${encodeURIComponent(msg)}&edit=none&src=qr`;
  return { fee, amount: fmtKr(fee), msg, href };
}

/**
 * Ämne, text och mailto-länk för en beställning av en startplats i julklapp.
 * @param {object} e årets lopp (cleanEvent)
 * @param {{ dist: number, to: string, from: string, msg: string, info: string }} v
 */
export function giftMail(e, { dist = 0, to = "", from = "", msg = "", info = "" }, today) {
  const d = e.distances[clampDist(e, dist)];
  const swish = giftSwish(e, { dist, to }, today);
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
