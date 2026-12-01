"use strict";
const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");
const { execFileSync, spawnSync } = require("child_process");
const C = require("../src/checklist.js");

const root = path.join(__dirname, "..");
const items = C.loadItems();
const byId = Object.fromEntries(items.map((i) => [i.id, i]));
const good = () => ({ ...byId["BATH-03"] });
const sample = () =>
  C.importAnswers(fs.readFileSync(path.join(root, "sample", "answers.json"), "utf8"), items);
const rules = (it) => C.validateItems([it]).map((e) => e.rule);

// ---- Data ----
test("data: at least 56 items and all items pass validation", () => {
  assert.ok(items.length >= 56, "item count " + items.length);
  assert.deepStrictEqual(C.validateItems(items), []);
});

test("data: all 8 rooms present", () => {
  assert.strictEqual(C.ROOMS.length, 8);
  C.ROOMS.forEach((r) => assert.ok(items.some((i) => i.room === r.key), r.key));
});

test("data: each VAL rule fires on a crafted bad item", () => {
  assert.deepStrictEqual(rules(good()), []);
  assert.ok(C.validateItems([good(), good()]).some((e) => e.rule === "VAL001"));
  assert.ok(rules({ ...good(), room: "garage" }).includes("VAL002"));
  assert.ok(rules({ ...good(), priority: "urgent" }).includes("VAL003"));
  assert.ok(rules({ ...good(), effort: "cheap" }).includes("VAL003"));
  assert.ok(rules({ ...good(), topic: "mood" }).includes("VAL003"));
  assert.ok(rules({ ...good(), text: "Grab bar here." }).includes("VAL004"));
  assert.ok(rules({ ...good(), fix: "  " }).includes("VAL005"));
  assert.ok(rules({ ...good(), fix: Array(26).fill("word").join(" ") }).includes("VAL005"));
  assert.ok(rules({ ...good(), source: "" }).includes("VAL006"));
});

test("data: IDs follow ROOM-NN and match the room", () => {
  items.forEach((i) => assert.match(i.id, /^[A-Z]+-\d{2}$/, i.id));
  assert.ok(rules({ ...good(), id: "bath3" }).includes("VAL001"));
  assert.ok(rules({ ...good(), id: "KIT-03" }).includes("VAL001"));
});

test("data: required safety topics are present by ID and topic", () => {
  const need = [
    ["HOME-01", "fire", /smoke alarm.*every level.*bedrooms/i],
    ["HOME-02", "fire", /test each smoke alarm every month/i],
    ["HOME-03", "fire", /replace-by date.*10 years/i],
    ["HOME-04", "co", /carbon monoxide alarm near the bedrooms/i],
    ["LAUN-02", "scald", /120 F or lower/i],
    ["BED-02", "lighting", /night lights/i],
    ["LIV-01", "falls", /throw rugs/i],
    ["STAIR-01", "falls", /handrails on both sides/i],
    ["BED-01", "security", /phone within reach of the bed/i],
    ["HOME-06", "medication", /list of your medicines.*pharmacist/i],
    ["HOME-05", "security", /emergency numbers/i],
    ["HOME-07", "security", /power outage.*powered medical device/i],
    ["HOME-08", "fire", /exits clear/i]
  ];
  need.forEach(([id, topic, re]) => {
    assert.ok(byId[id], id + " missing");
    assert.strictEqual(byId[id].topic, topic, id);
    assert.match(byId[id].text, re, id);
  });
});

test("data: every professional item says whom to ask and gives no DIY step", () => {
  const whom = /(licensed electrician|qualified contractor|gas utility|qualified installer|licensed plumber|licensed technician|fire department)/i;
  const pro = items.filter((i) => i.effort === "professional");
  assert.ok(pro.length >= 8);
  pro.forEach((i) => {
    assert.match(i.fix, /^Ask\b/, i.id + " fix must start with Ask");
    assert.match(i.fix, whom, i.id);
    assert.match(i.task, /^Ask\b/, i.id + " task must start with Ask");
  });
  // Gas, wiring, and structure topics must be professional.
  const risky = /(\bgas\b|hard-?wired|handrail|\brails?\b|grab bar|water heater|furnace|outlet|switches|thresholds|treads)/i;
  items.filter((i) => risky.test(i.text + " " + i.task)).forEach((i) => {
    assert.strictEqual(i.effort, "professional", i.id);
  });
  ["BATH-03", "STAIR-01", "ENTRY-03", "HOME-01", "HOME-03", "KIT-06", "LAUN-06", "LAUN-02"].forEach((id) =>
    assert.strictEqual(byId[id].effort, "professional", id));
});

test("data: no fix says wire it, cut, or remove the gas", () => {
  items.forEach((i) => {
    assert.doesNotMatch(i.fix, /wire it|cut|remove the gas/i, i.id);
    assert.doesNotMatch(i.task, /wire it|cut|remove the gas/i, i.id);
  });
});

test("data: src/items.js matches data/items.json", () => {
  const out = spawnSync(process.execPath, [path.join(root, "scripts", "build-data.js"), "--check"]);
  assert.strictEqual(out.status, 0, String(out.stderr));
  const json = JSON.parse(fs.readFileSync(path.join(root, "data", "items.json"), "utf8"));
  assert.deepStrictEqual(items, json);
});

