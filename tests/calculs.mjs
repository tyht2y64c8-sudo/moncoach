// Calculs purs : prescriptions, pourcentages, échauffement, séries de semaines.
import assert from "node:assert/strict";
import { register } from "node:module";
register("data:text/javascript," + encodeURIComponent(`export async function resolve(s, c, n) { try { return await n(s, c); } catch (e) { if (s.startsWith(".")) return n(s + ".ts", c); throw e; } }`));
const { bump, target, prescription, percentToKg } = await import("../src/lib/sets.ts");
const { suggested, warmup, bestAttempts, maxes, total } = await import("../src/lib/lifts.ts");
const { stats } = await import("../src/lib/stats.ts");
const e = (sets, reps, load, lift) => ({ sets, reps, load, exercises: { lift } });
assert.equal(percentToKg("70 / 80 / 90 %", 105), "72,5 / 85 / 95 kg");
assert.equal(percentToKg("80 %"), null);
assert.equal(target(e(3, "5 / 3 / 1", "70 / 80 / 90 %", "dips"), 3, { dips: 105 }).kg, "95");
assert.deepEqual(target(e(3, "5", "80 %", "dips"), 1), { reps: "5", kg: null, blank: true });
assert.equal(target(e(2, "1 EMOM", "+2,5 kg"), 1).kg, "2,5");
assert.equal(prescription(e(4, "6", "80 %", "squat"), { squat: 200 }), "4 × 6 · 160 kg (80 %)");
assert.equal(prescription(e(4, "6", "80 %", "squat")), "4 × 6 · 80 %");
assert.equal(bump("+10 kg", 2.5), "+12,5 kg");
assert.equal(bump("100 / 107,5 / 115 kg (TEST)", 2.5), "102,5 / 110 / 117,5 kg (TEST)");
for (const same of ["PDC", "80 %", "Libre", "", "élastique 20 kg max"]) assert.equal(bump(same, 5), same);
assert.deepEqual(suggested(105), [95, 100, 107.5]);
for (const max of [0, 11.25, 65, 105, 200]) { const [a, b, c] = suggested(max); assert.ok(a < b && b < c && c > max, String(max)); }
assert.deepEqual(warmup(200, 20).map((s) => s.kg), [20, 85, 125, 157.5, 177.5]);
assert.deepEqual(warmup(10).map((s) => s.kg), [0, 5, 7.5]);
assert.deepEqual(bestAttempts([{ lift: "dips", n: 1, kg: 100, good: true }, { lift: "dips", n: 2, kg: 110, good: false }, { lift: "squat", n: 1, kg: 200, good: null }]), { dips: 100 });
assert.equal(total(maxes([{ lift: "dips", kg: "100" }, { lift: "dips", kg: 105 }, { lift: "squat", kg: 200 }])), 305);
const log = (d, finished = true) => ({ performed_on: d, finished_at: finished ? d : null, set_logs: [{ reps: 5, load_kg: 100, done: true }, { reps: 5, load_kg: 100, done: false }] });
assert.equal(stats([log("2026-12-16"), log("2026-12-09"), log("2026-11-25")], "2026-12-24").streak, 2);
const s = stats([log("2026-12-22"), log("2026-12-16"), log("2026-12-23", false)], "2026-12-24");
assert.deepEqual([s.sessions, s.streak, s.tonnes, s.weeks.at(-1).kg], [2, 2, 1, 500]);
const { progress } = await import("../src/lib/program.ts");
const prog = (...done) => [{ title: "Bloc", start_date: "2026-12-14", created_at: "2026-12-14", program_weeks: [{ position: 1, workouts: done.map((d, i) => ({ day: i * 2 + 1, position: 1, workout_logs: d ? [{ finished_at: "x" }] : [] })) }] }];
const at = (day, ...done) => { const p = progress(prog(...done), day); return [p.finished, p.done, p.total]; };
assert.deepEqual(at("2026-12-18", true, true, false), [false, 2, 3]); // dernière séance prévue aujourd'hui
assert.deepEqual(at("2026-12-18", true, false, true), [true, 2, 3]); // dernière faite, une manquée
assert.deepEqual(at("2026-12-19", true, true, false), [true, 2, 3]); // dates passées
assert.equal(progress([], "2026-12-19").finished, false);
const { WEIGHT_CLASSES, weightClass } = await import("../src/lib/lifts.ts");
assert.deepEqual(WEIGHT_CLASSES, ["-66 kg", "-73 kg", "-80 kg", "-87 kg", "-94 kg", "-101 kg", "+101 kg"]);
assert.deepEqual([[60], [66], [66.1], [80], [101], [101.5], [undefined]].map(([k]) => weightClass("", k)), ["-66 kg", "-66 kg", "-73 kg", "-80 kg", "-101 kg", "+101 kg", ""]);
assert.equal(weightClass("-94 kg", 60), "-94 kg");
const { LEVELS, TRACKS, gains, level, steps } = await import("../src/lib/levels.ts");
for (const c of ["", ...WEIGHT_CLASSES]) for (const t of TRACKS) { const s = steps(t, c); assert.equal(s.length, LEVELS.length); s.forEach((v, i) => assert.ok(!i || v > s[i - 1], `${t} ${c} ${s}`)); }
const { AHEAD } = await import("../src/lib/levels.ts"); assert.equal(AHEAD.length, LEVELS.length);
const { PALIERS } = await import("../src/lib/paliers.ts"); for (const c of [...WEIGHT_CLASSES]) assert.ok(PALIERS[c], c);
const sq = steps("squat", "-80 kg"); assert.deepEqual(steps("squat"), sq);
assert.deepEqual(level("squat", sq[2] + 2.5, "-80 kg"), { index: 2, next: sq[3], left: sq[3] - sq[2] - 2.5, pct: Math.floor(250 / (sq[3] - sq[2])) });
assert.deepEqual([level("squat", 400).index, level("squat", 400).pct, level("dips", undefined).index, level("muscle_up", 0).index], [9, 100, -1, 0]);
assert.deepEqual(gains({}, {}), []); assert.deepEqual(gains({ dips: 50 }, { dips: 45 }), []);
assert.deepEqual(gains({ squat: sq[2], dips: 80 }, { squat: sq[3], dips: 82.5 }).filter((g) => g.track !== "total").map((g) => [g.track, g.from, g.to]), [["squat", 2, 3], ["dips", 2, 2]]);
const { mustAsk, schedule } = await import("../src/lib/program.ts");
const moved = schedule({ ...prog(false, false, false)[0], shift_days: 2, placed_from: "2026-12-18" }, "2026-12-18");
const ask = (day, extra = {}, ...done) => mustAsk({ ...prog(...(done.length ? done : [false]))[0], ...extra }, day);
assert.deepEqual([ask("2026-12-08"), ask("2026-12-07"), ask("2026-12-20"), ask("2026-12-20", { placed_at: "x" }), ask("2026-12-20", {}, true)], [true, false, true, false, false]);
assert.deepEqual(moved.map((x) => [x.date, x.status]), [["2026-12-16", "avant"], ["2026-12-18", "jour"], ["2026-12-20", "avenir"]]);
const { COLORS, palette } = await import("../src/lib/palette.ts");
const px = (...list) => list.flatMap(([n, ...c]) => Array.from({ length: n }, () => [...c, 255]).flat()), rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
assert.equal(palette(px([50, 0, 0, 0], [50, 128, 128, 128], [50, 255, 255, 255])), "");
const [p1, p2] = palette(px([100, 5, 5, 5], [60, 200, 20, 20], [20, 30, 90, 220])).split(",").map(rgb); assert.ok(p1[0] > 200 && p1[2] < 90 && p2[2] > 200 && p2[0] < 90, String([p1, p2]));
for (const c of [[1, 254, 3], [12, 40, 60], [255, 220, 200]]) assert.match(palette(px([9, ...c])), COLORS);
console.log("Calculs vérifiés");
