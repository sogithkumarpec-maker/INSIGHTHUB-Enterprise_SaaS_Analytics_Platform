const screens = document.querySelectorAll(".screen");
function show(id) {
  if (!document.getElementById(id)) id = "login";
  screens.forEach(function (s) { s.classList.toggle("on", s.id === id); s.classList.remove("nav-open"); });
  document.title = "InsightHub | " + document.getElementById(id).dataset.title;
  window.scrollTo(0, 0);
}
window.addEventListener("hashchange", function () { show(location.hash.slice(1)); });
function go(id) { show(id); try { if (location.hash !== "#" + id) history.pushState(null, "", "#" + id); } catch (e) {} }
window.addEventListener("popstate", function () { show(location.hash.slice(1)); });
document.addEventListener("click", function (e) {
  const link = e.target.closest("[data-go]");
  if (link) { go(link.dataset.go); return; }
  const screen = e.target.closest(".screen");
  if (!screen) return;
  if (e.target.closest(".menu")) screen.classList.toggle("nav-open");
  else if (!e.target.closest(".side")) screen.classList.remove("nav-open");
});
document.addEventListener("keydown", function (e) {
  if (e.key === "Enter" && e.target.dataset && e.target.dataset.go) go(e.target.dataset.go);
});

show(location.hash.slice(1));

