// Learning Progress — render data/progress.json + data/history.json (sinh bởi scripts/sync.mjs).
// Quy tắc biểu đồ theo skill dataviz: màu theo entity (không theo hạng), 1 trục, nét mảnh,
// tooltip không bao giờ là đường duy nhất để đọc số (luôn có bảng / nhãn), status = icon + chữ.

const TRACKS = {
  android: { name: "Android", color: "var(--android)" },
  ios: { name: "iOS", color: "var(--ios)" },
  rn: { name: "React Native · Expo", color: "var(--rn)" },
  backend: { name: "Backend", color: "var(--backend)" },
  web: { name: "Web", color: "var(--web)" },
  review: { name: "Review · Interview", color: "var(--review)" },
};
const AREAS = { mobile: "Mobile", backend: "Backend", web: "Web", review: "Review" };
const ST = {
  todo: { cls: "st-idle", vi: "chưa học", icon: "dot" },
  "in-progress": { cls: "st-info", vi: "đang học", icon: "clock" },
  retest: { cls: "st-warn", vi: "retest", icon: "alert" },
  pass: { cls: "st-good", vi: "pass", icon: "check" },
  done: { cls: "st-good", vi: "xong", icon: "check" },
  blocked: { cls: "st-crit", vi: "blocked", icon: "stop" },
  merged: { cls: "st-idle", vi: "gộp", icon: "dot" },
};
const ICON = {
  check: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3.5 8.5l3 3 6-7" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  alert: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 2l6.5 11.5h-13z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M8 6.5v3.2M8 11.6v.1" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>',
  clock: '<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M8 4.8V8l2.2 1.6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>',
  dot: '<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="5" fill="none" stroke="currentColor" stroke-width="1.8"/></svg>',
  stop: '<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M4 12l8-8" stroke="currentColor" stroke-width="1.8"/></svg>',
};
const SVGNS = "http://www.w3.org/2000/svg";

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const DAY = 86400000;
const today = (() => { const d = new Date(); d.setHours(0, 0, 0, 0); return d; })();
const parse = (s) => (s ? new Date(s + "T00:00:00") : null);
const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const TODAY = iso(today);
const fmt = (s) => (s ? `${s.slice(8, 10)}/${s.slice(5, 7)}/${s.slice(0, 4)}` : "—");
const fmtDM = (s) => (s ? `${s.slice(8, 10)}/${s.slice(5, 7)}` : "—");
const days = (a, b) => Math.round((b - a) / DAY);
const WD = ["CN", "T2", "T3", "T4", "T5", "T6", "T7"];
const sign = (n) => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : "0");
const status = (st, label) => { const s = ST[st] ?? ST.todo; return `<span class="status ${s.cls}">${ICON[s.icon]}${esc(label ?? s.vi)}</span>`; };
function rel(s) {
  const n = days(today, parse(s));
  if (n === 0) return "hôm nay";
  if (n === 1) return "ngày mai";
  if (n === -1) return "hôm qua";
  return n > 0 ? `còn ${n} ngày` : `${-n} ngày trước`;
}
const svgEl = (tag, attrs = {}) => { const e = document.createElementNS(SVGNS, tag); for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v); return e; };

// ---------- tooltip (dựng bằng textContent) ----------
const tipEl = document.getElementById("tip");
const tip = {
  show(evt, { head, rows = [], note }) {
    tipEl.replaceChildren();
    if (head) { const h = document.createElement("div"); h.className = "t-h"; h.textContent = head; tipEl.append(h); }
    for (const r of rows) {
      const row = document.createElement("div"); row.className = "t-r";
      const k = document.createElement("i"); k.style.background = r.color || "transparent";
      const v = document.createElement("b"); v.textContent = r.value;
      const l = document.createElement("span"); l.textContent = r.label ?? "";
      row.append(k, v, l); tipEl.append(row);
    }
    if (note) { const p = document.createElement("div"); p.className = "t-p"; p.textContent = note; tipEl.append(p); }
    tipEl.classList.add("on");
    tip.move(evt);
  },
  move(evt) {
    let x, y;
    if (evt && "clientX" in evt && evt.clientX) { x = evt.clientX; y = evt.clientY; }
    else { const r = (evt?.currentTarget ?? evt?.target)?.getBoundingClientRect?.() ?? { left: 0, top: 0, width: 0 }; x = r.left + r.width / 2; y = r.top; }
    const w = tipEl.offsetWidth, h = tipEl.offsetHeight;
    tipEl.style.left = `${Math.min(innerWidth - w - 8, Math.max(8, x + 14))}px`;
    tipEl.style.top = `${y - h - 14 < 8 ? y + 18 : y - h - 14}px`;
  },
  hide() { tipEl.classList.remove("on"); },
};
const hoverable = (el, build) => {
  el.addEventListener("pointerenter", (e) => tip.show(e, build()));
  el.addEventListener("pointermove", (e) => tip.move(e));
  el.addEventListener("pointerleave", tip.hide);
  el.addEventListener("focus", (e) => tip.show(e, build()));
  el.addEventListener("blur", tip.hide);
};

// ---------- boot ----------
$("#theme").addEventListener("click", () => {
  const cur = document.documentElement.dataset.theme || (matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark");
  const next = cur === "light" ? "dark" : "light";
  document.documentElement.dataset.theme = next;
  localStorage.setItem("theme", next);
});

Promise.all([
  fetch("data/progress.json", { cache: "no-cache" }).then((r) => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.json(); }),
  fetch("data/history.json", { cache: "no-cache" }).then((r) => (r.ok ? r.json() : [])).catch(() => []),
])
  .then(([d, history]) => { d.history = history; render(d); })
  .catch((e) => {
    $("#app").innerHTML = `<div class="error">Không tải được <code>data/progress.json</code> (${esc(e.message)}).
      Chạy <code>npm run sync</code> rồi mở qua <code>npm run dev</code> — trình duyệt chặn fetch từ <code>file://</code>.</div>`;
  });

// ---------- derive ----------
function derive(d) {
  const scheduled = d.sessions.filter((s) => s.date && s.status !== "merged" && s.tier !== "P2");
  const done = scheduled.filter((s) => s.status === "done");
  const due = scheduled.filter((s) => s.date <= TODAY);
  const overdue = due.filter((s) => s.status !== "done").sort((a, b) => a.date.localeCompare(b.date));
  const upcoming = scheduled.filter((s) => s.status !== "done" && s.date >= TODAY).sort((a, b) => a.date.localeCompare(b.date));
  const cPass = d.cards.filter((c) => c.c === "pass").length;
  const hPass = d.cards.filter((c) => c.h === "pass").length;
  const active = d.cards.filter((c) => (c.c !== "todo" || c.h !== "todo") && !(c.c === "pass" && c.h === "pass"));
  const focusCard = active[0];
  const gates = {};
  for (const s of d.sessions) if (s.gate && s.card) (gates[s.card] ??= []).push({ gate: s.gate, target: s.target, done: s.status === "done" });
  const planStart = scheduled.map((s) => s.date).sort()[0];
  const top = [...d.skills].sort((a, b) => b.percent - a.percent)[0];
  return { scheduled, done, due, overdue, upcoming, cPass, hPass, active, focusCard, gates, planStart, top, next: overdue[0] ?? upcoming[0] };
}

// ---------- render ----------
function render(d) {
  const x = derive(d);
  document.title = d.title || "Learning Progress";
  $("#title").textContent = d.title || "Learning Progress";
  const tl = timelineModel(d, "month");
  $("#app").innerHTML = [hero(d, x, tl), skills(d), history(), milestones(d), schedule(d, x), activity(d), board(d, x), log(d)].join("");
  $("#footer").innerHTML = footer(d);

  requestAnimationFrame(() => requestAnimationFrame(() => $$("[data-w]").forEach((el) => { el.style.width = el.dataset.w; })));

  const metro = $("#metro-box");
  const drawM = () => drawMetro(d, x);
  new ResizeObserver(drawM).observe(metro);
  drawSpark(tl);
  wireHistory(d);
  wireHeat(d);
  wireBoard(d, x);
  wireLog(d);
  // biểu đồ vẽ theo ResizeObserver nên chờ layout ổn rồi mới nhảy tới #anchor
  if (location.hash) setTimeout(() => document.getElementById(location.hash.slice(1))?.scrollIntoView(), 250);
}

