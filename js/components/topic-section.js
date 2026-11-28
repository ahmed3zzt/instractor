/* ============================================================
   Renders a single collapsible topic with checkboxes and notes.
   All interactive elements are wired to callbacks provided by app.js.
   ============================================================ */

import { topicProgress, topicState } from "./progress.js";

export function renderTopicSection(topic, state, handlers) {
  const { onToggleTask, onNotesChange } = handlers;
  const p = topicProgress(state, topic);
  const ts = topicState(state, topic);

  const section = document.createElement("section");
  section.className = "topic";
  section.dataset.topicId = topic.id;
  section.dataset.state = ts;
  if (ts === "completed") section.classList.add("is-complete");

  // Header
  const header = document.createElement("button");
  header.className = "topic__header";
  header.type = "button";
  header.setAttribute("aria-expanded", "false");
  header.innerHTML = `
    <span class="topic__chevron" aria-hidden="true"></span>
    <span class="topic__title"></span>
    <span class="topic__count"></span>
  `;
  header.querySelector(".topic__title").textContent = topic.title;
  header.querySelector(".topic__count").textContent = `${p.completed}/${p.total} · ${p.percent}%`;

  header.addEventListener("click", () => {
    const open = section.classList.toggle("is-open");
    header.setAttribute("aria-expanded", String(open));
  });

  // Body
  const body = document.createElement("div");
  body.className = "topic__body";
  const inner = document.createElement("div");
  inner.className = "topic__body-inner";
  const content = document.createElement("div");
  content.className = "topic__content";

  // Task list
  const list = document.createElement("ul");
  list.className = "task-list";

  for (const task of topic.tasks) {
    const complete = state.completedTaskIds.includes(task.id);
    const li = document.createElement("li");
    li.className = "task" + (complete ? " is-complete" : "");

    const inputId = `chk-${task.id}`;
    li.innerHTML = `
      <input type="checkbox" id="${inputId}" ${complete ? "checked" : ""} />
      <span class="task__box" aria-hidden="true"></span>
      <label class="task__label" for="${inputId}"></label>
    `;
    li.querySelector(".task__label").textContent = task.label;

    const input = li.querySelector("input");
    input.addEventListener("change", () => {
      li.classList.toggle("is-complete", input.checked);
      onToggleTask(task.id, input.checked);
    });

    list.appendChild(li);
  }

  // Notes
  const notes = document.createElement("div");
  notes.className = "notes";
  const notesId = `notes-${topic.id}`;
  const noteValue = state.topicNotes[topic.id] || "";
  notes.innerHTML = `
    <label class="notes__label" for="${notesId}">Instructor notes</label>
    <textarea class="notes__field" id="${notesId}" rows="2"
      placeholder="Personal reminders for this topic…"></textarea>
  `;
  const ta = notes.querySelector("textarea");
  ta.value = noteValue;
  ta.addEventListener("input", () => onNotesChange(topic.id, ta.value));

  content.appendChild(list);
  content.appendChild(notes);
  inner.appendChild(content);
  body.appendChild(inner);

  section.appendChild(header);
  section.appendChild(body);
  return section;
}

/* Programmatic expand/collapse helpers used by app.js */
export function expandAllTopics(root) {
  root.querySelectorAll(".topic").forEach((s) => {
    s.classList.add("is-open");
    const h = s.querySelector(".topic__header");
    if (h) h.setAttribute("aria-expanded", "true");
  });
}

export function collapseAllTopics(root) {
  root.querySelectorAll(".topic").forEach((s) => {
    s.classList.remove("is-open");
    const h = s.querySelector(".topic__header");
    if (h) h.setAttribute("aria-expanded", "false");
  });
}