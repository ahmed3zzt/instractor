/* ============================================================
   Renders a single day card for the dashboard.
   ============================================================ */

import { dayProgress, dayState } from "./progress.js";

export function renderDayCard(day, state) {
  const p = dayProgress(state, day);
  const ds = dayState(state, day);

  const statusText = {
    "not-started": "Not started",
    "in-progress": "In progress",
    completed: "Completed",
  }[ds];

  const topicsText = day.topics.map((t) => t.title).join(" · ");

  const card = document.createElement("article");
  card.className = "day-card";
  card.dataset.state = ds;

  card.innerHTML = `
    <div class="day-card__top">
      <div>
        <div class="day-card__num">DAY ${String(day.number).padStart(2, "0")}</div>
        <h3 class="day-card__title"></h3>
      </div>
      <span class="day-card__status" data-state="${ds}"></span>
    </div>
    <p class="day-card__topics"></p>
    <div>
      <div class="day-card__progress-meta">
        <span><strong>${p.completed}</strong> / ${p.total} tasks</span>
        <span>${p.percent}%</span>
      </div>
      <div class="progress-bar progress-bar--sm">
        <div class="progress-bar__fill" style="width:${p.percent}%"></div>
      </div>
    </div>
    <div class="day-card__footer">
      <button class="btn btn--block" type="button" data-open-day="${day.id}">
        Open Day ${String(day.number).padStart(2, "0")}
      </button>
    </div>
  `;

  // Safe text injection
  card.querySelector(".day-card__title").textContent = day.title;
  card.querySelector(".day-card__status").textContent = statusText;
  card.querySelector(".day-card__topics").textContent = topicsText;

  return card;
}