/* ---------- interactions (front end only, nothing is sent anywhere) ---------- */
(function () {
"use strict";
const $ = (s, r) => (r || document).querySelector(s);
const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
const make = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };
const words = e => e.textContent.replace(/\s+/g, " ").trim();
const leaves = r => $$(".t>span", r);
const active = () => $(".screen.on");

/* roles: who may open which screen (first one is the home page).
   Front-end demo only: anyone who reads this file can see these passwords. */
const ACCOUNTS = {
  admin:   { label: "Admin",   email: "elena.rostova@insighthub.io", password: "Admin@123",
             screens: ["overview", "revenue", "customer", "operations", "reports", "users", "builder", "manager", "analyst"] },
  manager: { label: "Manager", email: "marcus.vance@insighthub.io",  password: "Manager@123", screens: ["manager"] },
  analyst: { label: "Analyst", email: "priya.nair@insighthub.io",    password: "Analyst@123", screens: ["analyst"] }
};
let role = null, picked = null;
try { const r = sessionStorage.getItem("ih-role"); if (ACCOUNTS[r]) role = r; } catch (e) {}
const allowed = id => id === "login" || (!!role && ACCOUNTS[role].screens.includes(id));
function setRole(r) {
  role = r;
  try { if (r) sessionStorage.setItem("ih-role", r); else sessionStorage.removeItem("ih-role"); } catch (e) {}
  $$(".screen.app [data-go]").forEach(l => l.classList.toggle("gone", !!role && l.dataset.go !== "login" && !allowed(l.dataset.go)));
}
const openScreen = window.show;
window.show = function (id) {
  if (!document.getElementById(id)) id = "login";
  if (!allowed(id)) {
    const home = role ? ACCOUNTS[role].screens[0] : "login";
    if (role) toast("Your role cannot open that page"); else if (id !== home) toast("Please sign in first");
    id = home;
    try { history.replaceState(null, "", "#" + id); } catch (e) {}
  }
  if (id === "login") { setRole(null); picked = null; $$("#login .chosen").forEach(b => b.classList.remove("chosen")); }
  openScreen(id);
};

/* toast, popup menu, dialog */
const toasts = document.body.appendChild(make("div", "toasts"));
toasts.setAttribute("role", "status");
function toast(text) {
  toasts.textContent = "";
  const t = toasts.appendChild(make("div", "toast", text));
  setTimeout(() => t.remove(), 2600);
}
let pop = null;
function closePop() { if (pop) { pop.remove(); pop = null; } }
function menu(anchor, items) {
  const same = pop && pop.anchor === anchor;
  closePop();
  if (same) return;
  pop = document.body.appendChild(make("div", "pop"));
  pop.anchor = anchor;
  items.forEach(([label, fn]) => {
    const b = pop.appendChild(make("button", "", label));
    b.type = "button";
    b.onclick = e => { e.stopPropagation(); closePop(); if (fn) fn(label); };
  });
  const r = anchor.getBoundingClientRect(), w = pop.offsetWidth, h = pop.offsetHeight;
  pop.style.left = Math.max(8, Math.min(r.left, innerWidth - w - 8)) + "px";
  pop.style.top = (r.bottom + h + 8 > innerHeight && r.top > h + 8 ? r.top - h - 6 : r.bottom + 6) + "px";
}
function dialog(title, fields, okText, onOk, note) {
  const back = document.body.appendChild(make("div", "overlay"));
  const box = back.appendChild(make("form", "dialog"));
  box.setAttribute("role", "dialog");
  box.appendChild(make("h2", "", title));
  if (note) box.appendChild(make("p", "", note));
  fields.forEach(f => {
    const l = box.appendChild(make("label", "", f.label));
    const i = l.appendChild(make(f.options ? "select" : "input"));
    if (f.options) f.options.forEach(o => i.appendChild(make("option", "", o))); else i.type = f.type || "text";
    i.name = f.name; i.required = true; if (f.value) i.value = f.value;
  });
  const row = box.appendChild(make("div", "row"));
  const cancel = row.appendChild(make("button", "", "Cancel"));
  cancel.type = "button";
  row.appendChild(make("button", "", okText)).type = "submit";
  const close = () => back.remove();
  cancel.onclick = close;
  back.addEventListener("click", e => { e.stopPropagation(); if (e.target === back) close(); });
  box.onsubmit = e => { e.preventDefault(); const v = Object.fromEntries(new FormData(box)); close(); onOk(v); };
  ($("input,select", box) || row.lastChild).focus();
}
function download(name, rows) {
  const csv = rows.map(r => r.map(c => '"' + String(c).replace(/"/g, '""') + '"').join(",")).join("\r\n");
  const a = make("a");
  a.href = URL.createObjectURL(new Blob(["\ufeff" + csv], { type: "text/csv" }));
  a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  toast("Downloaded " + name);
}
function screenRows(screen) {
  const table = $('[data-n^="Table"]', screen);
  if (table) return $$('[data-n*="Row"]', table).filter(r => !r.classList.contains("gone"))
    .map(r => Array.from(r.children).map(words).filter(t => t !== "Edit Remove" && t !== "EditRemove" && t !== "Actions"));
  return [["Text"]].concat(leaves($(".main", screen) || screen).filter(s => !s.style.font && words(s).length > 1).map(s => [words(s)]));
}

/* entrance animations */
function prepare(screen) {
  let n = 0;
  $$(".main .card", screen).forEach(c => { c.classList.add("anim"); c.style.setProperty("--d", Math.min(n++ * 60, 600) + "ms"); });
}
function decorate() {
  $$(".screen.app").forEach(screen => {
    prepare(screen);
    let bar = 0, dot = 0;
    $$(".main div:not(.t)", screen).forEach(e => {
      if (e.children.length || e.offsetParent === null) return;
      const w = e.offsetWidth, h = e.offsetHeight, s = getComputedStyle(e);
      const painted = s.backgroundImage !== "none" || s.backgroundColor !== "rgba(0, 0, 0, 0)";
      if (!painted) return;
      const card = e.closest(".card"), title = card ? words(card).slice(0, 60) : "";
      if (/Heatmap/.test(title) && w < 30 && h < 20) { e.classList.add("dot"); e.style.setProperty("--d", (dot++ * 9) + "ms"); }
      else if (/Acquisition|Progress Chart/.test(title) && w >= 16 && w <= 60 && h >= 16) { e.classList.add("grow"); e.style.setProperty("--d", (bar++ % 6) * 80 + "ms"); }
      else if (h <= 10 && w > 30) e.classList.add("fill");
    });
    $$('.main img', screen).forEach(i => {
      const b = i.parentElement, card = b.closest(".card");
      if (card && /Acquisition|Progress Chart/.test(words(card).slice(0, 60)) && b.offsetWidth >= 16 && b.offsetWidth <= 60 && b.offsetHeight >= 16) { b.classList.add("grow"); b.style.setProperty("--d", (bar++ % 6) * 80 + "ms"); }
    });
    $$('.main img', screen).forEach(i => { const b = i.parentElement; if (b.offsetWidth > 90 && b.offsetHeight > 20) b.classList.add("reveal"); });
  });
}
/* rows that Figma positions by hand overlap on narrow screens: let them flow instead */
$$('#builder .card[data-n^="Article - Widget"] div, #login div').forEach(e => {
  const kids = Array.from(e.children);
  const byHand = kids.length === 2 && kids.every(k => k.tagName === "DIV" && words(k));
  const row = byHand && (e.closest("#builder") || kids[1].matches('[data-n^="Link"]'));
  if (row) { e.dataset.flow = "1"; }
});
$$(".screen").forEach(s => { s.style.display = "flex"; });
$$("[data-flow]").forEach(e => { if (Array.from(e.children).every(k => getComputedStyle(k).position === "absolute")) e.classList.add("flow"); });
/* sizes can only be measured on a visible screen */
$$(".screen").forEach(s => { s.style.display = "flex"; });
decorate();
$$(".screen").forEach(s => { s.style.display = ""; });

function countUp(screen) {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  leaves(screen).forEach(s => {
    if (parseFloat(getComputedStyle(s).fontSize) < 18) return;
    const final = s.dataset.final || s.textContent;
    const m = final.match(/^([+$]*)([\d,]+(?:\.\d+)?)(.*)$/);
    if (!m) return;
    s.dataset.final = final;
    const target = parseFloat(m[2].replace(/,/g, "")), places = (m[2].split(".")[1] || "").length, start = performance.now();
    (function tick(now) {
      if (s.dataset.final !== final) return;
      const p = Math.min(Math.max((now - start) / 900, 0), 1), v = target * (1 - Math.pow(1 - p, 3));
      s.textContent = p === 1 ? final : m[1] + v.toLocaleString("en-US", { minimumFractionDigits: places, maximumFractionDigits: places }) + m[3];
      if (p < 1) requestAnimationFrame(tick);
    })(start);
  });
}
function replay(root) {
  $$(".reveal,.grow,.fill,.dot", root).forEach(e => { e.style.animation = "none"; void e.offsetWidth; e.style.animation = ""; });
}
let shown = null;
new MutationObserver(() => { const s = active(); if (s && s !== shown) { shown = s; closePop(); redraw(); countUp(s); } })
  .observe(document.body, { subtree: true, attributes: true, attributeFilter: ["class"] });
shown = active(); if (shown) countUp(shown);

/* segmented controls: move the highlighted style to the clicked option */
function segment(btn, quiet) {
  const group = Array.from(btn.parentElement.children).filter(c => c.matches('[data-n="Button"]'));
  const looks = e => [e.className, leaves(e).map(s => s.className)];
  const lit = g => { const s = getComputedStyle(g); return s.backgroundImage !== "none" || s.backgroundColor !== "rgba(0, 0, 0, 0)"; };
  const counts = {};
  group.forEach(g => { const k = g.className; counts[k] = (counts[k] || 0) + 1; });
  const current = group.length === 2 ? group.find(lit) : group.find(lit) || group.find(g => counts[g.className] === 1);
  if (!current || current === btn) return;
  const a = looks(current), b = looks(btn);
  [[btn, a], [current, b]].forEach(([el, l]) => { el.className = l[0]; leaves(el).forEach((s, i) => { s.className = l[1][i] || l[1][0]; }); });
  replay(active()); countUp(active());
  if (!quiet) applyView(words(btn));
}

/* ---------- filters: every choice redraws the chart and numbers it belongs to (sample data) ---------- */
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const REVENUE = [98, 104, 110, 117, 125, 133, 142, 161, 181, 201, 231.4, 248.5];
const EXPANSION = [22, 25, 28, 31, 35, 39, 43, 47, 51, 55, 58.9, 63];
const RANGES = {
  "1M": { labels: ["Week 1", "Week 2", "Week 3", "Week 4"], revenue: [233, 238, 243, 248.5], expansion: [59.5, 60.8, 62, 63], text: "last month" },
  "3M": { labels: MONTHS.slice(9), revenue: REVENUE.slice(9), expansion: EXPANSION.slice(9), text: "last 3 months" },
  "6M": { labels: MONTHS.slice(6), revenue: REVENUE.slice(6), expansion: EXPANSION.slice(6), text: "last 6 months" },
  "1Y": { labels: MONTHS, revenue: REVENUE, expansion: EXPANSION, text: "last 12 months" }
};
const ORGS = { "InsightHub Corp": 1, "InsightHub Labs": 0.38, "InsightHub Europe": 0.27 };
const TIERS = {
  "All Tiers":  { share: 1,    total: 248500, mrr: 42800, customers: 1284, growth: "+18.6%" },
  "Enterprise": { share: 0.52, total: 129220, mrr: 22256, customers: 318,  growth: "+21.4%" },
  "Mid-Market": { share: 0.30, total: 74550,  mrr: 12840, customers: 542,  growth: "+16.2%" }
};
const view = { range: "6M", tier: "All Tiers", org: "InsightHub Corp", yearly: false, type: "Area" };

function chart(host, labels, series, type) {
  if (!host) return;
  host.classList.add("custom");
  let box = $(":scope > .plot", host);
  if (!box) box = host.appendChild(make("div", "plot"));
  const W = host.clientWidth, H = host.clientHeight;
  if (!W || !H) return;
  const L = 48, R = 10, T = 8, B = 22, max = Math.max(...series.flatMap(s => s.values)) * 1.12;
  const bars = type === "Bar", n = labels.length;
  const x = i => bars ? L + (W - L - R) * (i + 0.5) / n : L + (W - L - R) * i / (n - 1);
  const y = v => T + (H - T - B) * (1 - v / max);
  const money = v => "$" + (v >= 1000 ? (v / 1000).toFixed(1) + "M" : Math.round(v) + "k");
  let svg = `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="Revenue chart">`;
  for (let g = 0; g <= 3; g++) {
    const v = max * g / 3;
    svg += `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" stroke="#2a3175" stroke-dasharray="3 4"/><text x="0" y="${y(v) + 3}">${money(v)}</text>`;
  }
  const step = Math.ceil(n * 44 / (W - L - R));
  labels.forEach((t, i) => { if (i % step === 0) svg += `<text x="${x(i)}" y="${H - 5}" text-anchor="${i === 0 && !bars ? "start" : i === n - 1 && !bars ? "end" : "middle"}">${t}</text>`; });
  series.forEach((s, k) => {
    if (bars) {
      const w = Math.min(28, (W - L - R) / n / (series.length + 1));
      s.values.forEach((v, i) => { svg += `<rect class="bar" x="${x(i) - w * series.length / 2 + k * w}" y="${y(v)}" width="${w - 2}" height="${y(0) - y(v)}" rx="3" fill="${s.color}"><title>${labels[i]}: ${money(v)}</title></rect>`; });
    } else {
      const line = s.values.map((v, i) => (i ? "L" : "M") + x(i) + " " + y(v)).join(" ");
      if (type === "Area" && k === 0) svg += `<path d="${line} L${x(n - 1)} ${y(0)} L${x(0)} ${y(0)} Z" fill="${s.color}" opacity=".16"/>`;
      svg += `<path d="${line}" fill="none" stroke="${s.color}" stroke-width="2" ${s.dash ? 'stroke-dasharray="4 4"' : ""}/>`;
      s.values.forEach((v, i) => { svg += `<circle cx="${x(i)}" cy="${y(v)}" r="3" fill="${s.color}"><title>${labels[i]}: ${money(v)}</title></circle>`; });
    }
  });
  box.innerHTML = svg + "</svg>";
}
const cardTitled = (screen, title) => $$(screen + " .card").find(c => words(c).includes(title));
function restore(host) { if (!host) return; host.classList.remove("custom"); const b = $(":scope > .plot", host); if (b) b.remove(); }
function setValue(s, text) { if (s) { s.textContent = text; s.dataset.final = text; } }
const bigValue = (screen, original) => leaves($(screen)).find(s => words(s) === original && parseFloat(getComputedStyle(s).fontSize) >= 18);
const kpi = { total: bigValue("#overview", "$248,500"), mrr: bigValue("#overview", "$42,800"), customers: bigValue("#overview", "1,284"), growth: bigValue("#overview", "+18.6%") };
const donut = leaves($("#overview")).find(s => words(s) === "$248.5k");

function drawOverview() {
  const tier = TIERS[view.tier], org = ORGS[view.org], f = tier.share * org, r = RANGES[view.range];
  const dollars = v => "$" + Math.round(v).toLocaleString("en-US");
  setValue(kpi.total, dollars(tier.total * org)); setValue(kpi.mrr, dollars(tier.mrr * org));
  setValue(kpi.customers, Math.round(tier.customers * org).toLocaleString("en-US")); setValue(kpi.growth, tier.growth);
  setValue(donut, "$" + (tier.total * org / 1000).toFixed(1) + "k");
  const card = cardTitled("#overview", "Interactive Revenue Analytics"), host = card && card.lastElementChild;
  if (view.range === "6M" && f === 1) restore(host);
  else chart(host, r.labels, [{ values: r.revenue.map(v => v * f), color: "#7c3aed" }, { values: r.expansion.map(v => v * f), color: "#ec4899" }], "Area");
}
function drawRevenue() {
  const card = cardTitled("#revenue", "Revenue Trajectory"), host = card && card.lastElementChild;
  if (!view.yearly) return restore(host);
  chart(host, ["2022", "2023", "2024", "2025", "2026"], [{ values: [640, 920, 1270, 1610, 1949], color: "#7c3aed" }, { values: [140, 230, 330, 430, 537], color: "#06b6d4" }], "Bar");
}
function drawWidget() {
  const card = $('#builder .card[data-n^="Article - Widget 1"]'), host = card && card.lastElementChild;
  if (view.type === "Area") return restore(host);
  chart(host, MONTHS.slice(6), [{ values: REVENUE.slice(6), color: "#7c3aed" }], view.type);
}
function highlight(screen, text) {
  const b = $$(screen + ' [data-n="Button"]').find(e => words(e) === text);
  if (b) segment(b, true);
}
function applyView(choice, anchor) {
  let message = choice + " selected";
  const dates = { "Nov 21 – Dec 20, 2026": "6M", "Last 7 days": "1M", "Last 90 days": "3M", "This year": "1Y" };
  if (RANGES[choice]) { view.range = choice; message = "Revenue chart: " + RANGES[choice].text; drawOverview(); }
  else if (dates[choice]) { view.range = dates[choice]; highlight("#overview", view.range); drawOverview(); message = "Revenue chart: " + RANGES[view.range].text; }
  else if (TIERS[choice]) { view.tier = choice; message = "Showing " + choice; drawOverview(); }
  else if (ORGS[choice]) { view.org = choice; message = "Showing " + choice; drawOverview(); }
  else if (choice === "Monthly" || choice === "Yearly") { view.yearly = choice === "Yearly"; message = view.yearly ? "Revenue by year, 2022 to 2026" : "Monthly revenue trend"; drawRevenue(); }
  else if (/^(Area|Line|Bar)$/.test(choice)) { view.type = choice; message = "Chart type: " + choice; drawWidget(); }
  else if (/^Q\d 2026$/.test(choice)) message = "Report quarter: " + choice;
  toast(message);
}
function redraw() { const s = active(); if (!s) return; if (s.id === "overview") drawOverview(); if (s.id === "revenue") drawRevenue(); if (s.id === "builder") drawWidget(); }
addEventListener("resize", redraw);

/* password eye and login */
const eye = $(".eye"), pass = $('#login input[type="password"]'), email = $('#login input[type="email"]');
if (eye && pass) {
  eye.setAttribute("aria-label", "Show password");
  eye.addEventListener("click", e => {
    e.preventDefault(); e.stopPropagation();
    const show = pass.type === "password";
    pass.type = show ? "text" : "password";
    leaves(eye)[0].textContent = show ? "visibility" : "visibility_off";
    eye.setAttribute("aria-label", show ? "Hide password" : "Show password");
    pass.focus();
  });
}
const signIn = $$('#login [data-n="Button"]').find(b => words(b) === "Sign In");
if (signIn && pass && email) {
  signIn.removeAttribute("data-go");
  signIn.classList.add("click");
  const card = signIn.parentElement;
  const hint = card.insertBefore(make("p", "hint"), signIn);
  hint.setAttribute("role", "alert");
  try { email.value = localStorage.getItem("ih-email") || ""; } catch (e) {}
  const submit = () => {
    const mail = email.value.trim().toLowerCase();
    const account = Object.keys(ACCOUNTS).find(k => ACCOUNTS[k].email === mail);
    let error = "";
    if (!mail || !email.checkValidity()) error = "Enter a valid work email.";
    else if (!pass.value) error = "Enter your password.";
    else if (!account || ACCOUNTS[account].password !== pass.value) error = "Wrong email or password.";
    else if (picked && picked !== account) error = "This login is not for the " + ACCOUNTS[picked].label + " role.";
    email.classList.toggle("bad", !!error); pass.classList.toggle("bad", !!error);
    if (error) {
      hint.textContent = error;
      card.classList.remove("shake"); void card.offsetWidth; card.classList.add("shake");
      return;
    }
    hint.textContent = "";
    try { if ($("#login .switch:not(.off)")) localStorage.setItem("ih-email", mail); else localStorage.removeItem("ih-email"); } catch (e) {}
    signIn.classList.add("busy");
    setTimeout(() => {
      signIn.classList.remove("busy"); pass.value = ""; pass.type = "password"; if (eye) leaves(eye)[0].textContent = "visibility_off";
      setRole(account); go(ACCOUNTS[account].screens[0]); toast("Signed in as " + ACCOUNTS[account].label);
    }, 800);
  };
  signIn.addEventListener("click", e => { e.stopPropagation(); submit(); });
  [email, pass, signIn].forEach(i => i.addEventListener("keydown", e => { if (e.key === "Enter") { e.preventDefault(); submit(); } }));
  [email, pass].forEach(i => i.addEventListener("input", () => { i.classList.remove("bad"); hint.textContent = ""; }));
}

/* toggle switches */
$$('[data-n="Input"]').filter(e => e.tagName === "DIV").forEach(sw => {
  const target = sw.closest('[data-n="Label"]') || sw;
  sw.classList.add("switch"); sw.setAttribute("role", "switch"); sw.tabIndex = 0;
  const off = /Operations Summary|Churn Analysis/.test(words(target));
  if (off) sw.classList.add("off");
  sw.setAttribute("aria-checked", String(!off));
  target.classList.add("click");
  const flip = () => {
    const isOff = sw.classList.toggle("off");
    sw.setAttribute("aria-checked", String(!isOff));
    const panel = sw.closest('[data-n^="Aside - Widget Library"]');
    if (panel) {
      const name = words(leaves(target)[0]);
      const card = $$('#builder .card[data-n^="Article - Widget"]').find(c => c.dataset.n.includes(name));
      if (card) card.classList.toggle("gone", isOff);
      else toast(name + (isOff ? " hidden" : " has no preview in this design"));
    }
  };
  target.addEventListener("click", e => { e.preventDefault(); e.stopPropagation(); flip(); });
  sw.addEventListener("keydown", e => { if (e.key === " " || e.key === "Enter") { e.preventDefault(); flip(); } });
});

/* dashboard builder */
const grid = $('#builder [data-n^="Main - Interactive"]');
if (grid) {
  const cards = $$(':scope [data-n^="Article - Widget"].card', grid), box = cards[0].parentElement;
  const original = cards.slice();
  let editing = true, dragged = null;
  const setDrag = () => cards.forEach(c => { c.draggable = editing; });
  setDrag();
  cards.forEach(c => {
    c.addEventListener("dragstart", e => { dragged = c; c.classList.add("dragging"); e.dataTransfer.setData("text/plain", ""); });
    c.addEventListener("dragend", () => { c.classList.remove("dragging"); dragged = null; });
    c.addEventListener("dragover", e => {
      e.preventDefault();
      if (!dragged || dragged === c || dragged.parentElement !== c.parentElement) return;
      const after = dragged.compareDocumentPosition(c) & Node.DOCUMENT_POSITION_FOLLOWING;
      c.parentElement.insertBefore(dragged, after ? c.nextSibling : c);
    });
  });
  const tools = () => $$('[data-n="Button"],[data-n="Button - Remove widget"]', box);
  $("#builder").addEventListener("click", e => {
    const b = e.target.closest('[data-n^="Button"]');
    if (!b) return;
    const card = b.closest('[data-n^="Article - Widget"]'), label = words(b);
    if (b.dataset.n === "Button - Remove widget") {
      card.classList.add("leaving");
      setTimeout(() => { card.classList.add("gone"); card.classList.remove("leaving"); }, 250);
      const name = card.dataset.n.split(": ")[1].split(" (")[0];
      const sw = $$('#builder .switch').find(s => words(s.closest('[data-n="Label"]')).startsWith(name.slice(0, 12)));
      if (sw) sw.classList.add("off");
      toast("Widget removed. Press Reset to restore it.");
    } else if (label === "↔") card.classList.toggle("wide");
    else if (/Editing|Locked/.test(label)) {
      editing = !editing; setDrag();
      tools().forEach(t => t.classList.toggle("gone", !editing));
      leaves(b).forEach(s => { if (/Editing|Locked/.test(s.textContent)) s.textContent = editing ? "Editing" : "Locked"; });
    } else if (label.endsWith("Reset")) {
      original.forEach(c => { c.classList.remove("gone", "wide"); c.parentElement.appendChild(c); });
      $$("#builder .switch").forEach(s => s.classList.toggle("off", /Operations Summary|Churn Analysis/.test(words(s.closest('[data-n="Label"]')))));
      replay($("#builder")); toast("Layout reset");
    } else if (label.endsWith("Save Layout")) toast("Layout saved for this session");
    else if (/2-Col|12-Col/.test(label)) { segment(b); $$("#builder .grid").forEach(g => g.classList.toggle("two", label === "2-Col")); }
  });
}

/* team table: search, add, edit, remove */
const table = $('#users [data-n^="Table"]');
if (table) {
  const rows = () => $$('[data-n*="Row"]', table).filter(r => !r.dataset.n.startsWith("Header"));
  const cellName = r => leaves(r.children[0]).filter(s => !s.style.font).pop();
  const cellMail = r => leaves(r.children[1])[0];
  const search = $("#users input");
  if (search) search.addEventListener("input", () => {
    const q = search.value.toLowerCase();
    rows().forEach(r => r.classList.toggle("gone", !words(r).toLowerCase().includes(q)));
  });
  const wire = () => rows().forEach(r => leaves(r).forEach(s => {
    if (/^(Edit|Remove)$/.test(words(s))) { const t = s.parentElement; t.classList.add("click"); t.tabIndex = 0; t.setAttribute("role", "button"); }
  }));
  wire();
  table.addEventListener("click", e => {
    const t = e.target.closest(".t"); if (!t) return;
    const row = t.closest('[data-n*="Row"]'), action = words(t);
    if (action === "Remove") dialog("Remove " + words(cellName(row)) + "?", [], "Remove", () => {
      row.classList.add("leaving"); setTimeout(() => row.remove(), 250); toast("User removed (until you refresh)");
    });
    if (action === "Edit") dialog("Edit user", [
      { name: "n", label: "Name", value: words(cellName(row)) }, { name: "m", label: "Email", type: "email", value: words(cellMail(row)) }
    ], "Save", v => { cellName(row).textContent = v.n; cellMail(row).textContent = v.m; toast("User updated"); });
  });
  const add = $$('#users [data-n="Button"],#users [data-n="Link"]').find(b => /Add User/.test(words(b)));
  if (add) add.addEventListener("click", () => dialog("Add user", [
    { name: "n", label: "Name" }, { name: "m", label: "Email", type: "email" }, { name: "r", label: "Role", options: ["Admin", "Manager", "Analyst"] }
  ], "Add", v => {
    const source = rows()[rows().length - 1] || null;
    if (!source) return;
    const row = source.cloneNode(true);
    row.classList.remove("gone", "leaving");
    cellName(row).textContent = v.n; cellMail(row).textContent = v.m;
    const role = leaves(row.children[2]).find(s => !s.style.font); if (role) role.textContent = v.r;
    const status = leaves(row.children[3])[0]; if (status) status.textContent = "Invited";
    const photo = $("img[alt]:not([alt=''])", row);
    if (photo) { const i = make("span", "", v.n.trim().charAt(0).toUpperCase()); i.style.cssText = "width:32px;height:32px;color:#fff;border-radius:50%;background:#7c3aed;display:inline-flex;align-items:center;justify-content:center;font:600 11px Inter;flex:0 0 auto"; photo.replaceWith(i); }
    source.parentElement.appendChild(row);
    toast(v.n + " added (until you refresh)");
  }));
}

/* remaining buttons, links and dropdowns */
const pick = (el, names) => menu(el, names.map(n => [n, v => {
  const s = leaves(el).filter(x => !x.style.font).pop(); if (s) s.textContent = v; applyView(v, el);
}]));
const screen0 = e => (e.closest(".screen") || {}).id;
const clickables = '[data-n^="Button"],[data-n^="Link"],[data-n^="Options"]';
$$(".screen [data-n^='Options']").forEach(o => { o.classList.add("click"); o.tabIndex = 0; o.setAttribute("role", "button"); });
$$(".t>span").filter(s => /^(Forgot password\?|Create organization account)$/.test(words(s))).forEach(s => {
  const t = s.parentElement; t.classList.add("click"); t.tabIndex = 0; t.setAttribute("role", "button");
  t.addEventListener("click", e => {
    e.stopPropagation();
    if (words(s).startsWith("Forgot")) dialog("Reset password", [{ name: "m", label: "Work email", type: "email", value: email ? email.value : "" }], "Send link", () => toast("Demo only: no email is sent"));
    else dialog("Create organization account", [{ name: "o", label: "Organization name" }, { name: "m", label: "Work email", type: "email" }, { name: "p", label: "Password", type: "password" }], "Create", v => { toast("Demo only: sign in with a demo account"); });
  });
});
document.addEventListener("click", e => {
  const b = e.target.closest(clickables) || e.target.closest(".hov,.click");
  if (!e.target.closest(".pop")) { if (!b) closePop(); }
  if (!b || b.dataset.go || b.closest(".overlay,.pop") || (screen0(b) === "builder" && /^Button/.test(b.dataset.n || "") && b.closest("[data-n^='Main -']"))) return;
  const screen = b.closest(".screen"); if (!screen || screen.id === "login") return;
  const label = words(b), name = b.dataset.n || "";
  if (screen.id === "builder" && /2-Col|12-Col|Editing|Locked|Reset|Save Layout/.test(label)) return;
  if (/^(All Tiers|Enterprise|Mid-Market|1M|3M|6M|1Y|Monthly|Yearly)$/.test(label)) segment(b);
  else if (/Organization switcher/.test(name)) pick(b, ["InsightHub Corp", "InsightHub Labs", "InsightHub Europe"]);
  else if (/Role for/.test(name)) pick(b, ["Admin", "Manager", "Analyst"]);
  else if (/Chart type/.test(name)) pick(b, ["Area", "Line", "Bar"]);
  else if (/Report date/.test(name)) pick(b, ["Q4 2026", "Q3 2026", "Q2 2026", "Q1 2026"]);
  else if (/Dec 20/.test(label) || /^Last|^This/.test(label)) pick(b, ["Nov 21 – Dec 20, 2026", "Last 7 days", "Last 90 days", "This year"]);
  else if (/Notifications/.test(name)) menu(b, [["Expansion opportunity: +$24.5k ARR"], ["Churn early warning: 3 accounts"], ["Q1 forecast is ready", () => go("revenue")]]);
  else if (/Help/.test(name)) menu(b, [["Keyboard: Ctrl or ⌘ + K to search", () => { const s = $("#overview input"); if (s) s.focus(); }], ["Open reports", () => go("reports")]]);
  else if (/Elena Rostova/.test(label)) menu(b, [["Profile & settings", () => go("reports")], ["Team management", () => go("users")], ["Sign out", () => go("login")]]);
  else if (/Customize/.test(label)) go("builder");
  else if (/Deep-Dive|View all/.test(label)) go("revenue");
  else if (/CSV|Export Ledger/.test(label)) download("insighthub-" + screen.id + ".csv", screenRows(screen));
  else if (/PDF/.test(label)) window.print();
});
document.addEventListener("keydown", e => {
  if (e.key === "Escape") { closePop(); const o = $(".overlay"); if (o) o.remove(); $$(".screen").forEach(s => s.classList.remove("nav-open")); }
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { const s = $("#overview input"); if (s) { e.preventDefault(); go("overview"); s.focus(); } }
  if ((e.key === "Enter" || e.key === " ") && e.target.matches('[role="button"]:not([data-go])') && e.target !== signIn) { e.preventDefault(); e.target.click(); }
});
addEventListener("scroll", closePop, true);
addEventListener("resize", closePop);

/* global search */
const search = $('#overview input[type="search"]');
if (search) search.addEventListener("input", () => {
  const q = search.value.trim().toLowerCase();
  const hits = $$(".screen.app").filter(s => allowed(s.id) && q && words(s).toLowerCase().includes(q)).slice(0, 8);
  pop && closePop();
  if (q) menu(search, hits.length ? hits.map(s => [s.dataset.title, () => { search.value = ""; go(s.id); }]) : [["No results"]]);
});

/* ripple and chart tooltips */
document.addEventListener("pointerdown", e => {
  const b = e.target.closest(".hov,.click,[data-go]");
  if (!b || b.offsetWidth < 30) return;
  const r = b.getBoundingClientRect(), d = Math.max(r.width, r.height), c = make("span", "ripple");
  c.style.cssText = `width:${d}px;height:${d}px;left:${e.clientX - r.left - d / 2}px;top:${e.clientY - r.top - d / 2}px`;
  const before = b.style.overflow; b.style.overflow = "hidden"; b.appendChild(c);
  setTimeout(() => { c.remove(); b.style.overflow = before; }, 550);
});
const tip = document.body.appendChild(make("div", "tip gone"));
document.addEventListener("pointerover", e => {
  const el = e.target.closest(".grow,.dot");
  if (!el) { tip.classList.add("gone"); return; }
  const all = $$(el.classList.contains("dot") ? ".dot" : ".grow", el.closest(".card")), i = all.indexOf(el);
  if (el.classList.contains("dot")) tip.textContent = "Week " + ((i % 12) + 1) + ", day " + (Math.floor(i / 12) + 1);
  else {
    const card = el.closest(".card"), texts = leaves(card).map(words);
    const values = texts.filter(t => /^\d+%?$/.test(t)), labels = texts.filter(t => /^(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec|Wk \d)$/.test(t));
    tip.textContent = (labels[i] || "Bar " + (i + 1)) + (values[i] ? ": " + values[i] : "");
  }
  tip.classList.remove("gone");
  const r = el.getBoundingClientRect();
  tip.style.left = Math.max(8, Math.min(r.left + r.width / 2 - tip.offsetWidth / 2, innerWidth - tip.offsetWidth - 8)) + "px";
  tip.style.top = (r.top - tip.offsetHeight - 6) + "px";
});

/* login: the three role buttons only choose a role, they never open a page */
const roleButtons = { "Admin View": "admin", "Manager Ops": "manager", "Analyst BI": "analyst" };
$$('#login [data-go]').forEach(b => {
  const r = roleButtons[words(b)];
  if (!r) return;
  b.removeAttribute("data-go"); b.classList.add("click", "role"); b.tabIndex = 0; b.setAttribute("role", "button");
  b.addEventListener("click", e => {
    e.stopPropagation();
    picked = r;
    $$("#login .role").forEach(o => o.classList.toggle("chosen", o === b));
    if (email && email.value.trim().toLowerCase() !== ACCOUNTS[r].email) email.value = "";
    if (email) { email.placeholder = ACCOUNTS[r].email; email.classList.remove("bad"); }
    if (pass) { pass.value = ""; pass.classList.remove("bad"); pass.focus(); }
    const h = $("#login .hint"); if (h) h.textContent = "";
    toast(ACCOUNTS[r].label + " selected. Enter your email and password, then Sign In.");
  });
});
/* sidebars: the manager's own menu item stays on the manager page, and every sidebar can sign out */
$$('#manager .side [data-go="operations"]').forEach(l => { l.dataset.go = "manager"; });
$$(".screen.app .side").forEach(side => {
  if ($('[data-n="Link - Sign out"]', side)) return;
  const out = side.appendChild(make("button", "signout", "Sign out"));
  out.type = "button"; out.dataset.go = "login";
});
setRole(role);
window.show(location.hash.slice(1) || (role ? ACCOUNTS[role].screens[0] : "login"));
})();
