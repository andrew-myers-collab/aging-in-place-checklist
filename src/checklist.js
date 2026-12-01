"use strict";
// Checklist logic. UMD: module.exports in Node, window.Checklist in the page.
(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory(function () { return require("./items.js"); });
  } else {
    root.Checklist = factory(function () { return root.CHECKLIST_ITEMS; });
  }
})(typeof window !== "undefined" ? window : globalThis, function (getItems) {
  var NOTICE =
    "This checklist is a general safety aid. It is not medical advice and does not replace a visit by a health professional, a licensed contractor, or your fire department. If you have fallen or feel unsafe, tell your doctor.";

  // Fixed room list. The order here is the room order used for sorting.
  var ROOMS = [
    { key: "entry", label: "Entry and outside", short: "entry" },
    { key: "living", label: "Living areas", short: "living" },
    { key: "kitchen", label: "Kitchen", short: "kitchen" },
    { key: "bathroom", label: "Bathroom", short: "bathroom" },
    { key: "bedroom", label: "Bedroom", short: "bedroom" },
    { key: "stairs", label: "Stairs and halls", short: "stairs" },
    { key: "laundry", label: "Laundry and utility", short: "laundry" },
    { key: "whole", label: "Whole home", short: "whole" }
  ];
  var ROOM_PREFIX = {
    entry: "ENTRY", living: "LIV", kitchen: "KIT", bathroom: "BATH",
    bedroom: "BED", stairs: "STAIR", laundry: "LAUN", whole: "HOME"
  };
  var PRIORITIES = ["high", "medium", "low"];
  var EFFORTS = ["free", "low-cost", "professional"];
  var TOPICS = ["falls", "fire", "co", "medication", "lighting", "access", "scald", "security"];
  var ANSWERS = ["yes", "no", "unsure", "na"];
  var EFFORT_TAG = { free: "Free fix", "low-cost": "Low cost", professional: "Ask a qualified person" };

  function roomIndex(key) {
    for (var i = 0; i < ROOMS.length; i++) if (ROOMS[i].key === key) return i;
    return ROOMS.length;
  }
  function roomLabel(key) {
    var i = roomIndex(key);
    return i < ROOMS.length ? ROOMS[i].label : key;
  }
  function has(list, v) { return list.indexOf(v) !== -1; }
  function words(s) { return String(s).trim().split(/\s+/).filter(Boolean).length; }
  function isObject(o) { return o !== null && typeof o === "object" && !Array.isArray(o); }

  function loadItems() { return getItems().slice(); }

  // Returns a list of {rule, id, message}. An empty list means the items are valid.
  function validateItems(items) {
    var errors = [];
    var seen = {};
    function add(rule, it, message) { errors.push({ rule: rule, id: it && it.id, message: message }); }
    items.forEach(function (it) {
      if (seen[it.id]) add("VAL001", it, "duplicate item ID " + it.id);
      seen[it.id] = true;
      var m = /^([A-Z]+)-(\d{2})$/.exec(it.id || "");
      if (!m || ROOM_PREFIX[it.room] !== m[1]) add("VAL001", it, "ID must look like ROOM-NN and match the room");
      if (!ROOM_PREFIX[it.room]) add("VAL002", it, "room not in the fixed list: " + it.room);
      if (!has(PRIORITIES, it.priority)) add("VAL003", it, "bad priority: " + it.priority);
      if (!has(EFFORTS, it.effort)) add("VAL003", it, "bad effort: " + it.effort);
      if (!has(TOPICS, it.topic)) add("VAL003", it, "bad topic: " + it.topic);
      if (typeof it.text !== "string" || it.text.trim().slice(-1) !== "?") add("VAL004", it, "text must end in ?");
      if (typeof it.fix !== "string" || !it.fix.trim()) add("VAL005", it, "fix is empty");
      else if (words(it.fix) > 25) add("VAL005", it, "fix has more than 25 words");
      if (typeof it.source !== "string" || !it.source.trim()) add("VAL006", it, "source is empty");
      // Extra rules for the task text shown in the list.
      if (typeof it.task !== "string" || !it.task.trim()) add("VAL007", it, "task is empty");
      else if (it.effort === "professional" && !/^Ask\b/.test(it.task)) add("VAL008", it, "professional task must start with Ask");
    });
    return errors;
  }

  // Build the ordered action list. opts.room limits the list to one room key.
  function actionList(items, answers, opts) {
    opts = opts || {};
    answers = answers || {};
    var rows = [];
    items.forEach(function (it, idx) {
      var a = answers[it.id];
      if (a !== "no" && a !== "unsure") return;
      if (opts.room && it.room !== opts.room) return;
      rows.push({
        id: it.id,
        room: it.room,
        roomLabel: roomLabel(it.room),
        task: it.task,
        fix: it.fix,
        priority: it.priority,
        effort: it.effort,
        effortTag: EFFORT_TAG[it.effort],
        askQualified: it.effort === "professional",
        source: it.source,
        answer: a,
        status: a === "unsure" ? "Check this" : "",
        _idx: idx
      });
    });
    rows.sort(function (x, y) {
      return PRIORITIES.indexOf(x.priority) - PRIORITIES.indexOf(y.priority) ||
        EFFORTS.indexOf(x.effort) - EFFORTS.indexOf(y.effort) ||
        roomIndex(x.room) - roomIndex(y.room) ||
        (x.id < y.id ? -1 : x.id > y.id ? 1 : 0) ||
        x._idx - y._idx; // keeps the sort stable
    });
    rows.forEach(function (r) { delete r._idx; });
    return rows;
  }

  function stat(list, answers) {
    var s = { total: list.length, na: 0, answered: 0 };
    list.forEach(function (it) {
      var a = answers[it.id];
      if (a === "na") s.na++;
      else if (a === "yes" || a === "no" || a === "unsure") s.answered++;
    });
    s.applicable = s.total - s.na;
    s.percent = s.applicable > 0 ? Math.round((s.answered / s.applicable) * 100) : null;
    s.text = s.percent === null ? "n/a" : s.percent + "%";
    return s;
  }

  // Progress per room and overall: answered / (total - na).
  function progress(items, answers) {
    answers = answers || {};
    var rooms = {};
    ROOMS.forEach(function (r) {
      rooms[r.key] = stat(items.filter(function (it) { return it.room === r.key; }), answers);
    });
    return { rooms: rooms, overall: stat(items, answers) };
  }

  function today() { return new Date().toISOString().slice(0, 10); }

  // The saved file holds only schema, saved, and answers.
  function exportAnswers(answers, day) {
    var clean = {};
    Object.keys(answers || {}).sort().forEach(function (k) {
      if (has(ANSWERS, answers[k])) clean[k] = answers[k];
    });
    return JSON.stringify({ schema: 1, saved: day || today(), answers: clean }, null, 2) + "\n";
  }

  // Never throws. Returns {answers, ignored} or {answers:{}, ignored:0, error}.
  function importAnswers(json, items) {
    var data = json;
    if (typeof json === "string") {
      try { data = JSON.parse(json); } catch (e) {
        return { answers: {}, ignored: 0, error: "This file is not valid JSON." };
      }
    }
    if (!isObject(data)) return { answers: {}, ignored: 0, error: "This file is not a saved checklist." };
    if (data.schema !== 1) {
      return { answers: {}, ignored: 0, error: "This file has an unsupported schema (expected 1)." };
    }
    if (!isObject(data.answers)) return { answers: {}, ignored: 0, error: "This file has no answers." };
    var known = {};
    items.forEach(function (it) { known[it.id] = true; });
    var answers = {};
    var ignored = 0;
    Object.keys(data.answers).forEach(function (id) {
      var v = data.answers[id];
      if (known[id] === true && has(ANSWERS, v)) answers[id] = v;
      else ignored++;
    });
    return { answers: answers, ignored: ignored };
  }

  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  // A full HTML page for printing the action list. Text is escaped.
  function printHtml(list) {
    var body = list.length === 0
      ? "<p>No actions. Nothing was answered No or Not sure.</p>"
      : "<ol>" + list.map(function (r) {
        return "<li><p><strong>" + esc(r.task) + "</strong></p>" +
          "<p>" + esc(r.priority) + " priority | " + esc(r.roomLabel) + " | <em>" + esc(r.effortTag) + "</em>" +
          (r.status ? " | " + esc(r.status) : "") + "</p>" +
          "<p>" + esc(r.fix) + "</p>" +
          "<p class=\"src\">Source: " + esc(r.source) + "</p></li>";
      }).join("") + "</ol>";
    return "<!doctype html><html lang=\"en\"><head><meta charset=\"utf-8\"><title>Home safety action list</title>" +
      "<style>body{font:14pt/1.4 Georgia,serif;margin:1.5cm;color:#000}" +
      "#notice{border:2px solid #000;padding:.5em 1em;margin-bottom:1em}" +
      "li{margin-bottom:.8em;break-inside:avoid}p{margin:.2em 0}.src{font-size:11pt}</style></head><body>" +
      "<h1>Home safety action list</h1>" +
      "<p id=\"notice\">" + esc(NOTICE) + "</p>" + body + "</body></html>";
  }

  return {
    NOTICE: NOTICE, ROOMS: ROOMS, PRIORITIES: PRIORITIES, EFFORTS: EFFORTS, TOPICS: TOPICS, ANSWERS: ANSWERS,
    loadItems: loadItems, validateItems: validateItems, actionList: actionList, progress: progress,
    exportAnswers: exportAnswers, importAnswers: importAnswers, printHtml: printHtml
  };
});