// ---- Action list ----
const one = (id, a) => C.actionList(items, { [id]: a }).map((r) => r.id);

test("list: no is listed", () => assert.deepStrictEqual(one("LIV-01", "no"), ["LIV-01"]));

test("list: unsure is listed as Check this", () => {
  const rows = C.actionList(items, { "LIV-01": "unsure" });
  assert.strictEqual(rows.length, 1);
  assert.strictEqual(rows[0].status, "Check this");
});

test("list: yes, na, and blank are not listed", () => {
  assert.deepStrictEqual(one("LIV-01", "yes"), []);
  assert.deepStrictEqual(one("LIV-01", "na"), []);
  assert.deepStrictEqual(C.actionList(items, {}), []);
});

test("list: order is high, medium, low", () => {
  const rows = C.actionList(items, { "ENTRY-08": "no", "KIT-01": "no", "LIV-01": "no" });
  assert.deepStrictEqual(rows.map((r) => r.priority), ["high", "medium", "low"]);
});

test("list: effort breaks a priority tie (free, low-cost, professional)", () => {
  // All three are high priority.
  const rows = C.actionList(items, { "BATH-03": "no", "BATH-01": "no", "LIV-01": "no" });
  assert.deepStrictEqual(rows.map((r) => r.effort), ["free", "low-cost", "professional"]);
});

test("list: room order then ID, and the sort is stable", () => {
  const sub = [
    { ...byId["HOME-02"], id: "HOME-02" },
    { ...byId["LIV-02"] },
    { ...byId["LIV-01"] }
  ];
  const rows = C.actionList(sub, { "HOME-02": "no", "LIV-02": "no", "LIV-01": "no" });
  assert.deepStrictEqual(rows.map((r) => r.id), ["LIV-01", "LIV-02", "HOME-02"]);
  const again = C.actionList(sub.slice().reverse(), { "HOME-02": "no", "LIV-02": "no", "LIV-01": "no" });
  assert.deepStrictEqual(again.map((r) => r.id), rows.map((r) => r.id));
});

test("list: the sample gives 12 rows in the stated order", () => {
  const { answers } = sample();
  const rows = C.actionList(items, answers);
  assert.deepStrictEqual(rows.map((r) => r.id), [
    "LIV-01", "HOME-02", "BATH-03", "STAIR-01", "LAUN-02",
    "ENTRY-07", "KIT-01", "HOME-06", "BATH-06", "BED-03",
    "ENTRY-08", "KIT-03"
  ]);
  assert.strictEqual(rows[0].priority, "high");
  assert.strictEqual(rows[0].effort, "free");
});

test("list: row has room, task, fix, effort tag, and source; professional says Ask a qualified person", () => {
  const [r] = C.actionList(items, { "BATH-03": "no" });
  assert.strictEqual(r.roomLabel, "Bathroom");
  assert.ok(r.task && r.fix && r.source);
  assert.strictEqual(r.effortTag, "Ask a qualified person");
  assert.strictEqual(r.askQualified, true);
  const [f] = C.actionList(items, { "LIV-01": "no" });
  assert.strictEqual(f.effortTag, "Free fix");
});

test("sample: counts match the plan (40 answered, 9 no, 3 unsure, 6 na)", () => {
  const { answers, ignored } = sample();
  assert.strictEqual(ignored, 0);
  const v = Object.values(answers);
  const n = (x) => v.filter((a) => a === x).length;
  assert.strictEqual(v.length, 40);
  assert.strictEqual(n("no"), 9);
  assert.strictEqual(n("unsure"), 3);
  assert.strictEqual(n("na"), 6);
  assert.strictEqual(n("yes"), 22);
  const no = Object.keys(answers).filter((k) => answers[k] === "no").map((k) => byId[k].priority);
  assert.deepStrictEqual(["high", "medium", "low"].map((p) => no.filter((x) => x === p).length), [3, 4, 2]);
});

// ---- Progress ----
test("progress: room percent", () => {
  const p = C.progress(items, { "KIT-01": "yes", "KIT-02": "no" });
  assert.strictEqual(p.rooms.kitchen.answered, 2);
  assert.strictEqual(p.rooms.kitchen.percent, 25);
  assert.strictEqual(p.rooms.kitchen.text, "25%");
});

test("progress: na is excluded from the base and from answered", () => {
  const p = C.progress(items, { "KIT-01": "yes", "KIT-02": "na" });
  assert.strictEqual(p.rooms.kitchen.applicable, 7);
  assert.strictEqual(p.rooms.kitchen.answered, 1);
  assert.strictEqual(p.rooms.kitchen.percent, 14);
});

test("progress: a room with zero applicable items shows n/a", () => {
  const sub = items.filter((i) => i.room === "kitchen");
  const ans = {};
  sub.forEach((i) => (ans[i.id] = "na"));
  const p = C.progress(sub, ans);
  assert.strictEqual(p.rooms.kitchen.text, "n/a");
  assert.strictEqual(p.rooms.kitchen.percent, null);
});

