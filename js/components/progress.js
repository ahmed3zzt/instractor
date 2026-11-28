/* ============================================================
   Pure progress selectors. Percentages are always derived from
   the current set of completed task IDs — never hardcoded.
   ============================================================ */

import { COURSE, DAY_BY_ID, TOPIC_BY_ID, TOTAL_TASKS } from "../data/course.js";

export function isTaskComplete(state, taskId) {
  return state.completedTaskIds.includes(taskId);
}

export function topicProgress(state, topic) {
  const total = topic.tasks.length;
  const completed = topic.tasks.reduce(
    (n, t) => n + (isTaskComplete(state, t.id) ? 1 : 0),
    0
  );
  return makeProgress(completed, total);
}

export function dayProgress(state, day) {
  let completed = 0;
  let total = 0;
  for (const topic of day.topics) {
    const p = topicProgress(state, topic);
    completed += p.completed;
    total += p.total;
  }
  return makeProgress(completed, total);
}

export function overallProgress(state) {
  const validIds = new Set(
    COURSE.days.flatMap((d) => d.topics.flatMap((t) => t.tasks.map((tk) => tk.id)))
  );
  const completed = state.completedTaskIds.filter((id) => validIds.has(id)).length;
  return makeProgress(completed, TOTAL_TASKS);
}

export function dayState(state, day) {
  const { percent } = dayProgress(state, day);
  if (percent === 0) return "not-started";
  if (percent >= 100) return "completed";
  return "in-progress";
}

export function topicState(state, topic) {
  const { percent } = topicProgress(state, topic);
  if (percent === 0) return "not-started";
  if (percent >= 100) return "completed";
  return "in-progress";
}

/* Re-exported for convenience */
export { DAY_BY_ID, TOPIC_BY_ID };

function makeProgress(completed, total) {
  const percent = total > 0 ? Math.round((completed / total) * 100) : 0;
  return { completed, total, remaining: total - completed, percent };
}