// ---------- hero: tiêu đề = phát hiện chính, KPI, bản đồ metro ----------
function hero(d, x, tl) {
  const target = parse(d.targetDate);
  const left = target ? days(today, target) : null;
  const j = d.journey ?? 0;
  const span = x.planStart && target ? days(parse(x.planStart), target) : 0;
  const elapsed = span ? Math.min(100, Math.max(0, Math.round((days(parse(x.planStart), today) / span) * 100))) : 0;
  const pace = x.due.length ? Math.round((x.done.length / x.due.length) * 100) : 100;
  const total = x.scheduled.length || 1;
  const topPhase = [...d.phases].sort((a, b) => b.percent - a.percent)[0];
  const net = tl.periods.reduce((n, p) => n + p.net, 0);
  const lastNet = tl.periods.at(-1)?.net ?? 0;
  const fc = x.focusCard;

  const headline = left != null
    ? `Còn ${left} ngày để đi hết ${d.cards.length} ga`
    : `${d.cards.length} ga trên bản đồ học`;
  return `
  <div class="hero">
    <h1>${esc(headline)}</h1>
    <p class="lede">${x.top ? `<b>${esc(x.top.domain)}</b> dẫn đầu với <b>${x.top.percent}%</b>. ` : ""}${fc ? `Đang ở ga <b>${esc(fc.id)}</b> — ${esc(fc.title)}. ` : ""}${esc(d.tagline || "")}</p>

    <div class="kpis">
      <div class="tile hero-fig">
        <span class="lbl">Hành trình curriculum</span>
        <span class="val">${j}<small>%</small></span>
        <div class="meter" role="img" aria-label="${j}% hành trình"><i data-w="${j}%" style="width:0;background:var(--meter);transition:width .9s"></i></div>
        <span class="foot">${topPhase ? `Phase vững nhất: ${esc(topPhase.name.replace(/^\d+\s*·\s*/, "").replace(/\s*\(.*\)/, ""))} ${topPhase.percent}%` : ""}</span>
      </div>

      <div class="tile">
        <span class="lbl">Đến mốc ${fmt(d.targetDate)}</span>
        <span class="val">${left ?? "—"}<small>ngày</small></span>
        <div class="meter" role="img" aria-label="Đã qua ${elapsed}% thời gian kế hoạch"><i data-w="${elapsed}%" style="width:0;background:var(--ink-2);transition:width .9s"></i></div>
        <span class="foot">Đã qua ${elapsed}% thời gian kế hoạch${d.planBDate ? ` · Plan B ${fmtDM(d.planBDate)}` : ""}</span>
      </div>

      <div class="tile">
        <span class="lbl">Buổi học đã xong</span>
        <span class="val">${x.done.length}<small>/ ${x.scheduled.length}</small></span>
        <div class="seg" role="img" aria-label="${x.done.length} xong, ${x.overdue.length} quá ngày, ${x.upcoming.length} sắp tới">
          ${x.done.length ? `<i style="width:${(x.done.length / total) * 100}%;background:var(--good)"></i>` : ""}
          ${x.overdue.length ? `<i style="width:${(x.overdue.length / total) * 100}%;background:var(--warn)"></i>` : ""}
          <i style="flex:1;background:var(--meter-track)"></i>
        </div>
        <span class="foot">${pace >= 70 ? status("pass", `Đúng nhịp ${pace}%`) : status("retest", `Dưới nhịp · ${pace}%`)} ${x.overdue.length ? `${x.overdue.length} buổi quá ngày` : ""}</span>
      </div>

      <div class="tile">
        <span class="lbl">Điểm % kỹ năng đã tăng</span>
        <span class="val">${sign(net)}<small>điểm</small></span>
        <svg class="spark" id="spark" aria-label="Điểm cộng dồn theo tháng"></svg>
        <span class="foot"><span class="delta ${lastNet > 0 ? "up" : lastNet < 0 ? "down" : ""}">${sign(lastNet)}</span> tháng này · từ ${fmtDM(tl.start)}/${tl.start.slice(0, 4)}</span>
      </div>
    </div>

    <div class="metro-card">
      <div class="metro-head">
        <h3>Bản đồ lộ trình</h3>
        <div class="legend" aria-label="Chú giải">
          <span><svg viewBox="0 0 16 16"><circle cx="8" cy="8" r="5" fill="var(--surface)" stroke="var(--ink-2)" stroke-width="2.5"/></svg>chưa học</span>
          <span><svg viewBox="0 0 16 16"><circle cx="8" cy="8" r="5" fill="var(--surface)" stroke="var(--ink-2)" stroke-width="2.5"/><path d="M8 3a5 5 0 0 0 0 10z" fill="var(--ink-2)"/></svg>C pass</span>
          <span><svg viewBox="0 0 16 16"><circle cx="8" cy="8" r="6" fill="var(--ink)"/><path d="M5 8.3l2 2 4-4.6" stroke="var(--surface)" stroke-width="1.8" fill="none"/></svg>C + H pass</span>
          <span><svg viewBox="0 0 16 16"><circle cx="8" cy="8" r="6.5" fill="none" stroke="var(--warn)" stroke-width="2"/><circle cx="8" cy="8" r="3.5" fill="var(--surface)" stroke="var(--ink-2)" stroke-width="2"/></svg>retest</span>
          <span><svg viewBox="0 0 16 16"><circle cx="8" cy="8" r="6" fill="var(--surface)" stroke="var(--ink)" stroke-width="2.5"/></svg>ga gate</span>
        </div>
      </div>
      <div class="metro-scroll" id="metro-box"><svg id="metro" role="img" aria-label="Bản đồ các card theo track, dẫn tới mốc cuối"></svg></div>
      <div class="now-strip">
        <span class="tag">${fc ? `Đang học ${esc(fc.id)}` : "Chưa mở card nào"}</span>
        <span class="next">${x.next ? `${x.next.date < TODAY ? "Buổi nợ sớm nhất" : "Buổi kế"}: <b>${esc(x.next.id)}</b> · ${WD[parse(x.next.date).getDay()]} ${fmtDM(x.next.date)} (${rel(x.next.date)}) — ${esc(x.next.text)}` : ""}</span>
        <a href="#cards" class="muted" style="font-size:13px">Danh sách card ↓</a>
      </div>
    </div>
  </div>`;
}

