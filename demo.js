"use strict";
// Print the action list for the sample answers.
const fs = require("fs");
const path = require("path");
const C = require("./src/checklist.js");

const items = C.loadItems();
const file = path.join(__dirname, "sample", "answers.json");
const { answers, error } = C.importAnswers(fs.readFileSync(file, "utf8"), items);
if (error) {
  console.error(error);
  process.exit(1);
}

const list = C.actionList(items, answers);
console.log(`Action list from sample/answers.json (${list.length} items)`);
list.forEach((r, i) => {
  const tag = r.askQualified ? " Ask a qualified person." : "";
  const chk = r.status ? ` [${r.status}]` : "";
  console.log(`${i + 1}. [${r.priority} | ${r.effort}] ${r.roomLabel}: ${r.task}${tag}${chk} (source: ${r.source})`);
});

const p = C.progress(items, answers);
console.log(
  "Progress: " +
    C.ROOMS.map((r) => `${r.short} ${p.rooms[r.key].text}`).join(", ") +
    `, overall ${p.overall.text}`
);
console.log(C.NOTICE);
