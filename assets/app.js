// Learning Progress — render data/progress.json (sinh bởi scripts/sync.mjs)

const TRACKS = {
  android: { name: "Android", color: "var(--android)" },
  ios: { name: "iOS", color: "var(--ios)" },
  rn: { name: "React Native · Expo", color: "var(--rn)" },
  backend: { name: "Backend", color: "var(--backend)" },
  web: { name: "Web", color: "var(--web)" },
  review: { name: "Review · Interview", color: "var(--review)" },
};
const AREAS = {
  mobile: { name: "Mobile", color: "var(--android)" },
  backend: { name: "Backend", color: "var(--backend)" },
  web: { name: "Web", color: "var(--web)" },
  review: { name: "Review", color: "var(--review)" },
};
const STATUS_VI = { todo: "todo", "in-progress": "đang học", retest: "retest", pass: "pass", blocked: "blocked", done: "xong", merged: "gộp" };

const $ = (sel, el = document) => el.querySelector(sel);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const DAY = 86400000;
const today = (() => { const d = new Date(); d.setHours(0, 0, 0, 0); return d; })();
const parse = (iso) => (iso ? new Date(iso + "T00:00:00") : null);
const fmt = (s) => (s ? `${s.slice(8, 10)}/${s.slice(5, 7)}/${s.slice(0, 4)}` : "—");
const fmtDM = (s) => (s ? `${s.slice(8, 10)}/${s.slice(5, 7)}` : "—");
const daysBetween = (a, b) => Math.round((b - a) / DAY);
const WEEKDAY = ["CN", "T2", "T3", "T4", "T5", "T6", "T7"];
const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

function rel(isoDate) {
  const n = daysBetween(today, parse(isoDate));
  if (n === 0) return "hôm nay";
  if (n === 1) return "ngày mai";
  if (n === -1) return "hôm qua";
  return n > 0 ? `còn ${n} ngày` : `${-n} ngày trước`;
}
function levelOf(p, rubric) {
  let lvl = rubric[0];
  for (const r of rubric) if (p >= r.percent) lvl = r;
  return lvl;
}
function barColor(p) {
  if (p >= 60) return "linear-gradient(90deg, var(--ok), color-mix(in srgb, var(--ok) 70%, var(--rn)))";
  if (p >= 25) return "linear-gradient(90deg, var(--accent), var(--accent-2))";
  return "linear-gradient(90deg, color-mix(in srgb, var(--accent) 55%, var(--idle)), var(--accent))";
}