function cardStage(c) {
  if (c.c === "pass" && c.h === "pass") return "both";
  if (c.c === "pass") return "c";
  return "none";
}
function drawMetro(d, x) {
  const box = $("#metro-box"); const svg = $("#metro");
  const tracks = Object.entries(TRACKS).map(([k, t]) => ({ k, ...t, cards: d.cards.filter((c) => c.track === k) })).filter((t) => t.cards.length);
  if (!tracks.length) return;
  const W = Math.max(880, box.clientWidth);
  const n = tracks.length, rowH = 70, top = 70;
  const H = top + (n - 1) * rowH + 58;
  const yc = top + ((n - 1) * rowH) / 2;
  const labelW = 178, hubX = W - 96, fan = 8, hubHalf = 18;
  const maxDy = ((n - 1) / 2) * rowH;
  const x0 = labelW + 26;
  const xEnd = hubX - hubHalf - maxDy - 44;
  const maxCards = Math.max(...tracks.map((t) => t.cards.length));
  const step = (xEnd - x0) / Math.max(1, maxCards - 1);
  svg.setAttribute("width", W); svg.setAttribute("height", H); svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
  svg.replaceChildren();

  const left = d.targetDate ? days(today, parse(d.targetDate)) : null;
  // tuyến
  tracks.forEach((t, i) => {
    const y = top + i * rowH, yEnd = yc + (i - (n - 1) / 2) * fan, dy = Math.abs(y - yEnd);
    const xd = hubX - hubHalf - dy - 10;
    svg.append(svgEl("path", { d: `M${labelW},${y} H${xd} L${xd + dy},${yEnd} H${hubX}`, fill: "none", stroke: t.color, "stroke-width": 6, "stroke-linecap": "round", "stroke-linejoin": "round" }));
    const passed = t.cards.filter((c) => c.c === "pass" && c.h === "pass").length;
    svg.append(svgEl("rect", { x: 16, y: y - 3, width: 18, height: 6, rx: 3, fill: t.color }));
    const nm = svgEl("text", { x: 42, y: y - 1, "font-size": 14, "font-weight": 700, fill: "var(--ink)" }); nm.textContent = t.name;
    const sub = svgEl("text", { x: 42, y: y + 15, "font-size": 12, fill: "var(--ink-2)" }); sub.textContent = `${passed}/${t.cards.length} ga xong`;
    svg.append(nm, sub);
  });
  // ga cuối
  const hh = (n * fan) / 2 + 14;
  svg.append(svgEl("rect", { x: hubX - hubHalf, y: yc - hh, width: hubHalf * 2, height: hh * 2, rx: hubHalf, fill: "var(--surface)", stroke: "var(--ink)", "stroke-width": 3.5 }));
  const t1 = svgEl("text", { x: hubX, y: yc - hh - 30, "text-anchor": "middle", "font-size": 18, "font-weight": 800, fill: "var(--ink)" }); t1.textContent = d.targetDate ? fmtDM(d.targetDate) : "Đích";
  const t2 = svgEl("text", { x: hubX, y: yc - hh - 12, "text-anchor": "middle", "font-size": 12, fill: "var(--ink-2)" }); t2.textContent = "Mock · phỏng vấn";
  const t3 = svgEl("text", { x: hubX, y: yc + hh + 22, "text-anchor": "middle", "font-size": 12.5, "font-weight": 700, fill: "var(--ink)" }); t3.textContent = left != null ? `còn ${left} ngày` : "";
  svg.append(t1, t2, t3);

  // ga
  tracks.forEach((t, i) => {
    const y = top + i * rowH;
    t.cards.forEach((c, j) => {
      const cx = x0 + j * step;
      const g = svgEl("g", { class: "st-hit", tabindex: 0, role: "button", "aria-label": `${c.id} ${c.title}: C ${ST[c.c]?.vi ?? c.c}, H ${ST[c.h]?.vi ?? c.h}`, "data-card": c.id });
      g.append(svgEl("circle", { cx, cy: y, r: 18, fill: "transparent" }));
      const isFocus = x.focusCard?.id === c.id;
      const gate = x.gates[c.id];
      if (isFocus) g.append(svgEl("circle", { class: "pulse", cx, cy: y, r: 9, fill: "none", stroke: t.color, "stroke-width": 3 }));
      if (c.c === "retest" || c.h === "retest") g.append(svgEl("circle", { cx, cy: y, r: 12.5, fill: "var(--surface)", stroke: "var(--warn)", "stroke-width": 3 }));
      const stage = cardStage(c);
      const mark = svgEl("g", { class: "st-mark" });
      if (stage === "both") {
        mark.append(svgEl("circle", { cx, cy: y, r: 9, fill: "var(--ink)", stroke: "var(--surface)", "stroke-width": 2 }));
        mark.append(svgEl("path", { d: `M${cx - 4},${y + 0.5} l2.8,2.8 l5,-5.6`, fill: "none", stroke: "var(--surface)", "stroke-width": 2, "stroke-linecap": "round", "stroke-linejoin": "round" }));
      } else {
        mark.append(svgEl("circle", { class: "st-focus", cx, cy: y, r: gate ? 9 : 7.5, fill: "var(--surface)", stroke: gate ? "var(--ink)" : t.color, "stroke-width": gate ? 3.5 : 3.5 }));
        if (stage === "c") mark.append(svgEl("path", { d: `M${cx},${y - 5} a5,5 0 0,0 0,10 z`, fill: gate ? "var(--ink)" : t.color }));
      }
      g.append(mark);
      const id = svgEl("text", { x: cx, y: y + 27, "text-anchor": "middle", "font-size": 11.5, "font-weight": 600, fill: isFocus ? "var(--ink)" : "var(--ink-2)" }); id.textContent = c.id;
      g.append(id);
      const cp = gate?.map((gg) => /^CP[\w-]*/.exec(gg.gate)?.[0]).find(Boolean);
      if (cp) {
        const lab = svgEl("text", { x: cx, y: y - 15, "text-anchor": "middle", "font-size": 11, "font-weight": 800, fill: "var(--ink)" }); lab.textContent = cp;
        g.append(lab);
      }
      if (isFocus) {
        const tw = 74, ty = y - (cp ? 44 : 38);
        g.append(svgEl("rect", { x: cx - tw / 2, y: ty - 13, width: tw, height: 20, rx: 10, fill: "var(--ink)" }));
        const here = svgEl("text", { x: cx, y: ty + 1, "text-anchor": "middle", "font-size": 11.5, "font-weight": 700, fill: "var(--surface)" }); here.textContent = "Đang ở đây";
        g.append(here);
      }
      hoverable(g, () => ({
        head: `${c.id} · ${t.name}`,
        rows: [
          { color: t.color, value: ST[c.c]?.vi ?? c.c, label: "C — hiểu, giải thích" },
          { color: t.color, value: ST[c.h]?.vi ?? c.h, label: "H — tự build, chạy" },
        ],
        note: [c.title, gate ? `Gate: ${gate.map((gg) => gg.gate).join(", ")}` : "", c.evidence].filter(Boolean).join(" · "),
      }));
      g.addEventListener("click", () => openCard(d, c.id));
      g.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); openCard(d, c.id); } });
      svg.append(g);
    });
  });
}

function drawSpark(tl) {
  const svg = $("#spark"); if (!svg) return;
  const draw = () => {
    const W = svg.clientWidth || 200, H = 36, p = 4;
    let acc = 0; const pts = tl.periods.map((q) => ({ k: q.key, v: (acc += q.net), net: q.net }));
    if (pts.length < 2) { svg.replaceChildren(); return; }
    const max = Math.max(...pts.map((q) => q.v)), min = Math.min(0, ...pts.map((q) => q.v));
    const X = (i) => p + (i / (pts.length - 1)) * (W - 2 * p);
    const Y = (v) => H - p - ((v - min) / Math.max(1, max - min)) * (H - 2 * p);
    svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
    svg.innerHTML = `<polyline points="${pts.map((q, i) => `${X(i)},${Y(q.v)}`).join(" ")}" fill="none" stroke="var(--ink-3)" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>
      <circle cx="${X(pts.length - 1)}" cy="${Y(pts.at(-1).v)}" r="4" fill="var(--ios)" stroke="var(--surface)" stroke-width="2"/>`;
    pts.forEach((q, i) => {
      const hit = svgEl("rect", { x: X(i) - (W / pts.length) / 2, y: 0, width: W / pts.length, height: H, fill: "transparent" });
      hoverable(hit, () => ({ head: GRAN.month.label(q.k), rows: [{ color: "var(--ink-3)", value: sign(q.v), label: "cộng dồn" }, { color: "var(--ios)", value: sign(q.net), label: "trong tháng" }] }));
      svg.append(hit);
    });
  };
  new ResizeObserver(draw).observe(svg);
}

