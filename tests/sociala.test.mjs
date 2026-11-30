// Enhetstester av innehållet i bilderna till Instagram (src/sociala.js).
import { test } from "node:test";
import assert from "node:assert/strict";
import { plan, slidesFor, pickPhotos, photoPlan, FILM, isoWeek, weekRange, daysBetween, shuffle, fileName } from "../src/sociala.js";
import { cleanContent } from "../src/cms/model.js";

const c = cleanContent(null); // standardinnehållet: loppet 30 januari 2027
const base = { event: c.event, years: c.years, news: [] };

test("veckonummer och vecka enligt ISO 8601", () => {
  assert.equal(isoWeek("2026-11-29"), 48);
  assert.equal(isoWeek("2027-01-01"), 53);
  assert.equal(isoWeek("2027-01-04"), 1);
  assert.deepEqual(weekRange("2026-11-29"), { from: "2026-11-23", to: "2026-11-29" });
  assert.equal(daysBetween("2026-11-29", "2027-01-30"), 62);
});

test("nedräkning, tävlingsvecka, tävlingsdag och efter loppet", () => {
  const p = plan({ ...base, today: "2026-11-29" });
  assert.equal(p.phase, "before");
  assert.equal(p.big, "62");
  assert.equal(p.label, "dagar kvar");
  assert.match(p.caption.day, /^62 dagar kvar till Renrajden 2027!/);
  assert.match(p.caption.day, /#renrajden/);
  assert.equal(plan({ ...base, today: "2027-01-29" }).label, "dag kvar");
  assert.equal(plan({ ...base, today: "2027-01-27" }).phase, "raceweek");
  assert.equal(plan({ ...base, today: "2027-01-30" }).big, "Idag");
  assert.equal(plan({ ...base, today: "2027-02-02" }).big, "Tack");
  assert.equal(plan({ ...base, event: { ...c.event, status: "cancelled" }, today: "2026-12-01" }).big, "Inställt");
});

test("anmälan: sista dag, och efteranmälan när den passerat", () => {
  assert.equal(plan({ ...base, today: "2027-01-10" }).signup.head, "Anmäl dig");
  assert.equal(plan({ ...base, today: "2027-01-24" }).signup.head, "Anmäl dig");
  assert.equal(plan({ ...base, today: "2027-01-25" }).signup.head, "Efteranmälan");
});

test("veckans nyhet bara från samma vecka", () => {
  const news = [{ title: "Spåret är klart", date: "2026-11-25", tag: "Info" }, { title: "Gammal", date: "2026-11-10", tag: "Info" }];
  const p = plan({ ...base, news, today: "2026-11-29" });
  assert.equal(p.latest.title, "Spåret är klart");
  assert.deepEqual(slidesFor(p, 4), ["cover", "distances", "news", "signup"]);
  assert.deepEqual(slidesFor(p, 3), ["cover", "news", "signup"]);
  const q = plan({ ...base, news, today: "2026-12-07" });
  assert.equal(q.latest, null);
  assert.deepEqual(slidesFor(q, 4), ["cover", "distances", "seedning", "signup"]);
  assert.deepEqual(slidesFor(q, 3), ["cover", "distances", "signup"]);
});

test("efter loppet visas årets segrare", () => {
  const years = [{ year: 2027, status: "held", date: "2027-01-30", winners: [{ class: "H42", names: "A" }], links: [], text: "", invitation: null }, ...c.years];
  const p = plan({ ...base, years, today: "2027-02-01" });
  assert.deepEqual(p.winners, [{ class: "H42", names: "A" }]);
  assert.deepEqual(slidesFor(p, 4), ["cover", "distances", "winners", "signup"]);
});

test("dagens fakta byts dag för dag och med Andra foton", () => {
  const a = plan({ ...base, today: "2026-11-29" }), b = plan({ ...base, today: "2026-11-30" }), r = plan({ ...base, today: "2026-11-29", round: 1 });
  assert.notEqual(a.fact, b.fact);
  assert.notEqual(a.fact, r.fact);
  assert.equal(a.fact, plan({ ...base, today: "2026-11-29" }).fact);
});

test("fotona: samma dag ger samma foton, aldrig tidningsklipp, sponsorer eller små bilder", () => {
  const img = (id, extra = {}) => ({ id, type: "image", category: "foton", text: id, file: `/bilder/foton/${id}.jpg`, width: 1600, height: 1200, ...extra });
  const items = [img("a"), img("b"), img("c"), img("tidningsklipp-x"), img("liten", { width: 300, height: 200 }), img("s", { category: "sponsorer" }), img("film", { type: "video" })];
  const one = pickPhotos(items, 3, "2026-11-29/0");
  assert.deepEqual(one.map((m) => m.id).sort(), ["a", "b", "c"]);
  assert.deepEqual(pickPhotos(items, 3, "2026-11-29/0"), one);
  assert.equal(pickPhotos(items, 5, "x").length, 5); // för få foton: samma igen
  assert.deepEqual(pickPhotos([], 3, "x"), []);
  assert.deepEqual(shuffle([1, 2, 3, 4], "s"), shuffle([1, 2, 3, 4], "s"));
});

test("filnamn", () => {
  const p = plan({ ...base, today: "2026-11-29" });
  assert.equal(fileName(p, "post"), "renrajden-2026-11-29-inlagg.jpg");
  assert.equal(fileName(p, "story"), "renrajden-2026-11-29-story.jpg");
  assert.equal(fileName(p, "slide", 1, 4), "renrajden-vecka-48-2av4.jpg");
});

test("foton från filmen, Bilder eller blandat", () => {
  const img = (id) => ({ id, type: "image", category: "foton", text: id, file: `/bilder/foton/${id}.jpg`, width: 1600, height: 1200 });
  const items = [img("a"), img("b")];
  const film = photoPlan(items, 3, "s", "film");
  assert.equal(film.length, FILM.frames.length);
  assert.ok(film.every((x) => FILM.frames.includes(x.frame)));
  assert.ok(FILM.frames.every((t) => t < 24)); // slutskylten med text används inte
  assert.deepEqual(photoPlan(items, 3, "s", "bilder").map((x) => x.media.id).sort(), ["a", "b"]);
  const mix = photoPlan(items, 3, "s", "mix");
  assert.ok("frame" in mix[0] && "media" in mix[1] && "frame" in mix[2]);
  assert.ok("frame" in photoPlan([], 3, "s", "bilder")[0]); // inga foton i Bilder: filmen i stället
});

test("klippen: scenerna finns, ligger före slutskylten och fyller hela längden", async () => {
  const { CLIPS, CLIP_LENGTHS, SHOTS, clipTimeline, clipName } = await import("../src/sociala.js");
  const p = plan({ ...base, today: "2026-11-29" });
  assert.ok(CLIPS.length >= 5);
  assert.equal(new Set(CLIPS.map((c) => c.id)).size, CLIPS.length);
  for (const c of CLIPS) {
    assert.ok(c.shots.every((s) => SHOTS[s]), `${c.id}: okänd scen`);
    assert.equal(c.text(p).length, 2);
    for (const T of CLIP_LENGTHS) {
      const t = clipTimeline(c, T);
      assert.ok(T >= 5 && T <= 10);
      assert.ok(Math.abs(t.film + t.poster - T) < 1e-9);
      assert.ok(t.poster >= 2.2 && t.poster <= 4, `${c.id} ${T}: affischen ${t.poster} s`);
      for (const s of t.segs) {
        const [a, b] = SHOTS[s.shot];
        assert.ok(s.from >= a && s.from + s.dur <= b + 0.011, `${c.id}: ${s.shot} går utanför scenen`);
        assert.ok(s.from + s.dur < 24.1, "slutskylten får inte komma med");
      }
    }
  }
  assert.equal(clipName(p, CLIPS[0], "reel"), "renrajden-2026-11-29-starten-reels.mp4");
  assert.equal(clipName(p, CLIPS[0], "post", "webm"), "renrajden-2026-11-29-starten-inlagg.webm");
  assert.match(p.caption.clip, /^62 dagar kvar till Renrajden 2027!/);
});

test("upplagan: 2027 är den 11:e, räknat ur arkivet", () => {
  const p = plan({ ...base, today: "2026-11-30" });
  assert.equal(p.edition, 11);
  assert.equal(p.editionText, "11:e upplagan");
  assert.match(p.caption.day, /Den 11:e upplagan!/);
  assert.match(p.caption.week, /Den 11:e upplagan: 42, 21 eller 10,5 km/);
  assert.match(p.caption.clip, /Den 11:e upplagan av det klassiska långloppet/);
  // Ett år till i arkivet (genomfört) flyttar numret, ett inställt gör det inte
  const more = [...c.years, { year: 2012, status: "held", winners: [] }, { year: 2011, status: "cancelled", winners: [] }];
  assert.equal(plan({ ...base, years: more, today: "2026-11-30" }).edition, 12);
});

test("julklappen: avgifterna, dagar till jul och texten", () => {
  const p = plan({ ...base, today: "2026-11-30" });
  assert.deepEqual(p.gift.dists.map((d) => `${d.km}:${d.fee}`), ["42:500 kr", "21:300 kr", "10,5:200 kr"]);
  assert.equal(p.gift.longest.km, "42");
  assert.equal(p.gift.from, "200 kr");
  assert.equal(p.gift.xmas, "24 dagar till jul");
  assert.equal(plan({ ...base, today: "2026-12-23" }).gift.xmas, "1 dag till jul");
  assert.equal(plan({ ...base, today: "2026-12-24" }).gift.xmas, "Idag är det julafton");
  assert.equal(plan({ ...base, today: "2026-12-27" }).gift.toXmas, null);
  assert.match(p.caption.gift, /^🎁 Årets julklapp: en startplats på Renrajden 2027!/);
  assert.match(p.caption.gift, /renrajden\.se\/julklapp/);
  assert.match(p.caption.gift, /#julklapp/);
  assert.match(plan({ ...base, event: { ...c.event, status: "cancelled" }, today: "2026-12-01" }).caption.gift, /inställt/);
});

test("segrarna genom åren: 42 och 21 km, år utan tävling och årets lopp", async () => {
  const { extraName } = await import("../src/sociala.js");
  const p = plan({ ...base, today: "2026-11-30" });
  const h = p.history;
  assert.equal(h.first, 2013);
  assert.equal(h.last, 2025);
  assert.equal(h.held, 10);
  const r42 = h[42].rows;
  assert.deepEqual([r42[0].year, r42.at(-1).year], [2013, 2027]); // äldst först, årets lopp sist
  assert.equal(r42.length, 15);
  assert.deepEqual(r42.find((r) => r.year === 2025), { year: 2025, kind: "held", h: "Viktor Mäenpää", d: "Helena Lundkvist", other: "", km: 42, note: "" });
  assert.equal(r42.find((r) => r.year === 2014).note, "Inställt på grund av kyla");
  assert.equal(r42.find((r) => r.year === 2019).note, "Paus");
  assert.equal(r42.at(-1).kind, "next");
  assert.deepEqual(h[42].champs.map((x) => `${x.name} ${x.wins}`), ["Nina Lintzén 3", "Viktor Mäenpää 2"]);
  const r24 = h[21].rows.find((r) => r.year === 2024);
  assert.deepEqual([r24.h, r24.d], ["", "Ebba Rönnbäck"]);
  assert.equal(h[21].champs.length, 0);
  assert.match(p.caption.history, /Segrarna i Renrajden, 2013–2025\. 10 lopp/);
  assert.match(p.caption.history, /Nina Lintzén har vunnit 42 km flest gånger: 3 segrar \(2016, 2018 och 2022\)/);
  assert.match(p.caption.history, /Vem vinner den 11:e upplagan/);
  // När resultatet för året lagts in kommer det inte med som "next"
  const done = [{ year: 2027, status: "held", winners: [{ class: "H42", names: "A" }] }, ...c.years];
  assert.equal(plan({ ...base, years: done, today: "2027-02-02" }).history[42].rows.at(-1).kind, "held");
  assert.equal(extraName("julklapp", "post"), "renrajden-julklapp-inlagg.jpg");
  assert.equal(extraName("segrare", "story", "42", "matrix"), "renrajden-segrare-42-matris-story.jpg");
});
