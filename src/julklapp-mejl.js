// Mejlet som julklappssidan gör till arrangören. Egen fil utan DOM, så att den går att testa i Node.
import { fmtDate, fmtKr, fmtNum, yearOf } from "./cms/model.js";

/**
 * Ämne, text och mailto-länk för en beställning av en startplats i julklapp.
 * @param {object} e årets lopp (cleanEvent)
 * @param {{ dist: number, to: string, from: string, msg: string, info: string }} v
 */
export function giftMail(e, { dist = 0, to = "", from = "", msg = "", info = "" }) {
  const d = e.distances[Math.min(Math.max(0, dist), e.distances.length - 1)];
  const y = yearOf(e.date);
  const subject = `Julklapp: startplats på Renrajden ${y}` + (to ? ` till ${to}` : "");
  const lines = [
    "Hej!",
    "",
    `Jag vill ge bort en startplats på Renrajden ${y} (${fmtDate(e.date, { weekday: true })}) i julklapp.`,
    "",
    `Distans: ${fmtNum(d.km)} km (${d.classes}), ${fmtKr(d.fee)}`,
    `Till, den som ska åka: ${to}`,
    `Födelseår och klubb: ${info || "vet inte"}`,
    `Från: ${from}`,
    "",
    "Hälsning på presentkortet:",
    msg,
    "",
    "Hur betalar jag?",
    "",
    "Hälsningar",
    from,
  ];
  // CRLF mellan raderna, som RFC 6068 föreskriver för mailto-länkar.
  const body = lines.join("\r\n");
  const href = `mailto:${e.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  return { subject, body, href };
}