// ---------- kỹ năng: meter list ----------
function skills(d) {
  const rub = d.rubric.filter((r) => r.percent > 0);
  const levelOf = (p) => { let l = null; for (const r of d.rubric) if (p >= r.percent && r.percent > 0) l = r; return l; };
  const notches = rub.filter((r) => r.percent < 100).map((r) => `<b style="left:${r.percent}%"></b>`).join("");
  const row = (name, p, why) => `
    <div class="mrow">
      <span class="nm" title="${esc(name)}">${esc(name)}</span>
      <div class="mbar" role="img" aria-label="${esc(name)} ${p}%"><i data-w="${p}%"></i>${notches}</div>
      <span class="pc">${p}%</span>
      ${why ? `<span class="why">${why}</span>` : ""}
    </div>`;
  const sk = [...d.skills].sort((a, b) => b.percent - a.percent).map((s) => {
    const l = levelOf(s.percent);
    return row(s.domain, s.percent, `${l ? `<b>${esc(l.level)}</b> · ` : ""}${esc(s.movedBy)}`);
  }).join("");
  const ph = d.phases.map((p) => row(p.name.replace(/^\d+\s*·\s*/, ""), p.percent, p.note ? esc(p.note) : "")).join("");
  const rubricTable = d.rubric.map((r) => `<tr><td class="n">${r.percent}%</td><td><b>${esc(r.level)}</b></td><td>${esc(r.desc)}</td></tr>`).join("");
  return `
  <section id="skills">
    <div class="sec-head"><div><h2>Kỹ năng</h2><p>Độ sâu hiểu nền tảng, không phải số feature đã ship. Vạch trên thanh là các mức rubric; số có thể giảm khi retest lộ ra chỗ chưa chắc.</p></div></div>
    <div class="grid2">
      <div class="panel"><div class="panel-head"><h3>Theo mảng</h3><span class="aside">${d.skills.length} mảng · vạch = mức rubric</span></div><div class="mlist">${sk}</div></div>
      <div>
        <div class="panel"><div class="panel-head"><h3>Theo phase curriculum</h3></div><div class="mlist">${ph}</div></div>
        <div class="panel"><div class="panel-head"><h3>Rubric</h3></div><div class="tbl-wrap"><table class="data"><thead><tr><th class="n">Mức</th><th>Tên</th><th>Làm được</th></tr></thead><tbody>${rubricTable}</tbody></table></div></div>
      </div>
    </div>
  </section>`;
}

// ---------- theo thời gian ----------
const GRAN = {
  day: { name: "Ngày", key: (s) => s, label: (k) => `${WD[parse(k).getDay()]} ${fmt(k)}`, short: (k) => fmtDM(k) },
  week: {
    name: "Tuần",
    key: (s) => { const d = parse(s); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return iso(d); },
    label: (k) => { const e = parse(k); e.setDate(e.getDate() + 6); return `Tuần ${fmtDM(k)} – ${fmtDM(iso(e))}`; },
    short: (k) => fmtDM(k),
  },
  month: { name: "Tháng", key: (s) => s.slice(0, 7), label: (k) => `Tháng ${k.slice(5)}/${k.slice(0, 4)}`, short: (k) => `T${+k.slice(5)}` },
  year: { name: "Năm", key: (s) => s.slice(0, 4), label: (k) => `Năm ${k}`, short: (k) => k },
};

function skillSeries(d) {
  const series = new Map();
  const add = (skill, p) => { if (!series.has(skill)) series.set(skill, []); series.get(skill).push(p); };
  for (const e of d.skillEvents ?? []) add(e.skill, { date: e.date, v: e.to, from: e.from, src: "log" });
  for (const h of d.history ?? []) for (const [k, v] of Object.entries(h.skills ?? {})) add(k, { date: h.date, v, src: "snap" });
  for (const [k, pts] of series) {
    pts.forEach((p, i) => { p.i = i; });
    pts.sort((a, b) => a.date.localeCompare(b.date) || (a.src === b.src ? a.i - b.i : a.src === "log" ? -1 : 1));
    const first = pts[0];
    series.set(k, { pts, before: first.src === "log" ? (first.from ?? 0) : first.v, logged: pts.some((p) => p.src === "log") });
  }
  return series;
}
function valueAt(s, day) { let v = s.before; for (const p of s.pts) { if (p.date <= day) v = p.v; else break; } return v; }
function allLog(d) {
  return [
    ...d.log.map((l) => ({ date: l.date, title: l.domain, change: l.change, what: l.what, src: "hr-core" })),
    ...d.sessionLog.map((l) => ({ date: l.date, title: l.card, change: "", what: `${l.note} → ${l.result}`, src: "obsidian" })),
  ].sort((a, b) => b.date.localeCompare(a.date));
}
function timelineModel(d, gran) {
  const G = GRAN[gran];
  const series = skillSeries(d);
  const logs = allLog(d);
  const doneS = d.sessions.filter((s) => s.status === "done" && s.date);
  const dates = [...logs.map((l) => l.date), ...Object.keys(d.activity), ...[...series.values()].flatMap((s) => s.pts.map((p) => p.date))].filter(Boolean).sort();
  const start = dates[0] ?? TODAY;
  const keys = [];
  for (let t = parse(start); t <= today; t.setDate(t.getDate() + 1)) { const k = G.key(iso(t)); if (keys.at(-1) !== k) keys.push(k); }
  const endOf = (k) => {
    if (gran === "day") return k;
    if (gran === "week") { const e = parse(k); e.setDate(e.getDate() + 6); return iso(e); }
    if (gran === "month") return iso(new Date(+k.slice(0, 4), +k.slice(5, 7), 0));
    return `${k}-12-31`;
  };
  const periods = keys.map((k, i) => {
    const end = endOf(k);
    const prevEnd = i ? endOf(keys[i - 1]) : iso(new Date(parse(start).getTime() - DAY));
    const deltas = [];
    for (const [skill, s] of series) { const a = valueAt(s, prevEnd), b = valueAt(s, end); if (a !== b) deltas.push({ skill, from: a, to: b, delta: b - a }); }
    deltas.sort((p, q) => Math.abs(q.delta) - Math.abs(p.delta));
    const inP = (s) => s && G.key(s) === k;
    const commits = Object.entries(d.activity).filter(([day]) => inP(day)).reduce((n, [, c]) => n + c, 0);
    const pl = logs.filter((l) => inP(l.date));
    const sess = doneS.filter((s) => inP(s.date)).length;
    const net = deltas.reduce((n, q) => n + q.delta, 0);
    return { key: k, end: end > TODAY ? TODAY : end, deltas, net, commits, logs: pl, sessions: sess, empty: !deltas.length && !commits && !pl.length && !sess };
  });
  return { series, periods, start };
}

function history() {
  return `
  <section id="history">
    <div class="sec-head"><div><h2>Theo thời gian</h2><p>% kỹ năng dựng lại từ nhật ký PROGRESS.md, cộng snapshot mỗi lần sync. Đổi kỳ ở đây — mọi biểu đồ bên dưới đi theo.</p></div></div>
    <div class="filters"><div class="segctl" role="tablist" id="gran" aria-label="Kỳ">
      ${Object.entries(GRAN).map(([k, g]) => `<button role="tab" type="button" data-g="${k}" aria-selected="${k === "month"}">${g.name}</button>`).join("")}
    </div><span class="muted" id="tl-sum" style="font-size:14px"></span></div>
    <div class="panel">
      <div class="panel-head"><h3>Điểm % kỹ năng thay đổi mỗi kỳ</h3><span class="aside"><span><span class="key" style="background:var(--up)"></span>tăng</span><span><span class="key" style="background:var(--down)"></span>giảm sau retest</span><button class="toggle" type="button" id="bars-tbl" aria-pressed="false">Bảng</button></span></div>
      <div id="tl-bars"></div>
    </div>
    <div class="panel">
      <div class="panel-head"><h3>Đường % từng kỹ năng</h3><span class="aside">chọn tối đa 3 để làm nổi <button class="toggle" type="button" id="lines-tbl" aria-pressed="false">Bảng</button></span></div>
      <div class="chart-key" id="tl-skills"></div>
      <div id="tl-lines"></div>
    </div>
    <div class="panel">
      <div class="panel-head"><h3>Chi tiết từng kỳ</h3><span class="aside" id="tl-count"></span></div>
      <div id="tl-periods" class="periods"></div>
      <button class="btn more" id="tl-more" type="button" hidden>Xem thêm</button>
    </div>
  </section>`;
}

