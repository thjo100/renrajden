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
