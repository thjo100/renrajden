// Årets julklapp (/julklapp): presentkortet uppdateras medan besökaren skriver, och knappen gör ett färdigt
// mejl till arrangören. Datum, distanser, avgifter och e-post kommer från årets lopp (src/cms/).
import "@fontsource/big-shoulders-display/latin-700";
import "@fontsource/big-shoulders-display/latin-900";
import "@fontsource/familjen-grotesk/latin-400";
import "@fontsource/familjen-grotesk/latin-700";
import "@fontsource/jetbrains-mono/latin-600";
import "./styles.css";
import "./presentkort.css";
import "./julklapp.css";
import { $, $$ } from "./ui.js";
import { getContent, onContent, refreshContent } from "./cms/runtime.js";
import { fmtKr } from "./cms/model.js";
import { giftFee, giftMail, giftSwish } from "./julklapp-mejl.js";

const form = $("#gift-form");
const to = $("#gift-to"), from = $("#gift-from"), msg = $("#gift-msg"), info = $("#gift-info");
const DEFAULT_MSG = msg.placeholder;

const distIndex = () => {
  const n = Number($('input[name="gift-dist"]:checked')?.value ?? 0);
  return Math.min(n, getContent().event.distances.length - 1);
};
const values = () => ({ dist: distIndex(), to: to.value.trim(), from: from.value.trim(), msg: msg.value.trim(), info: info.value.trim() });

function setName(node, value, fallback) {
  node.textContent = value || fallback;
  node.classList.toggle("empty", !value);
}

function update() {
  const e = getContent().event, v = values(), d = e.distances[v.dist];
  const km = String(d.km).replace(".", ",");
  $("#gc-km").textContent = km;
  $("#gc-bib").classList.toggle("long", km.length > 2);
  $("#gc-laps").textContent = `${d.laps} varv · ${d.classes}`;
  setName($("#gc-to"), v.to, "Någon du gillar");
  setName($("#gc-from"), v.from, "Dig");
  $("#gc-msg").textContent = v.msg || DEFAULT_MSG;
  const left = msg.maxLength - msg.value.length;
  $("#gift-msg-hint").textContent = left < 30 ? `Står på kortet. ${left} tecken kvar.` : `Står på kortet. Högst ${msg.maxLength} tecken.`;

  // Priserna vid distanserna följer samma avgift som Swish (efteranmälan efter sista anmälningsdag).
  $$(".gd").forEach((el, i) => { const fee = el.querySelector(".gd-fee"); if (fee && e.distances[i]) fee.textContent = fmtKr(giftFee(e, e.distances[i])); });
  const swish = giftSwish(e, v);
  $("#gift-amount").textContent = swish.amount;
  $("#gift-swish-msg").textContent = swish.msg;
  $("#gift-swish").href = swish.href;

  const mail = giftMail(e, { ...v, msg: v.msg || DEFAULT_MSG });
  $("#gift-send").href = mail.href;
  $("#gift-text").textContent = `Till: ${e.email}\nÄmne: ${mail.subject}\n\n${mail.body}`;
  $("#g-cancelled").hidden = e.status !== "cancelled";
}

// Till och Från behövs för beställningen. Felen visas först när besökaren försöker skicka.
function check() {
  let first = null;
  for (const [input, err] of [[to, "#gift-to-err"], [from, "#gift-from-err"]]) {
    const bad = !input.value.trim();
    if (bad) input.setAttribute("aria-invalid", "true"); else input.removeAttribute("aria-invalid");
    $(err).hidden = !bad;
    if (bad && !first) first = input;
  }
  if (first) first.focus();
  return !first;
}

form.addEventListener("input", (ev) => {
  update();
  const t = ev.target;
  if (t.getAttribute("aria-invalid") === "true" && t.value.trim()) { t.removeAttribute("aria-invalid"); $(`#${t.id}-err`).hidden = true; }
});
form.addEventListener("submit", (ev) => ev.preventDefault());
$("#gift-send").addEventListener("click", (ev) => { if (!check()) ev.preventDefault(); });

$("#gift-copy").addEventListener("click", async () => {
  const status = $("#gift-copied");
  try { await navigator.clipboard.writeText($("#gift-text").textContent); status.textContent = "Texten är kopierad."; }
  catch {
    getSelection().selectAllChildren($("#gift-text"));
    status.textContent = "Texten är markerad. Kopiera den med Ctrl+C eller Cmd+C.";
  }
});

$("#gift-print").addEventListener("click", () => window.print());

// Distansvalet ritas om när färskt innehåll hämtas. Behåll då besökarens val.
onContent(() => {
  const picked = form.dataset.dist;
  if (picked) $$('input[name="gift-dist"]').forEach((r) => { r.checked = r.value === picked; });
  const radios = $$('input[name="gift-dist"]');
  if (radios.length && !radios.some((r) => r.checked)) radios[0].checked = true;
  update();
});
form.addEventListener("change", (ev) => { if (ev.target.name === "gift-dist") form.dataset.dist = ev.target.value; });

update();
refreshContent();