// ---------- boot ----------
document.getElementById("theme").addEventListener("click", () => {
  const cur = document.documentElement.dataset.theme
    || (matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark");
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
    $("#app").innerHTML = `<div class="error">Không tải được <code>data/progress.json</code> (${esc(e.message)}).<br>
      Chạy <code>npm run sync</code> rồi mở qua server (<code>npm run dev</code>) — trình duyệt chặn fetch từ <code>file://</code>.</div>`;
  });

// ---------- render ----------
function render(d) {
  document.title = d.title || "Learning Progress";
  $("#title").textContent = d.title || "Learning Progress";
  $("#subtitle").textContent = d.subtitle || "";

  const ctx = derive(d);
  $("#app").innerHTML = [
    hero(d, ctx), focus(d, ctx), skills(d), board(d, ctx), milestones(d, ctx), schedule(d, ctx), timeline(d), activity(d), log(d),
  ].join("");
  $("#footer").innerHTML = footer(d);

  // animate bars after first paint
  requestAnimationFrame(() => requestAnimationFrame(() => {
    document.querySelectorAll("[data-w]").forEach((el) => { el.style.width = el.dataset.w; });
    document.querySelectorAll("[data-dash]").forEach((el) => { el.style.strokeDashoffset = el.dataset.dash; });
  }));
  wireBoard(d, ctx);
  wireLog(d);
  wireTimeline(d);
  // nội dung vẽ sau khi load nên phải tự cuộn tới #anchor
  if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView();
}

function derive(d) {
  const scheduled = d.sessions.filter((s) => s.date && s.status !== "merged" && s.tier !== "P2");
  const done = scheduled.filter((s) => s.status === "done");
  const due = scheduled.filter((s) => parse(s.date) <= today);
  const overdue = due.filter((s) => s.status !== "done");
  const upcoming = scheduled.filter((s) => s.status !== "done" && parse(s.date) >= today).sort((a, b) => a.date.localeCompare(b.date));
  const next = overdue.sort((a, b) => a.date.localeCompare(b.date))[0] ?? upcoming[0];
  const cPass = d.cards.filter((c) => c.c === "pass").length;
  const hPass = d.cards.filter((c) => c.h === "pass").length;
  const started = d.cards.filter((c) => c.c !== "todo" || c.h !== "todo").length;
  const retestOpen = d.retest.filter((r) => !r.result || r.result === "—").length;
  return { scheduled, done, due, overdue, upcoming, next, cPass, hPass, started, retestOpen };
}

function hero(d, x) {
  const target = parse(d.targetDate);
  const left = target ? daysBetween(today, target) : null;
  const r = 40, C = 2 * Math.PI * r, j = d.journey ?? 0;
  const pace = x.due.length ? Math.round((x.done.length / x.due.length) * 100) : 100;
  const totalCards = d.cards.length;
  return `
  <section class="grid g-4" style="margin-top:0">
    <div class="panel stat reveal">
      <div class="stat-label">Hành trình tổng</div>
      <div class="stat-row">
        <svg class="ring" viewBox="0 0 100 100" aria-hidden="true">
          <defs><linearGradient id="ringGrad" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="var(--accent)"/><stop offset="1" stop-color="var(--accent-2)"/></linearGradient></defs>
          <circle class="track" cx="50" cy="50" r="${r}"/>
          <circle class="bar" cx="50" cy="50" r="${r}" stroke-dasharray="${C}" stroke-dashoffset="${C}" data-dash="${C * (1 - j / 100)}"/>
        </svg>
        <div><div class="stat-value num">${j}<small>%</small></div><div class="muted" style="font-size:13px">curriculum hr-core</div></div>
      </div>
      <div class="stat-foot">Độ sâu <i>hiểu nền tảng</i>, không phải số feature đã ship.</div>
    </div>

    <div class="panel stat reveal" style="animation-delay:.05s">
      <div class="stat-label">Đến mốc ôn xong</div>
      <div class="stat-value num">${left ?? "—"}<small> ngày</small></div>
      <div class="muted" style="font-size:13px">mục tiêu <b style="color:var(--text)">${fmt(d.targetDate)}</b>${d.planBDate ? ` · Plan B ${fmt(d.planBDate)}` : ""}</div>
      <div class="stat-foot">${x.upcoming.length} buổi còn trong lịch</div>
    </div>

    <div class="panel stat reveal" style="animation-delay:.1s">
      <div class="stat-label">Buổi học</div>
      <div class="stat-value num">${x.done.length}<small> / ${x.scheduled.length}</small></div>
      <div class="mini-bar" title="xong · quá ngày chưa xong · sắp tới">
        <span style="width:${(x.done.length / x.scheduled.length) * 100 || 0}%;background:var(--ok)"></span>
        <span style="width:${(x.overdue.length / x.scheduled.length) * 100 || 0}%;background:var(--warn)"></span>
      </div>
      <div class="stat-foot">Nhịp: <b style="color:${pace >= 70 ? "var(--ok)" : "var(--warn)"}">${pace}%</b> buổi đến hạn đã xong (ngưỡng 70%)</div>
    </div>

    <div class="panel stat reveal" style="animation-delay:.15s">
      <div class="stat-label">Card (C / H)</div>
      <div class="stat-value num">${x.cPass}<small> C</small> · ${x.hPass}<small> H</small></div>
      <div class="muted" style="font-size:13px">pass trên ${totalCards} card · ${x.started} đã mở</div>
      <div class="stat-foot">${x.retestOpen ? `<span style="color:var(--warn)">●</span> ${x.retestOpen} câu chờ retest` : "Không có câu chờ retest"}</div>
    </div>
  </section>`;
}

function focus(d, x) {
  const n = x.next;
  const nextHtml = n
    ? `<div class="next"><span class="muted">${parse(n.date) < today ? "Buổi chưa xong sớm nhất:" : "Buổi kế:"}</span> <b>${esc(n.id)}</b> · ${WEEKDAY[parse(n.date).getDay()]} ${fmtDM(n.date)}
       <span class="faint">(${rel(n.date)})</span><br><span class="muted">${esc(n.text)}</span></div>`
    : "";
  return `
  <div class="panel focus reveal" style="animation-delay:.2s">
    <span class="pulse" aria-hidden="true"></span>
    <div>
      <div class="focus-main">Đang học: ${esc(d.focus || "—")}</div>
      ${d.tagline ? `<div class="focus-sub">${esc(d.tagline)}</div>` : ""}
    </div>
    ${nextHtml}
  </div>`;
}

function skills(d) {
  const sorted = [...d.skills].sort((a, b) => b.percent - a.percent);
  const rows = sorted.map((s) => {
    const lv = d.rubric.length ? levelOf(s.percent, d.rubric) : null;
    return `
      <div class="bar-row" title="${esc(s.movedBy)}">
        <div class="name">${esc(s.domain)}</div>
        <div class="bar"><span data-w="${s.percent}%" style="background:${barColor(s.percent)}"></span><i class="ticks"></i></div>
        <div class="val num">${s.percent}%</div>
        <div class="sub">${lv && lv.level !== "—" ? `<b style="color:var(--muted)">${esc(lv.level)}</b> · ` : ""}${esc(s.movedBy)}</div>
      </div>`;
  }).join("");
  const phases = d.phases.map((p) => `
      <div class="bar-row" title="${esc(p.note)}">
        <div class="name">${esc(p.name.replace(/^\d+\s*·\s*/, ""))}</div>
        <div class="bar"><span data-w="${p.percent}%" style="background:${barColor(p.percent)}"></span><i class="ticks"></i></div>
        <div class="val num">${p.percent}%</div>
        ${p.note ? `<div class="sub">${esc(p.note)}</div>` : ""}
      </div>`).join("");
  const rubric = d.rubric.length
    ? `<div class="rubric">${d.rubric.map((r) => `<div><b>${r.percent}% ${esc(r.level === "—" ? "" : r.level)}</b><span class="muted">${esc(r.desc)}</span></div>`).join("")}</div>`
    : "";
  return `
  <section id="skills">
    <div class="section-head">
      <div><h2>Kỹ năng</h2><p class="muted">Độ sâu hiểu nền tảng theo từng mảng — số có thể <i>giảm</i> khi retest cho thấy hiểu chưa chắc.</p></div>
    </div>
    <div class="grid g-2">
      <div class="panel"><h3>Theo domain <span class="muted">${d.skills.length} mảng</span></h3><div class="bars">${rows}</div></div>
      <div class="panel"><h3>Theo phase <span class="muted">curriculum hr-core</span></h3><div class="bars">${phases}</div>${rubric}</div>
    </div>
  </section>`;
}

function board(d) {
  const groups = Object.keys(TRACKS).map((k) => ({ k, ...TRACKS[k], cards: d.cards.filter((c) => c.track === k) })).filter((g) => g.cards.length);
  const pill = (label, st) => `<span class="pill s-${esc(st)}" title="${label}: ${esc(STATUS_VI[st] ?? st)}">${label}</span>`;
  const legend = ["todo", "in-progress", "retest", "pass", "blocked"].map((s) => `<span><i class="dot s-${s}" style="background:var(--sc)"></i>${STATUS_VI[s]}</span>`).join("");
  return `
  <section id="cards">
    <div class="section-head">
      <div><h2>Giáo án · ${d.cards.length} card</h2><p class="muted"><b>C</b> = hiểu & giải thích (đọc, trace, dry-run) · <b>H</b> = tự build & chạy được trên máy. Bấm vào card để xem chi tiết.</p></div>
      <div class="legend">${legend}</div>
    </div>
    <div class="board">
      ${groups.map((g) => {
        const passed = g.cards.filter((c) => c.c === "pass" && c.h === "pass").length;
        return `
        <div class="panel track" style="--tc:${g.color}">
          <div class="track-head"><span class="swatch" style="background:${g.color}"></span><h3>${esc(g.name)}</h3><span class="count">${passed}/${g.cards.length} xong</span></div>
          <div class="cards">
            ${g.cards.map((c) => `
              <button class="card" type="button" data-card="${esc(c.id)}" style="--tc:${g.color}">
                <span class="cid">${esc(c.id)}</span>
                <span class="ctitle" title="${esc(c.title)}">${esc(c.title)}</span>
                <span class="ch">${pill("C", c.c)}${pill("H", c.h)}</span>
              </button>`).join("")}
          </div>
        </div>`;
      }).join("")}
    </div>
  </section>`;
}

function wireBoard(d) {
  const dlg = $("#card-dialog");
  document.querySelectorAll("[data-card]").forEach((btn) => btn.addEventListener("click", () => {
    const c = d.cards.find((x) => x.id === btn.dataset.card);
    const t = TRACKS[c.track] ?? { name: c.track, color: "var(--accent)" };
    const sess = d.sessions.filter((s) => s.card === c.id && s.status !== "merged").sort((a, b) => (a.date ?? "9").localeCompare(b.date ?? "9"));
    const logs = d.sessionLog.filter((l) => l.card.startsWith(c.id));
    const retest = d.retest.filter((r) => r.card === c.id);
    $("#card-dialog-body").innerHTML = `
      <div class="row"><span class="pill" style="--sc:${t.color}">${esc(c.id)}</span><span class="muted" style="font-size:13px">${esc(t.name)}</span></div>
      <h3>${esc(c.title)}</h3>
      <div class="row">
        <span class="pill s-${esc(c.c)}">C · ${esc(STATUS_VI[c.c] ?? c.c)}</span>
        <span class="pill s-${esc(c.h)}">H · ${esc(STATUS_VI[c.h] ?? c.h)}</span>
      </div>
      ${c.evidence ? `<div class="box"><b>Evidence</b><div class="muted">${esc(c.evidence)}</div></div>` : ""}
      ${logs.map((l) => `<div class="box"><b>${fmt(l.date)} · ${esc(l.card)}</b>${l.minutes ? ` <span class="faint">${l.minutes}′</span>` : ""}<div class="muted">${esc(l.note)}</div><div>${esc(l.result)}</div></div>`).join("")}
      ${retest.length ? `<div class="box"><b>Retest</b>${retest.map((r) => `<div class="muted">• ${esc(r.question)} <span class="faint">(hạn ${fmtDM(r.due1)} · ${fmtDM(r.due2)})</span></div>`).join("")}</div>` : ""}
      <div class="box"><b>Buổi học trong lịch</b> <span class="faint">${sess.length}</span>
        <ul class="sess">${sess.map((s) => `
          <li><span class="mono">${s.date ? WEEKDAY[parse(s.date).getDay()] + " " + fmtDM(s.date) : "chưa xếp"}</span>
              <span class="mono">${esc(s.id)}</span>
              <span>${esc(s.text)}${s.gate ? ` <b style="color:var(--accent)">→ ${esc(s.gate)}</b>` : ""}</span>
              <span class="pill s-${esc(s.status)}">${esc(STATUS_VI[s.status] ?? s.status)}</span></li>`).join("") || `<li class="muted">—</li>`}
        </ul>
      </div>`;
    dlg.showModal();
  }));
  dlg.addEventListener("click", (e) => { if (e.target === dlg) dlg.close(); });
}

function milestones(d, x) {
  const cps = [...d.checkpoints].filter((c) => c.target).sort((a, b) => a.target.localeCompare(b.target));
  if (!cps.length) return "";
  const reached = (cp) => d.sessions.some((s) => s.gate === cp.gate && s.status === "done");
  const start = parse(d.sessions.filter((s) => s.date).map((s) => s.date).sort()[0] ?? cps[0].target);
  const end = parse(d.targetDate) ?? parse(cps.at(-1).target);
  const pos = (date) => Math.min(100, Math.max(0, ((parse(date) - start) / (end - start)) * 100));
  const todayPos = Math.min(100, Math.max(0, ((today - start) / (end - start)) * 100));
  const stateOf = (cp) => {
    if (reached(cp)) return { cls: "passed", sc: "var(--ok)", tag: "đạt" };
    const n = daysBetween(today, parse(cp.target));
    if (n < 0) return { cls: "", sc: "var(--warn)", tag: `trễ ${-n} ngày` };
    if (n <= 7) return { cls: "", sc: "var(--info)", tag: rel(cp.target) };
    return { cls: "", sc: "var(--faint)", tag: rel(cp.target) };
  };
  return `
  <section id="milestones">
    <div class="section-head">
      <div><h2>Mốc kiểm tra</h2><p class="muted">Gate phải pass trước khi mở phần sau. Màu cam = đã qua ngày target nhưng chưa ghi nhận đạt.</p></div>
    </div>
    <div class="panel">
      <div class="timeline">
        <div class="tl-line"><div class="tl-fill" style="width:${todayPos}%"></div></div>
        ${cps.map((cp) => { const s = stateOf(cp); return `<i class="tl-dot" style="left:${pos(cp.target)}%;--sc:${s.sc}" title="${esc(cp.gate)} · ${fmtDM(cp.target)}"></i>`; }).join("")}
        <div class="tl-today" style="left:${todayPos}%"><span>Hôm nay</span></div>
        <div class="tl-ends"><span>${fmt(iso(start))}</span><span>${fmt(iso(end))} 🎯</span></div>
      </div>
      <div class="ms-list">
        ${cps.map((cp) => { const s = stateOf(cp); return `
          <div class="ms ${s.cls}"><span class="when">${WEEKDAY[parse(cp.target).getDay()]} ${fmtDM(cp.target)}</span>
          <span class="what">${esc(cp.gate)}</span><span class="tag" style="--sc:${s.sc}">${esc(s.tag)}</span></div>`; }).join("")}
      </div>
    </div>
  </section>`;
}

function schedule(d, x) {
  const rows = Object.entries(AREAS).map(([k, a]) => {
    const all = x.scheduled.filter((s) => s.area === k);
    if (!all.length) return "";
    const dn = all.filter((s) => s.status === "done").length;
    const od = all.filter((s) => s.status !== "done" && parse(s.date) <= today).length;
    return `
      <div class="area-row">
        <span><i class="dot" style="background:${a.color}"></i> ${a.name}</span>
        <div class="mini-bar" title="${dn} xong · ${od} quá ngày · ${all.length - dn - od} sắp tới">
          <span style="width:${(dn / all.length) * 100}%;background:var(--ok)"></span>
          <span style="width:${(od / all.length) * 100}%;background:var(--warn)"></span>
        </div>
        <span class="val num">${dn}/${all.length}</span>
      </div>`;
  }).join("");
  const tiers = ["P0", "P1", "P2"].map((t) => ({ t, n: d.sessions.filter((s) => s.tier === t && s.status !== "merged").length }));
  const modes = { C: x.scheduled.filter((s) => s.mode === "C").length, H: x.scheduled.filter((s) => s.mode === "H").length };
  const up = x.upcoming.slice(0, 6);
  return `
  <section id="schedule">
    <div class="section-head">
      <div><h2>Lịch học</h2><p class="muted">Từ <code>sessions.csv</code> + <code>Study-Calendar.md</code> trong Obsidian · ${d.updated.calendar ? "lịch sinh ngày " + fmt(d.updated.calendar) : ""}</p></div>
      <div class="legend"><span><i class="dot" style="background:var(--ok)"></i>xong</span><span><i class="dot" style="background:var(--warn)"></i>quá ngày</span><span><i class="dot" style="background:var(--surface-2);outline:1px solid var(--border)"></i>sắp tới</span></div>
    </div>
    <div class="grid g-2">
      <div class="panel">
        <h3>Theo mảng <span class="muted">${x.scheduled.length} buổi P0 + P1</span></h3>
        ${rows}
        <div class="kv">
          ${tiers.map((t) => `<div><b class="num">${t.n}</b><span class="muted">${t.t} ${t.t === "P0" ? "bắt buộc" : t.t === "P1" ? "nếu kịp" : "sau phỏng vấn"}</span></div>`).join("")}
          <div><b class="num">${modes.C}/${modes.H}</b><span class="muted">buổi C / H</span></div>
        </div>
      </div>
      <div class="panel">
        <h3>Sắp tới <span class="muted">${x.overdue.length ? `${x.overdue.length} buổi quá ngày chưa đánh dấu` : ""}</span></h3>
        <ul class="upcoming">
          ${up.map((s) => `
            <li style="border-left:3px solid ${AREAS[s.area]?.color ?? "var(--accent)"}">
              <span class="d"><b>${fmtDM(s.date)}</b>${WEEKDAY[parse(s.date).getDay()]}</span>
              <span><div class="meta">${esc(s.id)} · ${esc(s.card)} · ${esc(s.slot)}${s.tier ? " · " + esc(s.tier) : ""}</div><div class="t">${esc(s.text)}</div></span>
            </li>`).join("") || `<li class="muted">Không còn buổi nào trong lịch.</li>`}
        </ul>
      </div>
    </div>
  </section>`;
}

function activity(d) {
  const weeks = 30;
  const end = new Date(today);
  const start = new Date(end); start.setDate(start.getDate() - (weeks * 7 - 1));
  start.setDate(start.getDate() - ((start.getDay() + 6) % 7)); // về thứ 2
  const lvl = (n) => (n === 0 ? 0 : n <= 2 ? 1 : n <= 5 ? 2 : n <= 10 ? 3 : 4);
  let cells = ""; let total = 0; let activeDays = 0; let lastMonth = -1;
  for (let w = new Date(start); w <= end; w.setDate(w.getDate() + 7)) {
    const m = w.getMonth();
    cells += `<span class="m">${m !== lastMonth ? `T${m + 1}` : ""}</span>`; lastMonth = m;
    for (let i = 0; i < 7; i++) {
      const day = new Date(w); day.setDate(day.getDate() + i);
      const k = iso(day); const n = d.activity[k] ?? 0;
      if (day > end) { cells += `<i class="c out"></i>`; continue; }
      total += n; if (n) activeDays++;
      cells += `<i class="c" data-l="${lvl(n)}" title="${fmt(k)}: ${n} commit"></i>`;
    }
  }
  return `
  <section id="activity">
    <div class="section-head">
      <div><h2>Hoạt động</h2><p class="muted">Commit vào hr-core và thư mục <code>Learning/</code> của vault — ${weeks} tuần gần nhất.</p></div>
    </div>
    <div class="panel">
      <div class="heat-wrap"><div class="heat">${cells}</div></div>
      <div class="heat-foot">
        <span><b style="color:var(--text)">${total}</b> commit · <b style="color:var(--text)">${activeDays}</b> ngày có hoạt động</span>
        <span class="heat-scale">ít ${[0, 1, 2, 3, 4].map((l) => `<i class="c" style="background:var(--heat-${l})"></i>`).join("")} nhiều</span>
      </div>
    </div>
  </section>`;
}

function deltaColor(change) {
  const pairs = [...(change ?? "").matchAll(/(\d+)\s*%?\s*→\s*(\d+)/g)];
  if (pairs.some((p) => Number(p[2]) < Number(p[1]))) return "var(--warn)";
  return "var(--ok)";
}
function allLog(d) {
  const a = d.log.map((l) => ({ ...l }));
  const b = d.sessionLog.map((l) => ({ date: l.date, domain: l.card, change: "", what: `${l.note} → ${l.result}`, source: "obsidian" }));
  return [...a, ...b].sort((x, y) => y.date.localeCompare(x.date));
}
function log(d) {
  const items = allLog(d);
  const domains = [...new Set(items.map((l) => l.domain.split(" / ")[0]))];
  return `
  <section id="log">
    <div class="section-head">
      <div><h2>Nhật ký tiến bộ</h2><p class="muted">Mỗi dòng ghi <i>điều gì</i> làm con số thay đổi — ${items.length} mục.</p></div>
      <div class="toolbar">
        <input class="search" id="log-q" type="search" placeholder="Tìm trong nhật ký…" aria-label="Tìm trong nhật ký">
      </div>
    </div>
    <div class="toolbar" id="log-chips">
      <button class="chip" aria-pressed="true" data-dom="">Tất cả</button>
      ${domains.map((dm) => `<button class="chip" aria-pressed="false" data-dom="${esc(dm)}">${esc(dm)}</button>`).join("")}
    </div>
    <div class="panel" style="margin-top:14px"><ul class="log" id="log-list"></ul>
      <button class="btn more" id="log-more" type="button" hidden>Xem thêm</button></div>
  </section>`;
}
function wireLog(d) {
  const items = allLog(d);
  let dom = ""; let q = ""; let limit = 12;
  const list = $("#log-list"); const more = $("#log-more");
  const draw = () => {
    const f = items.filter((l) => (!dom || l.domain.startsWith(dom)) && (!q || (l.domain + " " + l.what + " " + l.change).toLowerCase().includes(q)));
    list.innerHTML = f.slice(0, limit).map((l) => {
      const sc = l.change ? deltaColor(l.change) : "var(--accent)";
      return `<li style="--sc:${sc}">
        <span class="date">${fmt(l.date)}</span><i class="node"></i>
        <div><div class="head"><span class="domain">${esc(l.domain)}</span>${l.change ? `<span class="delta">${esc(l.change)}</span>` : ""}<span class="src">${esc(l.source)}</span></div>
        <div class="what">${esc(l.what)}</div></div></li>`;
    }).join("") || `<li class="muted">Không có mục nào khớp.</li>`;
    more.hidden = f.length <= limit;
  };
  $("#log-chips").addEventListener("click", (e) => {
    const b = e.target.closest("[data-dom]"); if (!b) return;
    dom = b.dataset.dom; limit = 12;
    document.querySelectorAll("#log-chips .chip").forEach((c) => c.setAttribute("aria-pressed", String(c === b)));
    draw();
  });
  $("#log-q").addEventListener("input", (e) => { q = e.target.value.trim().toLowerCase(); limit = 12; draw(); });
  more.addEventListener("click", () => { limit += 20; draw(); });
  draw();
}

function footer(d) {
  const gen = new Date(d.generatedAt);
  const ago = daysBetween(new Date(iso(gen) + "T00:00:00"), today);
  const u = d.updated;
  return `
    <span>Dữ liệu sync ${gen.toLocaleString("vi-VN")}${ago > 0 ? ` (${ago} ngày trước)` : ""} · nguồn: <code>hr-core/docs/learn/PROGRESS.md</code> (${fmt(u.progress)}), Obsidian <code>Learning/</code> — tracker ${fmt(u.tracker)}, resume ${fmt(u.resume)}</span>
    <span>Cập nhật bằng <code>npm run sync</code></span>`;
}

// ---------- theo thời gian (ngày / tuần / tháng / năm) ----------
const SKILL_COLORS = ["#7c9cff", "#34d399", "#f5a524", "#f472b6", "#5ad8f5", "#c58bff", "#fb7185", "#a3e635", "#fbbf24", "#60a5fa", "#e879f9", "#2dd4bf", "#f97316", "#94a3b8"];
const GRAN = {
  day: { name: "Ngày", key: (s) => s, label: (k) => `${WEEKDAY[parse(k).getDay()]} ${fmt(k)}`, short: (k) => fmtDM(k) },
  week: {
    name: "Tuần",
    key: (s) => { const d = parse(s); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return iso(d); },
    label: (k) => { const e = parse(k); e.setDate(e.getDate() + 6); return `Tuần ${fmtDM(k)} – ${fmtDM(iso(e))}`; },
    short: (k) => fmtDM(k),
  },
  month: { name: "Tháng", key: (s) => s.slice(0, 7), label: (k) => `Tháng ${k.slice(5)}/${k.slice(0, 4)}`, short: (k) => `T${+k.slice(5)}` },
  year: { name: "Năm", key: (s) => s.slice(0, 4), label: (k) => `Năm ${k}`, short: (k) => k },
};

/** Chuỗi điểm theo skill: từ nhật ký (event) + snapshot mỗi lần sync. */
function skillSeries(d) {
  const series = new Map();
  const add = (skill, p) => { if (!series.has(skill)) series.set(skill, []); series.get(skill).push(p); };
  for (const e of d.skillEvents ?? []) add(e.skill, { date: e.date, v: e.to, from: e.from, src: "log" });
  for (const h of d.history ?? []) for (const [k, v] of Object.entries(h.skills ?? {})) add(k, { date: h.date, v, src: "snap" });
  for (const [k, pts] of series) {
    // cùng ngày: giữ thứ tự gốc (sync đã xếp), log trước snapshot
    pts.forEach((p, i) => { p.i = i; });
    pts.sort((a, b) => a.date.localeCompare(b.date) || (a.src === b.src ? a.i - b.i : a.src === "log" ? -1 : 1));
    // trước điểm đầu tiên: nếu là log thì giá trị cũ = from (hoặc 0); nếu chỉ có snapshot thì coi là baseline, không tính tăng
    const first = pts[0];
    series.set(k, { pts, before: first.src === "log" ? (first.from ?? 0) : first.v });
  }
  return series;
}
function valueAt(s, isoDate) {
  let v = s.before;
  for (const p of s.pts) { if (p.date <= isoDate) v = p.v; else break; }
  return v;
}

function timelineModel(d, gran) {
  const G = GRAN[gran];
  const series = skillSeries(d);
  const logs = [
    ...d.log.map((l) => ({ date: l.date, title: l.domain, change: l.change, what: l.what, src: "hr-core" })),
    ...d.sessionLog.map((l) => ({ date: l.date, title: l.card, change: "", what: `${l.note} → ${l.result}`, src: "obsidian" })),
  ];
  const doneSessions = d.sessions.filter((s) => s.status === "done" && s.date);
  const dates = [
    ...logs.map((l) => l.date), ...Object.keys(d.activity), ...[...series.values()].flatMap((s) => s.pts.map((p) => p.date)),
  ].filter(Boolean).sort();
  const start = dates[0] ?? iso(today);
  const keys = [];
  for (let t = parse(start); t <= today; t.setDate(t.getDate() + 1)) {
    const k = G.key(iso(t)); if (keys.at(-1) !== k) keys.push(k);
  }
  const periodOf = (s) => G.key(s);
  const endOf = (k) => {
    if (gran === "day") return k;
    if (gran === "week") { const e = parse(k); e.setDate(e.getDate() + 6); return iso(e); }
    if (gran === "month") { const e = new Date(+k.slice(0, 4), +k.slice(5, 7), 0); return iso(e); }
    return `${k}-12-31`;
  };
  const periods = keys.map((k, i) => {
    const end = endOf(k);
    const prevEnd = i ? endOf(keys[i - 1]) : iso(new Date(parse(start).getTime() - DAY));
    const deltas = [];
    for (const [skill, s] of series) {
      const a = valueAt(s, prevEnd), b = valueAt(s, end);
      if (a !== b) deltas.push({ skill, from: a, to: b, delta: b - a });
    }
    deltas.sort((x, y) => Math.abs(y.delta) - Math.abs(x.delta));
    const inP = (s) => s && periodOf(s) === k;
    const commits = Object.entries(d.activity).filter(([day]) => inP(day)).reduce((n, [, c]) => n + c, 0);
    const pl = logs.filter((l) => inP(l.date)).sort((x, y) => y.date.localeCompare(x.date));
    const sess = doneSessions.filter((s) => inP(s.date)).length;
    const net = deltas.reduce((n, x) => n + x.delta, 0);
    return { key: k, end, deltas, net, commits, logs: pl, sessions: sess, empty: !deltas.length && !commits && !pl.length && !sess };
  });
  return { series, periods, start };
}

function timeline(d) {
  return `
  <section id="history">
    <div class="section-head">
      <div><h2>Theo thời gian</h2><p class="muted">Xem lại tiến độ theo từng kỳ: % kỹ năng dựng lại từ nhật ký PROGRESS.md, cộng snapshot mỗi lần sync (<code>data/history.json</code>).</p></div>
      <div class="seg" role="tablist" id="gran">
        ${Object.entries(GRAN).map(([k, g]) => `<button role="tab" type="button" data-g="${k}" aria-selected="${k === "month"}">${g.name}</button>`).join("")}
      </div>
    </div>
    <div class="panel"><h3>Điểm kỹ năng thay đổi mỗi kỳ <span class="muted" id="tl-sum"></span></h3><div id="tl-bars"></div></div>
    <div class="panel" style="margin-top:16px"><h3>Đường % từng kỹ năng <span class="muted">bấm để ẩn/hiện</span></h3>
      <div class="toolbar" id="tl-skills"></div><div id="tl-lines" style="margin-top:12px"></div></div>
    <div class="panel" style="margin-top:16px"><h3>Chi tiết từng kỳ <span class="muted" id="tl-count"></span></h3><div id="tl-periods" class="periods"></div>
      <button class="btn more" id="tl-more" type="button" hidden>Xem thêm</button></div>
  </section>`;
}

function wireTimeline(d) {
  let gran = "month"; let limit = 8;
  const series = skillSeries(d);
  const skillNames = [...series.keys()].sort((a, b) => valueAt(series.get(b), iso(today)) - valueAt(series.get(a), iso(today)));
  const color = Object.fromEntries(skillNames.map((s, i) => [s, SKILL_COLORS[i % SKILL_COLORS.length]]));
  const on = new Set(skillNames.filter((s) => series.get(s).pts.some((p) => p.src === "log")));
  if (!on.size) skillNames.forEach((s) => on.add(s));

  const drawBars = (m) => {
    const W = Math.max(300, $("#tl-bars").clientWidth), H = 190, pad = { l: 34, r: 8, t: 12, b: 26 };
    const ps = m.periods;
    const max = Math.max(10, ...ps.map((p) => Math.abs(p.net)));
    const hasNeg = ps.some((p) => p.net < 0);
    const zero = pad.t + (H - pad.t - pad.b) * (hasNeg ? max / (2 * max) : 1);
    const scale = (H - pad.t - pad.b) / (hasNeg ? 2 * max : max);
    const bw = (W - pad.l - pad.r) / ps.length;
    const every = Math.ceil(ps.length / Math.max(4, Math.floor(W / 70)));
    const bars = ps.map((p, i) => {
      const x = pad.l + i * bw, h = Math.abs(p.net) * scale, y = p.net >= 0 ? zero - h : zero;
      const tip = `${GRAN[gran].label(p.key)}\n${p.net >= 0 ? "+" : ""}${p.net} điểm · ${p.commits} commit · ${p.logs.length} mục nhật ký` +
        (p.deltas.length ? "\n" + p.deltas.map((x) => `${x.skill}: ${x.from}→${x.to}%`).join("\n") : "");
      return `<g class="tl-bar" data-k="${p.key}"><rect x="${x}" y="${pad.t}" width="${bw}" height="${H - pad.t - pad.b}" fill="transparent"/>
        ${p.net ? `<rect x="${x + bw * 0.15}" y="${y}" width="${Math.max(1, bw * 0.7)}" height="${Math.max(1, h)}" rx="${Math.min(4, bw * 0.2)}" fill="${p.net >= 0 ? "var(--ok)" : "var(--warn)"}"/>` : ""}
        ${p.commits ? `<circle cx="${x + bw / 2}" cy="${H - pad.b + 4}" r="${Math.min(3, 1 + p.commits / 6)}" fill="var(--faint)"/>` : ""}
        ${i % every === 0 ? `<text x="${x + bw / 2}" y="${H - 4}" text-anchor="middle">${GRAN[gran].short(p.key)}</text>` : ""}
        <title>${esc(tip)}</title></g>`;
    }).join("");
    const grid = [max, hasNeg ? 0 : max / 2, hasNeg ? -max : null].filter((v) => v !== null).map((v) => {
      const y = zero - v * scale;
      return `<line x1="${pad.l}" x2="${W - pad.r}" y1="${y}" y2="${y}" class="gl"/><text x="${pad.l - 6}" y="${y + 4}" text-anchor="end">${v > 0 ? "+" : ""}${Math.round(v)}</text>`;
    }).join("");
    $("#tl-bars").innerHTML = `<svg class="chart" viewBox="0 0 ${W} ${H}">${grid}<line x1="${pad.l}" x2="${W - pad.r}" y1="${zero}" y2="${zero}" class="axis"/>${bars}</svg>
      <div class="chart-note muted">Cột xanh = tổng % kỹ năng tăng trong kỳ, cam = bị chỉnh giảm sau retest · chấm xám = có commit · rê chuột để xem chi tiết, bấm để nhảy tới kỳ đó.</div>`;
    const tot = ps.reduce((n, p) => n + p.net, 0);
    $("#tl-sum").textContent = `${ps.length} kỳ · tổng ${tot >= 0 ? "+" : ""}${tot} điểm`;
    $("#tl-bars").querySelectorAll(".tl-bar").forEach((g) => g.addEventListener("click", () => {
      const idx = [...m.periods].reverse().filter((p) => !p.empty).findIndex((p) => p.key === g.dataset.k);
      if (idx < 0) return;
      if (idx >= limit) { limit = idx + 1; drawPeriods(m); }
      const el = document.getElementById("p-" + g.dataset.k);
      el?.scrollIntoView({ behavior: "smooth", block: "center" }); el?.classList.add("flash"); setTimeout(() => el?.classList.remove("flash"), 1200);
    }));
  };

  const drawLines = (m) => {
    const W = Math.max(300, $("#tl-lines").clientWidth), H = 260, pad = { l: 34, r: 12, t: 10, b: 26 };
    const t0 = parse(m.start).getTime(), t1 = today.getTime();
    const X = (s) => pad.l + ((parse(s).getTime() - t0) / Math.max(DAY, t1 - t0)) * (W - pad.l - pad.r);
    const Y = (v) => pad.t + (1 - v / 100) * (H - pad.t - pad.b);
    const grid = [0, 20, 40, 60, 80, 100].map((v) => `<line x1="${pad.l}" x2="${W - pad.r}" y1="${Y(v)}" y2="${Y(v)}" class="gl"/><text x="${pad.l - 6}" y="${Y(v) + 4}" text-anchor="end">${v}</text>`).join("");
    const ticks = m.periods.filter((_, i, a) => i % Math.ceil(a.length / Math.max(4, Math.floor(W / 80))) === 0)
      .map((p) => `<text x="${X([p.key.length === 4 ? p.key + "-01-01" : p.key.length === 7 ? p.key + "-01" : p.key, m.start].sort()[1])}" y="${H - 6}" text-anchor="middle">${GRAN[gran].short(p.key)}</text>`).join("");
    const lines = skillNames.filter((s) => on.has(s)).map((s) => {
      const { pts, before } = series.get(s);
      let path = `M${X(pts[0].date)},${Y(before)}`; let last = before;
      for (const p of pts) { path += ` H${X(p.date)} V${Y(p.v)}`; last = p.v; }
      path += ` H${X(iso(today))}`;
      const dots = pts.filter((p) => p.src === "log").map((p) => `<circle cx="${X(p.date)}" cy="${Y(p.v)}" r="3" fill="${color[s]}"><title>${esc(`${s} · ${fmt(p.date)}: ${p.v}%`)}</title></circle>`).join("");
      return `<g><path d="${path}" fill="none" stroke="${color[s]}" stroke-width="2.2" stroke-linejoin="round"><title>${esc(s)}: ${last}%</title></path>${dots}</g>`;
    }).join("");
    $("#tl-lines").innerHTML = `<svg class="chart" viewBox="0 0 ${W} ${H}">${grid}${ticks}${lines}</svg>`;
    $("#tl-skills").innerHTML = skillNames.map((s) => `<button class="chip" type="button" data-s="${esc(s)}" aria-pressed="${on.has(s)}"><i class="dot" style="background:${color[s]}"></i> ${esc(s)} <span class="faint">${valueAt(series.get(s), iso(today))}%</span></button>`).join("");
  };

  const drawPeriods = (m) => {
    const list = [...m.periods].reverse().filter((p) => !p.empty);
    $("#tl-count").textContent = `${list.length} kỳ có hoạt động`;
    $("#tl-periods").innerHTML = list.slice(0, limit).map((p, i) => `
      <details class="period" id="p-${p.key}" ${i === 0 ? "open" : ""}>
        <summary>
          <span class="p-label">${GRAN[gran].label(p.key)}</span>
          <span class="p-chips">${p.deltas.slice(0, 4).map((x) => `<span class="delta-chip" style="--sc:${x.delta >= 0 ? "var(--ok)" : "var(--warn)"}">${x.delta >= 0 ? "+" : ""}${x.delta} ${esc(x.skill)}</span>`).join("")}${p.deltas.length > 4 ? `<span class="faint">+${p.deltas.length - 4}</span>` : ""}</span>
          <span class="p-stats num">${p.logs.length ? `<span title="mục nhật ký">📝 ${p.logs.length}</span>` : ""}${p.sessions ? `<span title="buổi xong">✅ ${p.sessions}</span>` : ""}${p.commits ? `<span title="commit">⎇ ${p.commits}</span>` : ""}</span>
        </summary>
        <div class="p-body">
          ${p.deltas.length ? `<div class="p-deltas">${p.deltas.map((x) => `<div><span>${esc(x.skill)}</span><span class="mono">${x.from}% → <b>${x.to}%</b></span></div>`).join("")}</div>` : ""}
          ${p.logs.map((l) => `<div class="p-log"><span class="mono faint">${fmtDM(l.date)}</span><div><b>${esc(l.title)}</b> ${l.change ? `<span class="delta" style="--sc:${deltaColor(l.change)}">${esc(l.change)}</span>` : ""}<div class="muted">${esc(l.what)}</div></div></div>`).join("")
            || `<div class="muted">Không có mục nhật ký — chỉ có commit.</div>`}
        </div>
      </details>`).join("") || `<div class="muted">Chưa có dữ liệu.</div>`;
    $("#tl-more").hidden = list.length <= limit;
  };

  const draw = () => { const m = timelineModel(d, gran); drawBars(m); drawLines(m); drawPeriods(m); };
  $("#gran").addEventListener("click", (e) => {
    const b = e.target.closest("[data-g]"); if (!b) return;
    gran = b.dataset.g; limit = 8;
    document.querySelectorAll("#gran button").forEach((x) => x.setAttribute("aria-selected", String(x === b)));
    draw();
  });
  $("#tl-skills").addEventListener("click", (e) => {
    const b = e.target.closest("[data-s]"); if (!b) return;
    on.has(b.dataset.s) ? on.delete(b.dataset.s) : on.add(b.dataset.s);
    drawLines(timelineModel(d, gran));
  });
  let rt; addEventListener("resize", () => { clearTimeout(rt); rt = setTimeout(() => { const m = timelineModel(d, gran); drawBars(m); drawLines(m); }, 150); });
  $("#tl-more").addEventListener("click", () => { limit += 10; drawPeriods(timelineModel(d, gran)); });
  draw();
}