function niceStep(max, target = 4) {
  const raw = max / target, mag = 10 ** Math.floor(Math.log10(raw || 1));
  return [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw) ?? raw;
}
function colPath(x, w, y0, y1) {
  // cột: góc tròn 4px ở đầu dữ liệu, vuông ở baseline
  const r = Math.min(4, w / 2, Math.abs(y1 - y0));
  if (y1 < y0) return `M${x},${y0} V${y1 + r} Q${x},${y1} ${x + r},${y1} H${x + w - r} Q${x + w},${y1} ${x + w},${y1 + r} V${y0} Z`;
  return `M${x},${y0} V${y1 - r} Q${x},${y1} ${x + r},${y1} H${x + w - r} Q${x + w},${y1} ${x + w},${y1 - r} V${y0} Z`;
}

function wireHistory(d) {
  let gran = "month", limit = 8, barsTable = false, linesTable = false;
  const series = skillSeries(d);
  const names = [...series.keys()].sort((a, b) => valueAt(series.get(b), TODAY) - valueAt(series.get(a), TODAY));
  // emphasis: tối đa 3 skill, màu bám theo skill (slot giữ nguyên khi bỏ chọn skill khác)
  const SLOTS = ["var(--e1)", "var(--e2)", "var(--e3)"];
  const slotOf = new Map();
  const moved = names.map((s) => ({ s, m: series.get(s).pts.filter((p) => p.src === "log").length })).sort((a, b) => b.m - a.m);
  moved.slice(0, 3).filter((q) => q.m).forEach((q, i) => slotOf.set(q.s, i));
  const order = [...slotOf.keys()];

  const drawBars = (m) => {
    const host = $("#tl-bars");
    if (barsTable) {
      host.innerHTML = `<div class="tbl-wrap"><table class="data"><thead><tr><th>Kỳ</th><th class="n">Điểm</th><th class="n">Mục nhật ký</th><th class="n">Commit</th><th>Kỹ năng đổi</th></tr></thead><tbody>
        ${[...m.periods].reverse().filter((p) => !p.empty).map((p) => `<tr><td>${esc(GRAN[gran].label(p.key))}</td><td class="n">${sign(p.net)}</td><td class="n">${p.logs.length}</td><td class="n">${p.commits}</td><td>${p.deltas.map((q) => `${esc(q.skill)} ${q.from}→${q.to}%`).join(", ")}</td></tr>`).join("")}
      </tbody></table></div>`;
      return;
    }
    const W = Math.max(300, host.clientWidth), H = 240, pad = { l: 40, r: 12, t: 22, b: 30 };
    const ps = m.periods;
    const hiV = Math.max(0, ...ps.map((p) => p.net)), loV = Math.min(0, ...ps.map((p) => p.net));
    const st = niceStep(Math.max(10, hiV - loV));
    const hi = Math.ceil(hiV / st) * st || st, lo = Math.floor(loV / st) * st;
    const Y = (v) => pad.t + ((hi - v) / (hi - lo)) * (H - pad.t - pad.b);
    const band = (W - pad.l - pad.r) / ps.length;
    const bw = Math.max(2, Math.min(24, band - 2));
    const every = Math.ceil(ps.length / Math.max(3, Math.floor((W - pad.l) / 64)));
    const maxP = ps.reduce((a, p) => (p.net > (a?.net ?? 0) ? p : a), null);
    const minP = ps.reduce((a, p) => (p.net < (a?.net ?? 0) ? p : a), null);
    let g = "";
    for (let v = lo; v <= hi + 1e-9; v += st) g += `<line class="${v === 0 ? "base" : "grid"}" x1="${pad.l}" x2="${W - pad.r}" y1="${Y(v)}" y2="${Y(v)}"/><text x="${pad.l - 8}" y="${Y(v) + 4}" text-anchor="end">${sign(Math.round(v))}</text>`;
    const bars = ps.map((p, i) => {
      const cx = pad.l + band * i + band / 2;
      const lbl = i % every === 0 ? `<text x="${cx}" y="${H - 8}" text-anchor="middle">${esc(GRAN[gran].short(p.key))}</text>` : "";
      const mk = p.net ? `<path class="mk" d="${colPath(cx - bw / 2, bw, Y(0), Y(p.net))}" fill="${p.net > 0 ? "var(--up)" : "var(--down)"}"/>` : "";
      const direct = (p === maxP && p.net > 0) || (p === minP && p.net < 0)
        ? `<text x="${cx}" y="${p.net > 0 ? Y(p.net) - 7 : Y(p.net) + 15}" text-anchor="middle" style="fill:var(--ink);font-weight:700">${sign(p.net)}</text>` : "";
      return `<g><rect class="hit" data-i="${i}" x="${pad.l + band * i}" y="${pad.t}" width="${band}" height="${H - pad.t - pad.b}" tabindex="0"/>${mk}${direct}${lbl}</g>`;
    }).join("");
    host.innerHTML = `<svg class="chart" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="Điểm thay đổi mỗi kỳ">${g}${bars}</svg>
      <p class="note">Bấm một cột để mở chi tiết kỳ đó. Chỉ ghi số ở cột cao nhất / thấp nhất — số các kỳ khác có trong tooltip và nút Bảng.</p>`;
    $$(".hit", host).forEach((el) => {
      const p = ps[+el.dataset.i];
      hoverable(el, () => ({
        head: GRAN[gran].label(p.key),
        rows: [
          { color: p.net >= 0 ? "var(--up)" : "var(--down)", value: `${sign(p.net)} điểm`, label: "tổng thay đổi" },
          ...p.deltas.slice(0, 6).map((q) => ({ color: "var(--axis)", value: sign(q.delta), label: `${q.skill} ${q.from}→${q.to}%` })),
        ],
        note: `${p.logs.length} mục nhật ký · ${p.commits} commit${p.sessions ? ` · ${p.sessions} buổi xong` : ""}`,
      }));
      el.addEventListener("click", () => jumpTo(m, p.key));
    });
  };

  const jumpTo = (m, key) => {
    const list = [...m.periods].reverse().filter((p) => !p.empty);
    const idx = list.findIndex((p) => p.key === key); if (idx < 0) return;
    if (idx >= limit) { limit = idx + 1; drawPeriods(m); }
    const el = document.getElementById("p-" + key); if (!el) return;
    el.open = true; el.scrollIntoView({ behavior: "smooth", block: "center" });
    el.classList.add("flash"); setTimeout(() => el.classList.remove("flash"), 1300);
  };

  const drawKey = () => {
    $("#tl-skills").innerHTML = names.map((s) => {
      const sl = slotOf.get(s);
      return `<button class="chip" type="button" data-s="${esc(s)}" aria-pressed="${sl != null}"><span class="k" style="background:${sl != null ? SLOTS[sl] : "var(--muted-line)"}"></span>${esc(s)} <span class="faint tnum">${valueAt(series.get(s), TODAY)}%</span></button>`;
    }).join("");
  };

  const drawLines = (m) => {
    const host = $("#tl-lines");
    const sel = names.filter((s) => slotOf.has(s));
    if (linesTable) {
      const cols = sel.length ? sel : names.slice(0, 3);
      host.innerHTML = `<div class="tbl-wrap"><table class="data"><thead><tr><th>Cuối kỳ</th>${cols.map((s) => `<th class="n">${esc(s)}</th>`).join("")}</tr></thead><tbody>
        ${[...m.periods].reverse().map((p) => `<tr><td>${esc(GRAN[gran].label(p.key))}</td>${cols.map((s) => `<td class="n">${valueAt(series.get(s), p.end)}%</td>`).join("")}</tr>`).join("")}
      </tbody></table></div>`;
      return;
    }
    const W = Math.max(300, host.clientWidth), H = 300, pad = { l: 40, r: sel.length ? 150 : 16, t: 14, b: 30 };
    const t0 = parse(m.start).getTime(), t1 = today.getTime();
    const X = (s) => pad.l + ((parse(s).getTime() - t0) / Math.max(DAY, t1 - t0)) * (W - pad.l - pad.r);
    const Y = (v) => pad.t + (1 - v / 100) * (H - pad.t - pad.b);
    let g = "";
    for (let v = 0; v <= 100; v += 20) g += `<line class="${v ? "grid" : "base"}" x1="${pad.l}" x2="${W - pad.r}" y1="${Y(v)}" y2="${Y(v)}"/><text x="${pad.l - 8}" y="${Y(v) + 4}" text-anchor="end">${v}%</text>`;
    const tickEvery = Math.ceil(m.periods.length / Math.max(3, Math.floor((W - pad.l - pad.r) / 72)));
    let lastX = -1e9;
    m.periods.forEach((p, i) => {
      if (i % tickEvery) return;
      const s = [p.key.length === 4 ? `${p.key}-01-01` : p.key.length === 7 ? `${p.key}-01` : p.key, m.start].sort()[1];
      if (X(s) - lastX < 44) return; lastX = X(s);
      g += `<text x="${X(s)}" y="${H - 8}" text-anchor="middle">${esc(GRAN[gran].short(p.key))}</text>`;
    });
    const pathOf = (s) => {
      const { pts, before } = series.get(s);
      let dd = `M${X(pts[0].date)},${Y(before)}`;
      for (const p of pts) dd += ` H${X(p.date)} V${Y(p.v)}`;
      return dd + ` H${X(TODAY)}`;
    };
    const ctx = names.filter((s) => !slotOf.has(s)).map((s) => `<path d="${pathOf(s)}" fill="none" stroke="var(--muted-line)" stroke-width="2" stroke-linejoin="round"/>`).join("");
    // nhãn cuối đường: chỉ khi các đầu cách nhau đủ xa, nếu không thì để chip + tooltip lo
    const ends = sel.map((s) => ({ s, y: Y(valueAt(series.get(s), TODAY)) })).sort((a, b) => a.y - b.y);
    const apart = ends.every((e, i) => !i || e.y - ends[i - 1].y >= 16);
    const hi = sel.map((s) => {
      const c = SLOTS[slotOf.get(s)], v = valueAt(series.get(s), TODAY);
      const dots = series.get(s).pts.filter((p) => p.src === "log").map((p) => `<circle cx="${X(p.date)}" cy="${Y(p.v)}" r="3" fill="${c}" stroke="var(--surface)" stroke-width="1.5"/>`).join("");
      return `<path d="${pathOf(s)}" fill="none" stroke="${c}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>${dots}
        <circle cx="${X(TODAY)}" cy="${Y(v)}" r="4.5" fill="${c}" stroke="var(--surface)" stroke-width="2"/>
        ${apart ? `<text x="${X(TODAY) + 10}" y="${Y(v) + 4}" style="fill:var(--ink);font-weight:600">${esc(s.length > 16 ? s.slice(0, 15) + "…" : s)} ${v}%</text>` : ""}`;
    }).join("");
    host.innerHTML = `<svg class="chart" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="% kỹ năng theo thời gian">${g}${ctx}${hi}
      <line class="xhair" id="xh" x1="0" x2="0" y1="${pad.t}" y2="${H - pad.b}" visibility="hidden"/>
      <rect id="xh-hit" x="${pad.l}" y="${pad.t}" width="${W - pad.l - pad.r}" height="${H - pad.t - pad.b}" fill="transparent"/></svg>`;
    const hit = $("#xh-hit", host), xh = $("#xh", host);
    const snapDates = m.periods.map((p) => p.end);
    hit.addEventListener("pointermove", (e) => {
      const r = hit.getBoundingClientRect();
      const t = t0 + ((e.clientX - r.left) / r.width) * (t1 - t0);
      const day = snapDates.reduce((a, s) => (Math.abs(parse(s) - t) < Math.abs(parse(a) - t) ? s : a), snapDates[0]);
      const px = X(day); xh.setAttribute("x1", px); xh.setAttribute("x2", px); xh.setAttribute("visibility", "visible");
      const pk = m.periods.find((p) => p.end === day);
      const rows = names.map((s) => ({ s, v: valueAt(series.get(s), day) })).sort((a, b) => (slotOf.has(b.s) - slotOf.has(a.s)) || b.v - a.v)
        .map(({ s, v }) => ({ color: slotOf.has(s) ? SLOTS[slotOf.get(s)] : "var(--muted-line)", value: `${v}%`, label: s }));
      tip.show(e, { head: `${GRAN[gran].label(pk.key)} · cuối kỳ`, rows });
    });
    hit.addEventListener("pointerleave", () => { tip.hide(); xh.setAttribute("visibility", "hidden"); });
  };

  const drawPeriods = (m) => {
    const list = [...m.periods].reverse().filter((p) => !p.empty);
    $("#tl-count").textContent = `${list.length} kỳ có hoạt động`;
    $("#tl-periods").innerHTML = list.slice(0, limit).map((p, i) => `
      <details class="period" id="p-${esc(p.key)}" ${i === 0 ? "open" : ""}>
        <summary>
          <span class="p-label">${esc(GRAN[gran].label(p.key))}</span>
          <span class="p-chips">${p.deltas.slice(0, 4).map((q) => `<span class="dchip"><b class="${q.delta > 0 ? "up" : "down"}">${sign(q.delta)}</b>${esc(q.skill)}</span>`).join("")}${p.deltas.length > 4 ? `<span class="faint">+${p.deltas.length - 4} mảng</span>` : ""}</span>
          <span class="p-stats">${p.logs.length ? `<span><b>${p.logs.length}</b> mục</span>` : ""}${p.sessions ? `<span><b>${p.sessions}</b> buổi</span>` : ""}${p.commits ? `<span><b>${p.commits}</b> commit</span>` : ""}</span>
        </summary>
        <div class="p-body">
          ${p.deltas.length ? `<div class="tbl-wrap"><table class="data"><thead><tr><th>Kỹ năng</th><th class="n">Trước</th><th class="n">Sau</th><th class="n">Đổi</th></tr></thead><tbody>${p.deltas.map((q) => `<tr><td>${esc(q.skill)}</td><td class="n">${q.from}%</td><td class="n"><b>${q.to}%</b></td><td class="n">${sign(q.delta)}</td></tr>`).join("")}</tbody></table></div>` : ""}
          ${p.logs.map((l) => `<div class="p-log"><span class="d">${fmtDM(l.date)}</span><div><b>${esc(l.title)}</b> ${l.change ? `<span class="chg ${/(\d+)\s*%?\s*→\s*(\d+)/.test(l.change) && [...l.change.matchAll(/(\d+)\s*%?\s*→\s*(\d+)/g)].some((q) => +q[2] < +q[1]) ? "down" : "up"}">${esc(l.change)}</span>` : ""}<div class="w">${esc(l.what)}</div></div></div>`).join("") || `<div class="muted">Không có mục nhật ký — chỉ có commit.</div>`}
        </div>
      </details>`).join("") || `<div class="muted">Chưa có dữ liệu.</div>`;
    $("#tl-more").hidden = list.length <= limit;
  };

  let model;
  const draw = () => {
    model = timelineModel(d, gran);
    const tot = model.periods.reduce((n, p) => n + p.net, 0);
    $("#tl-sum").textContent = `${model.periods.length} kỳ · tổng ${sign(tot)} điểm`;
    drawBars(model); drawKey(); drawLines(model); drawPeriods(model);
  };
  $("#gran").addEventListener("click", (e) => {
    const b = e.target.closest("[data-g]"); if (!b) return;
    gran = b.dataset.g; limit = 8;
    $$("#gran button").forEach((q) => q.setAttribute("aria-selected", String(q === b)));
    draw();
  });
  $("#tl-skills").addEventListener("click", (e) => {
    const b = e.target.closest("[data-s]"); if (!b) return;
    const s = b.dataset.s;
    if (slotOf.has(s)) { slotOf.delete(s); order.splice(order.indexOf(s), 1); }
    else {
      if (slotOf.size >= 3) { const old = order.shift(); const free = slotOf.get(old); slotOf.delete(old); slotOf.set(s, free); }
      else slotOf.set(s, [0, 1, 2].find((i) => ![...slotOf.values()].includes(i)));
      order.push(s);
    }
    drawKey(); drawLines(model);
  });
  $("#bars-tbl").addEventListener("click", (e) => { barsTable = !barsTable; e.currentTarget.setAttribute("aria-pressed", barsTable); drawBars(model); });
  $("#lines-tbl").addEventListener("click", (e) => { linesTable = !linesTable; e.currentTarget.setAttribute("aria-pressed", linesTable); drawLines(model); });
  $("#tl-more").addEventListener("click", () => { limit += 10; drawPeriods(model); });
  let rt; new ResizeObserver(() => { clearTimeout(rt); rt = setTimeout(() => { if (model) { drawBars(model); drawLines(model); } }, 120); }).observe($("#tl-bars"));
  draw();
}

