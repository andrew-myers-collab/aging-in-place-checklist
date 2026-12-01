"use strict";
// Page code. Builds the UI from window.Checklist. No network calls.
(function () {
  var C = window.Checklist;
  var items = C.loadItems();
  var answers = {};
  var current = C.ROOMS[0].key;
  var KEY = "aip-checklist-answers";

  function $(id) { return document.getElementById(id); }
  function el(tag, text, cls) {
    var e = document.createElement(tag);
    if (text !== undefined) e.textContent = text;
    if (cls) e.className = cls;
    return e;
  }
  function say(m) { $("msg").textContent = m; }

  // Browser storage is optional. The page works without it.
  function store() {
    try { localStorage.setItem(KEY, C.exportAnswers(answers)); } catch (e) { /* ignore */ }
  }
  function restore() {
    try {
      var raw = localStorage.getItem(KEY);
      if (raw) answers = C.importAnswers(raw, items).answers;
    } catch (e) { /* ignore */ }
  }

  var WHY = {
    falls: "Falls are a common cause of injury at home. Small changes lower the chance of a trip or slip.",
    fire: "Fire safety steps give you more time to get out and help to arrive.",
    co: "Carbon monoxide has no smell or color. An alarm and regular checks of fuel-burning appliances help to keep you aware of it.",
    medication: "A current list helps you and your pharmacist talk about your medicines.",
    lighting: "Good light helps you see steps, cords, and edges before you reach them.",
    access: "Easy access helps you move around, and helps others find and reach you.",
    scald: "Very hot tap water can burn skin in seconds. A lower setting reduces the risk.",
    security: "Being able to call for help and let a helper in makes a difference in an emergency."
  };

  function renderTabs() {
    var tabs = $("tabs");
    tabs.textContent = "";
    var p = C.progress(items, answers);
    C.ROOMS.forEach(function (r) {
      var b = el("button", r.label + " " + p.rooms[r.key].text);
      b.type = "button";
      b.setAttribute("role", "tab");
      b.setAttribute("aria-selected", r.key === current ? "true" : "false");
      b.onclick = function () { current = r.key; render(); };
      tabs.appendChild(b);
    });
  }

  function renderRoom() {
    var box = $("rooms");
    box.textContent = "";
    items.filter(function (it) { return it.room === current; }).forEach(function (it) {
      var d = el("div", undefined, "item");
      d.appendChild(el("p", it.text));
      var ch = el("div", undefined, "choices");
      [["yes", "Yes"], ["no", "No"], ["unsure", "Not sure"], ["na", "N/A"]].forEach(function (c) {
        var l = el("label");
        var i = document.createElement("input");
        i.type = "radio";
        i.name = it.id;
        i.value = c[0];
        i.checked = answers[it.id] === c[0];
        i.onchange = function () { answers[it.id] = c[0]; store(); renderTabs(); renderSummary(); };
        l.appendChild(i);
        l.appendChild(document.createTextNode(" " + c[1]));
        ch.appendChild(l);
      });
      d.appendChild(ch);
      var det = el("details");
      det.appendChild(el("summary", "Why it matters"));
      det.appendChild(el("div", WHY[it.topic] + " Source: " + it.source + "."));
      d.appendChild(det);
      box.appendChild(d);
    });
  }

  function renderSummary() {
    var n = { yes: 0, no: 0, unsure: 0, na: 0, blank: 0 };
    items.forEach(function (it) { n[answers[it.id] || "blank"]++; });
    var p = C.progress(items, answers);
    $("counts").textContent = "Yes " + n.yes + ", No " + n.no + ", Not sure " + n.unsure +
      ", N/A " + n.na + ", Not answered " + n.blank + ". Answered: " + p.overall.text + ".";
    var list = C.actionList(items, answers);
    var box = $("actions");
    box.textContent = "";
    if (!list.length) { box.appendChild(el("p", "No actions yet. Items answered No or Not sure appear here.")); return; }
    var ol = el("ol");
    list.forEach(function (r) {
      var li = el("li");
      li.appendChild(el("strong", r.task));
      li.appendChild(el("span", r.priority, "tag"));
      li.appendChild(el("span", r.effortTag, "tag"));
      if (r.status) li.appendChild(el("span", r.status, "tag"));
      li.appendChild(el("div", r.roomLabel + ". " + r.fix));
      li.appendChild(el("div", "Source: " + r.source));
      ol.appendChild(li);
    });
    box.appendChild(ol);
  }

  function render() { renderTabs(); renderRoom(); renderSummary(); }

  $("print").onclick = function () {
    var f = document.createElement("iframe");
    f.style.cssText = "position:fixed;width:0;height:0;border:0";
    f.srcdoc = C.printHtml(C.actionList(items, answers));
    f.onload = function () {
      try { f.contentWindow.focus(); f.contentWindow.print(); } catch (e) { window.print(); }
    };
    document.body.appendChild(f);
  };
  $("save").onclick = function () {
    var blob = new Blob([C.exportAnswers(answers)], { type: "application/json" });
    var a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "home-safety-answers.json";
    document.body.appendChild(a);
    a.click();
    a.remove();
    say("Answers saved to a file in your downloads.");
  };
  $("loadBtn").onclick = function () { $("load").click(); };
  $("load").onchange = function (ev) {
    var file = ev.target.files[0];
    if (!file) return;
    var rd = new FileReader();
    rd.onload = function () {
      var r = C.importAnswers(String(rd.result), items);
      if (r.error) { say(r.error); return; }
      answers = r.answers;
      store();
      render();
      say("Loaded " + Object.keys(answers).length + " answers. Ignored " + r.ignored + ".");
    };
    rd.readAsText(file);
    ev.target.value = "";
  };
  $("clear").onclick = function () {
    if (!window.confirm("Clear all answers on this page?")) return;
    answers = {};
    store();
    render();
    say("All answers cleared.");
  };

  restore();
  render();
})();
