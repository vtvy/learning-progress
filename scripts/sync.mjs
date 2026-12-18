#!/usr/bin/env node
// Gom tiến độ học từ hr-core + Obsidian vault → data/progress.json
// Chạy: node scripts/sync.mjs   (hoặc npm run sync / .\sync.ps1)
// Không cần package ngoài. Chỉ đọc nguồn, không bao giờ ghi vào hr-core hay vault.

import { readFileSync, writeFileSync, existsSync, mkdirSync, statSync } from "node:fs";
import { join, dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");

// ---------- config ----------
function loadConfig() {
  const local = join(ROOT, "progress.config.json");
  const example = join(ROOT, "progress.config.example.json");
  const file = existsSync(local) ? local : example;
  if (file === example) console.warn("  ! chưa có progress.config.json — dùng file example (đường dẫn mẫu, không redact gì)");
  const cfg = JSON.parse(readFileSync(file, "utf8"));
  if (process.env.HRCORE_DIR) cfg.hrCoreDir = process.env.HRCORE_DIR;
  if (process.env.VAULT_DIR) cfg.vaultDir = process.env.VAULT_DIR;
  return cfg;
}
const cfg = loadConfig();
const warnings = [];
const warn = (m) => { warnings.push(m); console.warn("  ! " + m); };

const read = (p) => {
  if (!existsSync(p)) { warn(`không thấy file: ${p}`); return null; }
  return readFileSync(p, "utf8").replace(/^﻿/, "");
};

// ---------- redaction (dữ liệu sẽ lên GitHub public) ----------
const rules = (cfg.redact || []).map((r) => ({ re: new RegExp(r.pattern, r.flags ?? "g"), to: r.replace ?? "" }));
const redact = (s) => {
  if (typeof s !== "string") return s;
  for (const r of rules) s = s.replace(r.re, r.to);
  return s.replace(/\s{2,}/g, " ").trim();
};
// omit: dòng nào khớp thì bỏ hẳn (log) hoặc để trống (ghi chú) — dùng cho nội dung không nên public
const omits = (cfg.omit || []).map((p) => new RegExp(p, "i"));
const omitted = (s) => typeof s === "string" && omits.some((re) => re.test(s));
const keep = (s) => (omitted(s) ? "" : redact(s));

// ---------- markdown helpers ----------
const clean = (s) =>
  (s ?? "")
    .replace(/\[\[([^\]|]+)\|([^\]]+)\]\]/g, "$2")
    .replace(/\[\[([^\]]+)\]\]/g, "$1")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/\*\*|__/g, "")
    .replace(/(^|\s)\*([^*]+)\*/g, "$1$2")
    .replace(/`([^`]*)`/g, "$1")
    .replace(/<[^>]+>/g, "")
    .trim();

const splitRow = (line) => {
  // tách cột bảng markdown, bỏ qua `|` nằm trong code span
  const cells = []; let cur = ""; let code = false;
  const body = line.trim().replace(/^\|/, "").replace(/\|$/, "");
  for (const ch of body) {
    if (ch === "`") code = !code;
    if (ch === "|" && !code) { cells.push(cur.trim()); cur = ""; } else cur += ch;
  }
  cells.push(cur.trim());
  return cells;
};

/** Mọi bảng có header khớp `test` → mảng object theo tên cột header. */
function tables(md, test) {
  const lines = md.split(/\r?\n/).map((l) => l.replace(/^\s*>\s?/, "")); // bảng nằm trong blockquote
  const out = [];
  for (let i = 0; i < lines.length - 1; i++) {
    if (!lines[i].trim().startsWith("|") || !/^\s*\|[\s:|-]+\|\s*$/.test(lines[i + 1])) continue;
    const header = splitRow(lines[i]).map(clean);
    if (!test(header)) continue;
    const rows = [];
    for (let j = i + 2; j < lines.length && lines[j].trim().startsWith("|"); j++) {
      const cells = splitRow(lines[j]);
      rows.push({ cells, raw: Object.fromEntries(header.map((h, k) => [h || `_${k}`, cells[k] ?? ""])) });
    }
    out.push({ header, rows, line: i });
  }
  return out;
}

const pct = (s) => { const m = /(\d{1,3})\s*%/.exec(s ?? ""); return m ? Number(m[1]) : null; };
const frontmatter = (md, key) => { const m = new RegExp(`^${key}:\\s*(.+)$`, "m").exec(md ?? ""); return m ? m[1].trim() : null; };