// ---------- mốc ----------
function milestones(d) {
  const cps = d.checkpoints.filter((c) => c.target).sort((a, b) => a.target.localeCompare(b.target));
  if (!cps.length) return "";
  const reached = (cp) => d.sessions.some((s) => s.gate === cp.gate && s.status === "done");
  const start = parse(d.sessions.filter((s) => s.date).map((s) => s.date).sort()[0] ?? cps[0].target);
  const end = parse(d.targetDate) ?? parse(cps.at(-1).target);
  const pos = (s) => Math.min(100, Math.max(0, ((parse(s) - start) / (end - start)) * 100));
  const tp = Math.min(100, Math.max(0, ((today - start) / (end - start)) * 100));
  const state = (cp) => {
    if (reached(cp)) return { st: "pass", label: "đạt", c: "var(--good)" };
    const n = days(today, parse(cp.target));
    if (n < 0) return { st: "retest", label: `trễ ${-n} ngày`, c: "var(--warn)" };
    if (n <= 7) return { st: "in-progress", label: rel(cp.target), c: "var(--ios)" };
    return { st: "todo", label: rel(cp.target), c: "var(--axis)" };
  };
  const late = cps.filter((c) => state(c).st === "retest").length;
  const hit = cps.filter(reached).length;
  return `
  <section id="milestones">
    <div class="sec-head"><div><h2>${hit} / ${cps.length} mốc đã đạt${late ? `, ${late} mốc đã quá ngày` : ""}</h2><p>Gate phải pass trước khi mở phần sau. "Trễ" nghĩa là đã qua ngày target mà chưa có buổi gate nào được đánh dấu xong.</p></div></div>
    <div class="panel">
      <div class="track-line" role="img" aria-label="Vị trí các mốc trên trục thời gian">
        <div class="rail"></div><div class="done" style="width:${tp}%"></div>
        ${cps.map((c) => `<i class="stop" style="left:${pos(c.target)}%;--sc:${state(c).c}" title="${esc(c.gate)} · ${fmtDM(c.target)}"></i>`).join("")}
        <div class="today" style="left:${tp}%"><span>Hôm nay</span></div>
      </div>
      <div class="track-ends"><span>${fmt(iso(start))}</span><span>${fmt(iso(end))}</span></div>
      <div class="ms-grid">
        ${cps.map((c) => { const s = state(c); return `<div class="ms"><span class="when">${WD[parse(c.target).getDay()]} ${fmtDM(c.target)}</span><span>${esc(c.gate)}</span>${status(s.st, s.label)}</div>`; }).join("")}
      </div>
    </div>
  </section>`;
}

