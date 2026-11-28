/* ============================================================
   App shell: routing, state, and view rendering.
   Persistence is IndexedDB (see utils/storage.js).
   ============================================================ */

import { COURSE, DAY_BY_ID } from "./data/course.js";
import {
  loadState,
  saveState,
  clearState,
  getBackend,
} from "./utils/storage.js";
import {
  overallProgress,
  dayProgress,
  dayState,
  topicProgress,
  topicState,
} from "./components/progress.js";
import { renderDayCard } from "./components/day-card.js";
import {
  renderTopicSection,
  expandAllTopics,
  collapseAllTopics,
} from "./components/topic-section.js";

/* ---------- State ---------- */
let state = { version: 1, completedTaskIds: [], topicNotes: {} };
let booted = false;

/* ---------- DOM refs ---------- */
const mainEl = document.getElementById("main");
const navEl = document.getElementById("sidebar-nav");
const resetBtn = document.getElementById("reset-btn");
const menuToggle = document.getElementById("menu-toggle");
const sidebar = document.getElementById("sidebar");
const overlay = document.getElementById("sidebar-overlay");
const topbarProgress = document.getElementById("topbar-progress");

/* ---------- Toast ---------- */
let toastEl = null;
let toastTimer = null;
function toast(message) {
  if (!toastEl) {
    toastEl = document.createElement("div");
    toastEl.className = "toast";
    document.body.appendChild(toastEl);
  }
  toastEl.textContent = message;
  requestAnimationFrame(() => toastEl.classList.add("is-visible"));
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove("is-visible"), 2400);
}

/* ---------- Persistence helpers ---------- */
let writeQueue = Promise.resolve();
let pendingWrites = 0;

function queuePersist() {
  pendingWrites++;
  writeQueue = writeQueue
    .then(() => saveState(state))
    .catch((err) => {
      console.error("[app] save failed", err);
      toast("Could not save progress. Check storage permissions.");
    })
    .finally(() => { pendingWrites--; });
  return writeQueue;
}

/* Flush before unload so debounced notes aren't lost. */
window.addEventListener("beforeunload", () => {
  // Fires a best-effort final save; IDB writes may be cut off, but we try.
  if (pendingWrites > 0) {
    saveState(state).catch(() => {});
  }
});