// ---------- hr-core PROGRESS.md ----------
function parseHrCore() {
  const md = read(join(cfg.hrCoreDir, "docs/learn/PROGRESS.md"));
  if (!md) return {};
  const journeyLine = md.split("\n").find((l) => /journey/i.test(l)) ?? "";
  const journey = pct(journeyLine.replace(/`[^`]*`/g, ""));

  const phaseT = tables(md, (h) => h[0] === "Phase")[0];
  const phases = (phaseT?.rows ?? []).map(({ cells }) => {
    const val = clean(cells[2] ?? "");
    const note = val.split(/—|–/).slice(1).join("—").trim();
    return { name: redact(clean(cells[0])), percent: pct(val) ?? 0, note: keep(note) };
  });

  const skillT = tables(md, (h) => h[0] === "Domain" && h[1] === "Now")[0];
  const skills = (skillT?.rows ?? []).map(({ cells }) => ({
    domain: redact(clean(cells[0])),
    percent: pct(cells[1]) ?? 0,
    movedBy: keep(clean(cells[3] ?? "").replace(/^your baseline \(edit me\)$/i, "baseline tự đánh giá")),
  }));

  const rubricT = tables(md, (h) => h[0] === "%" && /Level/i.test(h[1] ?? ""))[0];
  const rubric = (rubricT?.rows ?? []).map(({ cells }) => ({
    percent: Number(clean(cells[0])), level: clean(cells[1]), desc: clean(cells[2]),
  }));

  const logT = tables(md, (h) => h[0] === "Date" && /What moved/i.test(h.join(" ")))[0];
  const log = (logT?.rows ?? [])
    .map(({ cells }) => ({
      date: clean(cells[0]), domain: redact(clean(cells[1])), change: clean(cells[2]),
      what: clean(cells[3]), source: "hr-core",
    }))
    .filter((r) => /^\d{4}-\d{2}-\d{2}$/.test(r.date) && !omitted(r.what))
    .map((r) => ({ ...r, what: redact(r.what) }));

  const updated = statSync(join(cfg.hrCoreDir, "docs/learn/PROGRESS.md")).mtime.toISOString().slice(0, 10);
  return { journey, phases, skills, rubric, log, updated };
}

// ---------- Obsidian vault ----------
const TRACKS = { A: "android", I: "ios", R: "rn", E: "rn", B: "backend", W: "web", Q: "review" };

function parseTracker(L) {
  const md = read(join(L, "Progress/Lesson-Tracker.md"));
  if (!md) return {};
  const cardT = tables(md, (h) => h[0] === "ID" && h[2] === "C" && h[3] === "H")[0];
  const cards = (cardT?.rows ?? []).map(({ cells }) => {
    const id = clean(cells[0]);
    const evidence = clean(cells[4] ?? "");
    return {
      id, track: TRACKS[id[0]] ?? "other", title: redact(clean(cells[1])),
      c: clean(cells[2]).toLowerCase(), h: clean(cells[3]).toLowerCase(),
      evidence: /^Chưa đánh giá/.test(evidence) ? "" : keep(evidence),
    };
  });

  const logT = tables(md, (h) => h[0] === "Ngày" && /Card/.test(h[1] ?? ""))[0];
  const sessionLog = (logT?.rows ?? []).map(({ cells }) => ({
    date: clean(cells[0]), card: clean(cells[1]),
    minutes: Number.parseInt(clean(cells[2]), 10) || null,
    result: redact(clean(cells[5] ?? cells[cells.length - 1])),
    note: redact(clean(cells[3] ?? "")),
  })).filter((r) => /^\d{4}-\d{2}-\d{2}$/.test(r.date));

  const retestT = tables(md, (h) => h[0] === "Thêm ngày" && h.includes("Card"))[0];
  const retest = (retestT?.rows ?? []).map(({ cells }) => ({
    added: clean(cells[0]), card: clean(cells[1]), question: redact(clean(cells[2])),
    due1: clean(cells[3]).slice(0, 10), due2: clean(cells[4]).slice(0, 10), result: clean(cells[5]),
  })).filter((r) => /^\d{4}-/.test(r.added));

  return { cards, sessionLog, retest, updated: frontmatter(md, "updated") };
}

function parseCsv(text) {
  const rows = []; let row = []; let cur = ""; let q = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) {
      if (ch === '"' && text[i + 1] === '"') { cur += '"'; i++; }
      else if (ch === '"') q = false;
      else cur += ch;
    } else if (ch === '"') q = true;
    else if (ch === ",") { row.push(cur); cur = ""; }
    else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      row.push(cur); cur = ""; if (row.some((c) => c !== "")) rows.push(row); row = [];
    } else cur += ch;
  }
  if (cur || row.length) { row.push(cur); rows.push(row); }
  const [head, ...body] = rows;
  return body.map((r) => Object.fromEntries(head.map((h, i) => [h.trim(), (r[i] ?? "").trim()])));
}

function parseCalendar(L) {
  const md = read(join(L, "Study-Calendar.md"));
  if (!md) return { dates: {}, checkpoints: [] };
  const range = frontmatter(md, "range") ?? "";
  const startYear = Number((/(\d{4})-(\d{2})/.exec(range) ?? [])[1]) || new Date().getFullYear();
  const startMonth = Number((/\d{4}-(\d{2})/.exec(range) ?? [])[1]) || 1;
  const toIso = (dm) => {
    const m = /(\d{1,2})\/(\d{1,2})/.exec(dm ?? ""); if (!m) return null;
    const d = +m[1], mo = +m[2]; const y = mo < startMonth ? startYear + 1 : startYear;
    return `${y}-${String(mo).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
  };

  const dates = {};
  for (const t of tables(md, (h) => h[1] === "Id" && h[2] === "Ngày")) {
    for (const { cells } of t.rows) {
      const id = clean(cells[1]); if (!id) continue;
      dates[id] = {
        date: toIso(cells[2]), time: clean(cells[3]), where: clean(cells[4]), slot: clean(cells[5]),
        checked: /[✓✔☑✅xX]/.test(cells[0]),
      };
    }
  }
  const cpT = tables(md, (h) => h[0] === "Gate" && h[1] === "Target")[0];
  const checkpoints = (cpT?.rows ?? []).map(({ cells }) => ({
    gate: redact(clean(cells[0])), target: toIso(cells[1]), forecast: toIso(cells[2]),
    delta: Number(clean(cells[3])) || 0, status: clean(cells[4]).replace(/^[^\p{L}\d]+/u, "").trim(),
  }));
  return { dates, checkpoints, generated: frontmatter(md, "generated"), range };
}

function parseSessions(L, cal) {
  const text = read(join(L, "Calendar/sessions.csv"));
  if (!text) return [];
  return parseCsv(text).map((r) => {
    const c = cal.dates[r.Id] ?? {};
    let status = (r.Status || "todo").toLowerCase();
    if (status === "todo" && c.checked) status = "done";
    return {
      id: r.Id, area: areaOf(r.Track), mode: /C$/.test(r.Track) ? "C" : /H$/.test(r.Track) ? "H" : "",
      card: r.Card, tier: r.Tier, gate: redact(r.Gate), target: r.Target || null, status,
      date: c.date ?? r.NotBefore ?? null, slot: c.slot ?? "",
      text: omitted(r.Text) ? "(nội dung riêng)" : redact(clean(r.Text)),
    };
  });
}
function areaOf(track) {
  if (/^M[HC]$/.test(track)) return "mobile";
  if (/^B/.test(track)) return "backend";
  if (/^W/.test(track)) return "web";
  return "review";
}

function parseResume(L) {
  const md = read(join(L, "Progress/Learning-Resume.md"));
  if (!md) return {};
  const m = /^## Current lesson\s*[—-]\s*(.+)$/m.exec(md);
  return { current: m ? redact(clean(m[1])) : null, updated: frontmatter(md, "updated") };
}

function parsePlan(L) {
  const md = read(join(L, "Study-Plan-2027-03-01.md"));
  return { updated: frontmatter(md, "updated") };
}

// ---------- git activity (chỉ đếm số commit theo ngày) ----------
function gitActivity(dir, path) {
  try {
    const args = ["-C", dir, "log", "--since=13.months", "--format=%ad", "--date=short"];
    if (path) args.push("--", path);
    const out = execFileSync("git", args, { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
    return out.split("\n").filter(Boolean);
  } catch { warn(`không đọc được git log ở ${dir}`); return []; }
}

// ---------- main ----------
console.log("Sync tiến độ học…");
console.log("  hr-core:", cfg.hrCoreDir);
console.log("  vault  :", cfg.vaultDir);

const L = join(cfg.vaultDir, cfg.learningSubdir ?? "Learning");
const hr = parseHrCore();
const tracker = parseTracker(L);
const cal = parseCalendar(L);
const sessions = parseSessions(L, cal);
const resume = parseResume(L);
const plan = parsePlan(L);

const activity = {};
for (const d of [...gitActivity(cfg.hrCoreDir), ...gitActivity(cfg.vaultDir, cfg.learningSubdir ?? "Learning")]) {
  activity[d] = (activity[d] ?? 0) + 1;
}

const data = {
  generatedAt: new Date().toISOString(),
  title: cfg.title,
  subtitle: cfg.subtitle,
  tagline: cfg.tagline ?? "",
  targetDate: cfg.targetDate,
  planBDate: cfg.planBDate,
  focus: resume.current,
  updated: {
    progress: hr.updated, tracker: tracker.updated, calendar: cal.generated,
    resume: resume.updated, plan: plan.updated,
  },
  journey: hr.journey,
  rubric: hr.rubric ?? [],
  phases: hr.phases ?? [],
  skills: hr.skills ?? [],
  log: hr.log ?? [],
  cards: tracker.cards ?? [],
  sessionLog: tracker.sessionLog ?? [],
  retest: tracker.retest ?? [],
  sessions,
  checkpoints: cal.checkpoints,
  activity,
};

// ---------- lịch sử ----------
// 1) skillEvents: dựng lại % từng skill theo ngày từ nhật ký PROGRESS.md ("10→15%", "→28%")
const norm = (x) => x.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
function matchSkill(token) {
  const t = norm(token);
  return data.skills.find((k) => norm(k.domain) === t)
    ?? data.skills.find((k) => norm(k.domain).startsWith(t) || t.startsWith(norm(k.domain)))
    ?? data.skills.find((k) => norm(k.domain).split(" ")[0] === t.split(" ")[0]);
}
const skillEvents = [];
for (const l of data.log) {
  const changes = [...l.change.matchAll(/(?:(\d+)\s*%?\s*)?→\s*(\d+)\s*%/g)];
  if (!changes.length) continue;
  const parts = changes.length === 1 ? [l.domain] : l.domain.split(/\s+\/\s+/);
  changes.forEach((m, i) => {
    const sk = parts[i] && matchSkill(parts[i]);
    if (!sk) { warn(`không khớp skill "${parts[i]}" (log ${l.date})`); return; }
    skillEvents.push({ date: l.date, skill: sk.domain, from: m[1] ? Number(m[1]) : null, to: Number(m[2]) });
  });
}
// cùng ngày cùng skill: thứ tự trong file không ổn định → coi như tăng dần
data.skillEvents = skillEvents.sort((a, b) => a.date.localeCompare(b.date) || a.to - b.to);

// 2) snapshot mỗi lần sync (1 bản/ngày) → data/history.json
const histFile = join(ROOT, "data/history.json");
const history = existsSync(histFile) ? JSON.parse(readFileSync(histFile, "utf8")) : [];
const day = new Date().toLocaleDateString("sv-SE"); // YYYY-MM-DD giờ máy
const sched = sessions.filter((x) => x.date && x.status !== "merged" && x.tier !== "P2");
const snap = {
  date: day,
  journey: data.journey,
  skills: Object.fromEntries(data.skills.map((k) => [k.domain, k.percent])),
  phases: Object.fromEntries(data.phases.map((p) => [p.name, p.percent])),
  cards: { c: data.cards.filter((c) => c.c === "pass").length, h: data.cards.filter((c) => c.h === "pass").length, total: data.cards.length },
  sessions: { done: sched.filter((x) => x.status === "done").length, scheduled: sched.length },
};
const idx = history.findIndex((h) => h.date === day);
if (idx >= 0) history[idx] = snap; else history.push(snap);
history.sort((a, b) => a.date.localeCompare(b.date));

mkdirSync(join(ROOT, "data"), { recursive: true });
writeFileSync(histFile, JSON.stringify(history, null, 2) + "\n", "utf8");
writeFileSync(join(ROOT, "data/progress.json"), JSON.stringify(data, null, 2) + "\n", "utf8");

console.log(
  `  ✓ ${data.skills.length} skills · ${data.phases.length} phases · ${data.cards.length} cards · ` +
  `${sessions.length} sessions · ${data.checkpoints.length} checkpoints · ${data.log.length} log lines`,
);
if (warnings.length) console.log(`  ${warnings.length} cảnh báo — xem ở trên.`);
console.log("  → data/progress.json");