// ---------- lịch ----------
function schedule(d, x) {
  const rows = Object.entries(AREAS).map(([k, name]) => {
    const all = x.scheduled.filter((s) => s.area === k); if (!all.length) return "";
    const dn = all.filter((s) => s.status === "done").length;
    const od = all.filter((s) => s.status !== "done" && s.date <= TODAY).length;
    return `<div class="arow"><span>${name}</span>
      <div class="seg" role="img" aria-label="${name}: ${dn} xong, ${od} quá ngày, ${all.length - dn - od} sắp tới">
        ${dn ? `<i style="width:${(dn / all.length) * 100}%;background:var(--good)"></i>` : ""}${od ? `<i style="width:${(od / all.length) * 100}%;background:var(--warn)"></i>` : ""}
      </div><span class="n">${dn}/${all.length}</span></div>`;
  }).join("");
  const tiers = ["P0", "P1", "P2"].map((t) => ({ t, n: d.sessions.filter((s) => s.tier === t && s.status !== "merged").length }));
  const modes = { C: x.scheduled.filter((s) => s.mode === "C").length, H: x.scheduled.filter((s) => s.mode === "H").length };
  const tierName = { P0: "P0 bắt buộc", P1: "P1 nếu kịp", P2: "P2 sau phỏng vấn" };
  return `
  <section id="schedule">
    <div class="sec-head"><div><h2>Lịch học</h2><p>Từ <code>sessions.csv</code> + <code>Study-Calendar.md</code> trong Obsidian${d.updated.calendar ? ` · lịch sinh ngày ${fmt(d.updated.calendar)}` : ""}.</p></div></div>
    <div class="grid2">
      <div class="panel">
        <div class="panel-head"><h3>Theo mảng</h3><span class="aside"><span><span class="key" style="background:var(--good)"></span>xong</span><span><span class="key" style="background:var(--warn)"></span>quá ngày</span><span><span class="key" style="background:var(--surface-2);box-shadow:inset 0 0 0 1px var(--axis)"></span>sắp tới</span></span></div>
        ${rows}
        <div class="kv">${tiers.map((t) => `<div><b>${t.n}</b><span>${tierName[t.t]}</span></div>`).join("")}<div><b>${modes.C} / ${modes.H}</b><span>buổi C / H</span></div></div>
      </div>
      <div class="panel">
        <div class="panel-head"><h3>Sắp tới</h3><span class="aside">${x.overdue.length ? status("retest", `${x.overdue.length} buổi quá ngày chưa đánh dấu`) : ""}</span></div>
        <ul class="upcoming">
          ${x.upcoming.slice(0, 6).map((s) => `<li><span class="d"><b>${fmtDM(s.date)}</b>${WD[parse(s.date).getDay()]}</span>
            <span><span class="m"><span class="lkey" style="background:${TRACKS[d.cards.find((c) => c.id === s.card)?.track]?.color ?? "var(--axis)"};margin:0"></span>${esc(s.id)} · ${esc(s.card)} · ${esc(s.slot)}${s.tier ? ` · ${esc(s.tier)}` : ""}</span><span class="t">${esc(s.text)}</span></span></li>`).join("") || `<li class="muted">Không còn buổi nào trong lịch.</li>`}
        </ul>
      </div>
    </div>
  </section>`;
}

// ---------- hoạt động ----------
function activity(d) {
  const weeks = 30;
  const start = new Date(today); start.setDate(start.getDate() - (weeks * 7 - 1));
  start.setDate(start.getDate() - ((start.getDay() + 6) % 7));
  const lvl = (n) => (n === 0 ? 0 : n <= 2 ? 1 : n <= 5 ? 2 : n <= 10 ? 3 : 4);
  let cells = "", total = 0, active = 0, lastM = -1, lastCol = -9, col = 0, best = { n: 0, k: "" };
  for (let w = new Date(start); w <= today; w.setDate(w.getDate() + 7)) {
    const mo = w.getMonth();
    const showM = mo !== lastM && col - lastCol >= 3;
    cells += `<span class="mo">${showM ? `T${mo + 1}` : ""}</span>`;
    if (showM) lastCol = col;
    lastM = mo; col++;
    for (let i = 0; i < 7; i++) {
      const day = new Date(w); day.setDate(day.getDate() + i);
      if (day > today) { cells += `<i class="c out"></i>`; continue; }
      const k = iso(day), n = d.activity[k] ?? 0;
      total += n; if (n) active++; if (n > best.n) best = { n, k };
      cells += `<i class="c" data-l="${lvl(n)}" data-k="${k}" data-n="${n}" tabindex="${n ? 0 : -1}" aria-label="${fmt(k)}: ${n} commit"></i>`;
    }
  }
  return `
  <section id="activity">
    <div class="sec-head"><div><h2>${active} ngày có commit trong ${weeks} tuần</h2><p>Commit vào hr-core và thư mục <code>Learning/</code> của vault${best.n ? `. Ngày nhiều nhất: ${fmt(best.k)} với ${best.n} commit` : ""}.</p></div></div>
    <div class="panel">
      <div class="heat-scroll"><div class="heat" id="heat">${cells}</div></div>
      <div class="heat-foot"><span><b style="color:var(--ink)">${total}</b> commit</span>
        <span class="heat-scale">0 ${[0, 1, 2, 3, 4].map((l) => `<i style="background:var(--heat-${l})"></i>`).join("")} 11+</span></div>
    </div>
  </section>`;
}
function wireHeat() {
  const heat = $("#heat"); if (!heat) return;
  const show = (e) => {
    const c = e.target.closest(".c[data-k]"); if (!c) return;
    tip.show(e, { head: `${WD[parse(c.dataset.k).getDay()]} ${fmt(c.dataset.k)}`, rows: [{ color: `var(--heat-${c.dataset.l === "0" ? 1 : c.dataset.l})`, value: c.dataset.n, label: "commit" }] });
  };
  heat.addEventListener("pointerover", show);
  heat.addEventListener("pointermove", (e) => tip.move(e));
  heat.addEventListener("pointerleave", tip.hide);
  heat.addEventListener("focusin", show);
  heat.addEventListener("focusout", tip.hide);
}