/* ---------- Routing ---------- */
function currentRoute() {
  const hash = window.location.hash.replace(/^#\/?/, "");
  if (hash.startsWith("day/")) {
    const id = hash.slice(4);
    return DAY_BY_ID[id] ? { view: "day", dayId: id } : { view: "dashboard" };
  }
  return { view: "dashboard" };
}

function navigate(hash) {
  if (window.location.hash === hash) {
    render();
  } else {
    window.location.hash = hash;
  }
}

window.addEventListener("hashchange", () => {
  render();
  window.scrollTo({ top: 0 });
});

/* ---------- Sidebar ---------- */
function renderSidebar(activeRoute) {
  navEl.innerHTML = "";

  const dash = document.createElement("button");
  dash.type = "button";
  dash.className = "sidebar__link" + (activeRoute.view === "dashboard" ? " is-active" : "");
  dash.innerHTML = `<span>Dashboard</span>`;
  dash.addEventListener("click", () => navigate("#/"));
  navEl.appendChild(dash);

  const label = document.createElement("div");
  label.className = "sidebar__section-label";
  label.textContent = "Days";
  navEl.appendChild(label);

  for (const day of COURSE.days) {
    const p = dayProgress(state, day);
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "sidebar__link" + (activeRoute.dayId === day.id ? " is-active" : "");
    btn.innerHTML = `
      <span>Day ${String(day.number).padStart(2, "0")} — <span class="text-muted">${escapeText(day.title)}</span></span>
      <span class="sidebar__link-pct ${p.percent === 100 ? "is-done" : ""}">${p.percent}%</span>
    `;
    btn.addEventListener("click", () => {
      navigate(`#/day/${day.id}`);
      closeMobileMenu();
    });
    navEl.appendChild(btn);
  }
}

/* ---------- Dashboard ---------- */
function renderDashboard() {
  const overall = overallProgress(state);
  let completedDays = 0;
  for (const d of COURSE.days) if (dayState(state, d) === "completed") completedDays++;

  const wrap = document.createElement("div");
  wrap.className = "view view--dashboard";

  const header = document.createElement("div");
  header.className = "page-header";
  header.innerHTML = `
    <div>
      <h1 class="page-header__title">${escapeText(COURSE.title)}</h1>
      <p class="page-header__sub">${escapeText(COURSE.subtitle)}</p>
    </div>
    <div class="overall-progress">
      <div class="overall-progress__label">
        <span>Overall progress</span>
        <strong>${overall.percent}%</strong>
      </div>
      <div class="progress-bar">
        <div class="progress-bar__fill" style="width:${overall.percent}%"></div>
      </div>
    </div>
  `;
  wrap.appendChild(header);

  const stats = document.createElement("div");
  stats.className = "overview-grid";
  const statItems = [
    { value: COURSE.days.length, label: "Days" },
    { value: COURSE.days.reduce((n, d) => n + d.topics.length, 0), label: "Topics" },
    { value: overall.total, label: "Total tasks" },
    { value: overall.completed, label: "Completed", accent: true },
    { value: overall.remaining, label: "Remaining" },
    { value: `${overall.percent}%`, label: "Overall", accent: true },
  ];
  for (const s of statItems) {
    const el = document.createElement("div");
    el.className = "stat-card" + (s.accent ? " stat-card--accent" : "");
    el.innerHTML = `<div class="stat-card__value">${escapeText(String(s.value))}</div><div class="stat-card__label">${escapeText(s.label)}</div>`;
    stats.appendChild(el);
  }
  wrap.appendChild(stats);

  const heading = document.createElement("div");
  heading.className = "section-heading";
  heading.textContent = `Course days — ${completedDays} of ${COURSE.days.length} completed`;
  wrap.appendChild(heading);

  const grid = document.createElement("div");
  grid.className = "day-cards";
  for (const day of COURSE.days) {
    const card = renderDayCard(day, state);
    card.querySelector("[data-open-day]").addEventListener("click", () => {
      navigate(`#/day/${day.id}`);
    });
    grid.appendChild(card);
  }
  wrap.appendChild(grid);

  mainEl.replaceChildren(wrap);
}

/* ---------- Day view ---------- */
function renderDay(day) {
  const dp = dayProgress(state, day);

  const wrap = document.createElement("div");
  wrap.className = "view view--day";

  const top = document.createElement("div");
  top.className = "day-detail__top";
  top.innerHTML = `
    <div>
      <div class="day-card__num">DAY ${String(day.number).padStart(2, "0")}</div>
      <h1 class="page-header__title" style="margin-top:6px">${escapeText(day.title)}</h1>
      <div class="day-detail__meta">
        <span class="chip"><strong>${day.durationHours}h</strong> estimated</span>
        <span class="chip"><strong>${day.topics.length}</strong> topic${day.topics.length === 1 ? "" : "s"}</span>
        <span class="chip"><strong>${dp.total}</strong> tasks</span>
      </div>
    </div>
    <div class="overall-progress" style="min-width:200px">
      <div class="overall-progress__label">
        <span>Day progress</span>
        <strong>${dp.percent}%</strong>
      </div>
      <div class="progress-bar">
        <div class="progress-bar__fill" style="width:${dp.percent}%"></div>
      </div>
    </div>
  `;
  wrap.appendChild(top);

  const actions = document.createElement("div");
  actions.className = "day-detail__actions";
  const btnExpand = document.createElement("button");
  btnExpand.className = "btn btn--sm";
  btnExpand.type = "button";
  btnExpand.textContent = "Expand all";
  const btnCollapse = document.createElement("button");
  btnCollapse.className = "btn btn--sm";
  btnCollapse.type = "button";
  btnCollapse.textContent = "Collapse all";
  const btnBack = document.createElement("button");
  btnBack.className = "btn btn--ghost btn--sm";
  btnBack.type = "button";
  btnBack.textContent = "← Back to dashboard";
  btnBack.addEventListener("click", () => navigate("#/"));
  actions.append(btnExpand, btnCollapse, btnBack);
  wrap.appendChild(actions);

  const list = document.createElement("div");
  list.className = "topic-list";

  const handlers = {
    onToggleTask(taskId, complete) {
      setTaskComplete(taskId, complete);
    },
    onNotesChange(topicId, value) {
      if (value.trim()) state.topicNotes[topicId] = value;
      else delete state.topicNotes[topicId];
      scheduleSave();
    },
  };

  for (const topic of day.topics) {
    list.appendChild(renderTopicSection(topic, state, handlers));
  }
  wrap.appendChild(list);

  mainEl.replaceChildren(wrap);

  btnExpand.addEventListener("click", () => expandAllTopics(list));
  btnCollapse.addEventListener("click", () => collapseAllTopics(list));
}

/* ---------- Mutations ---------- */
function setTaskComplete(taskId, complete) {
  const set = new Set(state.completedTaskIds);
  if (complete) set.add(taskId);
  else set.delete(taskId);
  state.completedTaskIds = [...set];
  queuePersist();
  refreshProgressUI();
}

let notesSaveTimer = null;
function scheduleSave() {
  clearTimeout(notesSaveTimer);
  notesSaveTimer = setTimeout(() => queuePersist(), 300);
}

function refreshProgressUI() {
  const route = currentRoute();
  if (route.view === "dashboard") {
    renderDashboard();
  } else {
    updateDayProgressInPlace(DAY_BY_ID[route.dayId]);
  }
  renderSidebar(route);
  updateTopbarProgress();
}

function updateDayProgressInPlace(day) {
  const dp = dayProgress(state, day);
  const headerStrong = mainEl.querySelector(".overall-progress strong");
  const fill = mainEl.querySelector(".overall-progress .progress-bar__fill");
  if (headerStrong) headerStrong.textContent = `${dp.percent}%`;
  if (fill) fill.style.width = `${dp.percent}%`;

  for (const topic of day.topics) {
    const section = mainEl.querySelector(`.topic[data-topic-id="${topic.id}"]`);
    if (!section) continue;
    const tp = topicProgress(state, topic);
    const ts = topicState(state, topic);
    section.dataset.state = ts;
    section.classList.toggle("is-complete", ts === "completed");
    const countEl = section.querySelector(".topic__count");
    if (countEl) countEl.textContent = `${tp.completed}/${tp.total} · ${tp.percent}%`;
  }
}

function updateTopbarProgress() {
  const overall = overallProgress(state);
  topbarProgress.textContent = `${overall.percent}%`;
}

/* ---------- Render ---------- */
function render() {
  const route = currentRoute();
  renderSidebar(route);
  updateTopbarProgress();
  if (route.view === "day") renderDay(DAY_BY_ID[route.dayId]);
  else renderDashboard();
}

/* ---------- Reset ---------- */
resetBtn.addEventListener("click", async () => {
  const ok = window.confirm(
    "Reset all progress and notes?\n\nThis will mark every task as incomplete and delete all topic notes. This cannot be undone."
  );
  if (!ok) return;
  state = { version: 1, completedTaskIds: [], topicNotes: {} };
  try {
    await clearState();
    toast("Progress reset.");
  } catch (err) {
    console.error(err);
    toast("Reset failed — storage error.");
  }
  render();
});

/* ---------- Mobile menu ---------- */
function openMobileMenu() {
  sidebar.classList.add("is-open");
  overlay.hidden = false;
  requestAnimationFrame(() => overlay.classList.add("is-visible"));
  menuToggle.setAttribute("aria-expanded", "true");
  document.body.style.overflow = "hidden";
}
function closeMobileMenu() {
  sidebar.classList.remove("is-open");
  overlay.classList.remove("is-visible");
  menuToggle.setAttribute("aria-expanded", "false");
  document.body.style.overflow = "";
  setTimeout(() => { overlay.hidden = true; }, 220);
}
menuToggle.addEventListener("click", () => {
  if (sidebar.classList.contains("is-open")) closeMobileMenu();
  else openMobileMenu();
});
overlay.addEventListener("click", closeMobileMenu);
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && sidebar.classList.contains("is-open")) closeMobileMenu();
});

/* ---------- Helpers ---------- */
function escapeText(str) {
  const div = document.createElement("div");
  div.textContent = str;
  return div.innerHTML;
}

/* ---------- Boot ---------- */
async function boot() {
  try {
    state = await loadState();
    if (getBackend() === "localstorage") {
      toast("IndexedDB unavailable — using localStorage fallback.");
    }
  } catch (err) {
    console.error("[app] Failed to load saved state.", err);
    toast("Could not load saved progress. Starting fresh.");
    state = { version: 1, completedTaskIds: [], topicNotes: {} };
  }

  if (!window.location.hash) window.location.hash = "#/";
  render();
  booted = true;
}

boot();