test("progress: overall and the sample values", () => {
  const { answers } = sample();
  const p = C.progress(items, answers);
  assert.strictEqual(p.overall.total, items.length);
  assert.strictEqual(p.overall.answered, 34);
  assert.strictEqual(p.overall.applicable, items.length - 6);
  assert.strictEqual(p.overall.percent, Math.round((34 / (items.length - 6)) * 100));
  assert.strictEqual(p.rooms.kitchen.text, "100%");
  assert.strictEqual(p.rooms.bathroom.text, "71%");
});

// ---- Import / export ----
test("io: round trip", () => {
  const { answers } = sample();
  const out = C.importAnswers(C.exportAnswers(answers, "2026-03-01"), items);
  assert.deepStrictEqual(out.answers, answers);
  assert.strictEqual(out.ignored, 0);
});

test("io: unknown ID is ignored and counted", () => {
  const json = JSON.stringify({ schema: 1, saved: "2026-03-01", answers: { "ZZZ-99": "yes", "KIT-01": "no" } });
  const r = C.importAnswers(json, items);
  assert.deepStrictEqual(r.answers, { "KIT-01": "no" });
  assert.strictEqual(r.ignored, 1);
});

test("io: bad value is ignored and counted", () => {
  const json = JSON.stringify({ schema: 1, saved: "2026-03-01", answers: { "KIT-01": "maybe", "KIT-02": "yes" } });
  const r = C.importAnswers(json, items);
  assert.deepStrictEqual(r.answers, { "KIT-02": "yes" });
  assert.strictEqual(r.ignored, 1);
});

test("io: wrong schema and bad files are rejected with a message", () => {
  const r = C.importAnswers(JSON.stringify({ schema: 2, answers: {} }), items);
  assert.match(r.error, /schema/);
  assert.deepStrictEqual(r.answers, {});
  assert.ok(C.importAnswers("not json", items).error);
  assert.ok(C.importAnswers("[]", items).error);
  assert.ok(C.importAnswers(JSON.stringify({ schema: 1 }), items).error);
});

test("io: saved file has only schema, saved, and answers", () => {
  const data = JSON.parse(C.exportAnswers({ "KIT-01": "yes", "ZZZ-1": "bogus" }, "2026-03-01"));
  assert.deepStrictEqual(Object.keys(data).sort(), ["answers", "saved", "schema"]);
  assert.strictEqual(data.schema, 1);
  assert.deepStrictEqual(data.answers, { "KIT-01": "yes" });
  assert.deepStrictEqual(Object.keys(JSON.parse(fs.readFileSync(path.join(root, "sample", "answers.json"), "utf8"))).sort(), ["answers", "saved", "schema"]);
});

// ---- Print ----
test("print: html includes the notice", () => {
  const html = C.printHtml(C.actionList(items, { "LIV-01": "no" }));
  assert.ok(html.includes(C.NOTICE));
  assert.ok(html.includes('id="notice"'));
  assert.ok(C.printHtml([]).includes(C.NOTICE));
});

test("print: escapes < and other markup in text", () => {
  const evil = [{ roomLabel: "<b>Room</b>", task: "<script>alert(1)</script>", fix: "a < b & \"c\"", priority: "high",
    effortTag: "Free fix", status: "", source: "<i>src</i>" }];
  const html = C.printHtml(evil);
  assert.ok(!html.includes("<script>alert"));
  assert.ok(html.includes("&lt;script&gt;"));
  assert.ok(html.includes("a &lt; b &amp; &quot;c&quot;"));
});

// ---- Page and demo ----
test("page: index.html has no http in src or href", () => {
  const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
  assert.doesNotMatch(html, /(src|href)\s*=\s*["'][^"']*http/i);
  assert.doesNotMatch(html, /https?:\/\//);
});

test("page: the notice has id notice and the fixed text", () => {
  const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
  const m = /<p id="notice">([^<]*)<\/p>/.exec(html);
  assert.ok(m, "no #notice element");
  assert.strictEqual(m[1], C.NOTICE);
});

test("page: src and index.html make no network calls", () => {
  const files = ["index.html", "src/checklist.js", "src/app.js", "src/items.js"];
  files.forEach((f) => {
    const t = fs.readFileSync(path.join(root, f), "utf8");
    assert.doesNotMatch(t, /fetch\(|XMLHttpRequest|http:\/\/|https:\/\//, f);
  });
});

test("demo: exits 0 and prints 12 rows and the notice last", () => {
  const out = execFileSync(process.execPath, [path.join(root, "demo.js")], { encoding: "utf8" });
  const lines = out.trim().split(/\r?\n/);
  assert.strictEqual(lines[0], "Action list from sample/answers.json (12 items)");
  assert.match(lines[1], /^1\. \[high \| free\] Living areas: Remove loose throw rugs or fix them down\. \(source: /);
  assert.strictEqual(lines.length, 12 + 3);
  assert.match(lines[13], /^Progress: entry 86%, living 86%, kitchen 100%, bathroom 71%/);
  assert.strictEqual(lines[lines.length - 1], C.NOTICE);
});