// ---------- card board (bảng đi kèm bản đồ) ----------
function board(d) {
  const lanes = Object.entries(TRACKS).map(([k, t]) => ({ k, ...t, cards: d.cards.filter((c) => c.track === k) })).filter((l) => l.cards.length);
  const pill = (L, st) => { const s = ST[st] ?? ST.todo; return `<span class="status ${s.cls}" title="${L}: ${esc(s.vi)}">${ICON[s.icon]}${L}</span>`; };
  return `
  <section id="cards">
    <div class="sec-head"><div><h2>${d.cards.length} card trong giáo án</h2><p><b>C</b> = hiểu và giải thích được (đọc, trace, dry-run). <b>H</b> = tự build và chạy được trên máy. Bấm một card để xem evidence, retest và các buổi trong lịch.</p></div></div>
    <div class="board">
      ${lanes.map((l) => `
        <div class="panel">
          <div class="lane-head"><span class="lkey" style="background:${l.color}"></span><h3>${esc(l.name)}</h3><span class="aside">${l.cards.filter((c) => c.c === "pass" && c.h === "pass").length}/${l.cards.length} xong</span></div>
          ${l.cards.map((c) => `<button class="cardbtn" type="button" data-card="${esc(c.id)}"><span class="id">${esc(c.id)}</span><span class="tt" title="${esc(c.title)}">${esc(c.title)}</span><span class="ch">${pill("C", c.c)}${pill("H", c.h)}</span></button>`).join("")}
        </div>`).join("")}
    </div>
  </section>`;
}
function wireBoard(d) {
  $$(".cardbtn").forEach((b) => b.addEventListener("click", () => openCard(d, b.dataset.card)));
  const dlg = $("#card-dialog");
  dlg.addEventListener("click", (e) => { if (e.target === dlg) dlg.close(); });
}
function openCard(d, id) {
  tip.hide();
  const c = d.cards.find((q) => q.id === id); if (!c) return;
  const t = TRACKS[c.track] ?? { name: c.track, color: "var(--axis)" };
  const sess = d.sessions.filter((s) => s.card === c.id && s.status !== "merged").sort((a, b) => (a.date ?? "9").localeCompare(b.date ?? "9"));
  const logs = d.sessionLog.filter((l) => l.card.startsWith(c.id));
  const retest = d.retest.filter((r) => r.card === c.id);
  $("#card-dialog-body").innerHTML = `
    <div class="row"><span class="lkey" style="background:${t.color};margin:0"></span><span class="muted" style="font-size:14px">${esc(c.id)} · ${esc(t.name)}</span></div>
    <h3>${esc(c.title)}</h3>
    <div class="row">${status(c.c, `C · ${ST[c.c]?.vi ?? c.c}`)}${status(c.h, `H · ${ST[c.h]?.vi ?? c.h}`)}</div>
    ${c.evidence ? `<div class="box"><b>Evidence</b><span class="muted">${esc(c.evidence)}</span></div>` : ""}
    ${logs.map((l) => `<div class="box"><b>${fmt(l.date)} · ${esc(l.card)}${l.minutes ? ` · ${l.minutes} phút` : ""}</b><div class="muted">${esc(l.note)}</div><div>${esc(l.result)}</div></div>`).join("")}
    ${retest.length ? `<div class="box"><b>Chờ retest</b>${retest.map((r) => `<div class="muted">• ${esc(r.question)} <span class="faint">(hạn ${fmtDM(r.due1)} và ${fmtDM(r.due2)})</span></div>`).join("")}</div>` : ""}
    <div class="box"><b>Buổi học trong lịch · ${sess.length}</b>
      <ul class="sess">${sess.map((s) => `<li><span class="muted tnum">${s.date ? `${WD[parse(s.date).getDay()]} ${fmtDM(s.date)}` : "chưa xếp"}</span><span>${esc(s.text)}${s.gate ? ` <b>→ ${esc(s.gate)}</b>` : ""}</span>${status(s.status)}</li>`).join("") || `<li class="muted">—</li>`}</ul>
    </div>`;
  $("#card-dialog").showModal();
}

// ---------- nhật ký ----------
function log(d) {
  const items = allLog(d);
  const domains = [...new Set(items.map((l) => l.title.split(" / ")[0]))];
  return `
  <section id="log">
    <div class="sec-head"><div><h2>Nhật ký tiến bộ</h2><p>Mỗi dòng ghi điều gì làm con số thay đổi — ${items.length} mục.</p></div>
      <input class="search" id="log-q" type="search" placeholder="Tìm trong nhật ký" aria-label="Tìm trong nhật ký"></div>
    <div class="logbar" id="log-chips">
      <button class="chip" type="button" aria-pressed="true" data-dom="">Tất cả</button>
      ${domains.map((dm) => `<button class="chip" type="button" aria-pressed="false" data-dom="${esc(dm)}">${esc(dm)}</button>`).join("")}
    </div>
    <div class="panel"><ul class="log" id="log-list"></ul><button class="btn more" id="log-more" type="button" hidden>Xem thêm</button></div>
  </section>`;
}
function wireLog(d) {
  const items = allLog(d);
  let dom = "", q = "", limit = 12;
  const draw = () => {
    const f = items.filter((l) => (!dom || l.title.startsWith(dom)) && (!q || `${l.title} ${l.what} ${l.change}`.toLowerCase().includes(q)));
    $("#log-list").innerHTML = f.slice(0, limit).map((l) => {
      const down = [...(l.change ?? "").matchAll(/(\d+)\s*%?\s*→\s*(\d+)/g)].some((m) => +m[2] < +m[1]);
      return `<li><span class="d">${fmt(l.date)}</span><div><div class="h">${esc(l.title)}${l.change ? `<span class="chg ${down ? "down" : "up"}">${esc(l.change)}</span>` : ""}<span class="src">${esc(l.src)}</span></div><div class="w">${esc(l.what)}</div></div></li>`;
    }).join("") || `<li class="muted">Không có mục nào khớp.</li>`;
    $("#log-more").hidden = f.length <= limit;
  };
  $("#log-chips").addEventListener("click", (e) => {
    const b = e.target.closest("[data-dom]"); if (!b) return;
    dom = b.dataset.dom; limit = 12;
    $$("#log-chips .chip").forEach((c) => c.setAttribute("aria-pressed", String(c === b)));
    draw();
  });
  $("#log-q").addEventListener("input", (e) => { q = e.target.value.trim().toLowerCase(); limit = 12; draw(); });
  $("#log-more").addEventListener("click", () => { limit += 20; draw(); });
  draw();
}

function footer(d) {
  const gen = new Date(d.generatedAt);
  const ago = days(parse(iso(gen)), today);
  const u = d.updated;
  return `<span>Sync lúc ${gen.toLocaleString("vi-VN")}${ago > 0 ? ` (${ago} ngày trước)` : ""} · nguồn: hr-core <code>PROGRESS.md</code> (${fmt(u.progress)}), Obsidian <code>Learning/</code> — tracker ${fmt(u.tracker)}, resume ${fmt(u.resume)}</span>
    <span>Cập nhật bằng <code>.\\sync.ps1 -Push</code></span>`;
}
