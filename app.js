const STORAGE_KEY = "todo-app:v1";

const PRIORITIES = /** @type {const} */ (["high", "medium", "low"]);
const PRIORITY_LABEL = {
  high: "高",
  medium: "中",
  low: "低",
};

function uid() {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

function nowIso() {
  return new Date().toISOString();
}

function formatDate(iso) {
  try {
    const d = new Date(iso);
    return new Intl.DateTimeFormat("ja-JP", {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    }).format(d);
  } catch {
    return "";
  }
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { filter: "all", todos: [] };
    const parsed = JSON.parse(raw);
    const todos = Array.isArray(parsed?.todos) ? parsed.todos : [];
    const filter =
      parsed?.filter === "active" || parsed?.filter === "done" || parsed?.filter === "all"
        ? parsed.filter
        : "all";
    // 旧データ互換: priority が無い/不正な場合は medium に揃える
    const migrated = todos
      .filter((t) => t && typeof t === "object")
      .map((t) => {
        const p = PRIORITIES.includes(t.priority) ? t.priority : "medium";
        return { ...t, priority: p };
      });
    return { filter, todos: migrated };
  } catch {
    return { filter: "all", todos: [] };
  }
}

function saveState(state) {
  localStorage.setItem(
    STORAGE_KEY,
    JSON.stringify({
      filter: state.filter,
      todos: state.todos,
    }),
  );
}

function escapeText(s) {
  return s.replace(/[&<>"']/g, (c) => {
    switch (c) {
      case "&":
        return "&amp;";
      case "<":
        return "&lt;";
      case ">":
        return "&gt;";
      case '"':
        return "&quot;";
      case "'":
        return "&#039;";
      default:
        return c;
    }
  });
}

const els = {
  form: document.getElementById("add-form"),
  input: document.getElementById("new-todo"),
  priority: document.getElementById("new-priority"),
  list: document.getElementById("list"),
  count: document.getElementById("count"),
  clearCompleted: document.getElementById("clear-completed"),
  sortByPriority: document.getElementById("sort-by-priority"),
  filterButtons: Array.from(document.querySelectorAll("[data-filter]")),
};

const state = loadState();

function visibleTodos() {
  if (state.filter === "active") return state.todos.filter((t) => !t.done);
  if (state.filter === "done") return state.todos.filter((t) => t.done);
  return state.todos;
}

function updateFilterUI() {
  for (const btn of els.filterButtons) {
    const active = btn.dataset.filter === state.filter;
    btn.setAttribute("aria-pressed", active ? "true" : "false");
  }
}

function updateCountUI() {
  const active = state.todos.filter((t) => !t.done).length;
  const total = state.todos.length;
  els.count.textContent = `未完了 ${active} / 全${total}`;
}

function render() {
  updateFilterUI();
  updateCountUI();

  const todos = visibleTodos();
  if (todos.length === 0) {
    els.list.innerHTML = `
      <li class="item" style="justify-content:center; grid-template-columns: 1fr;">
        <div class="text">
          <div class="label" style="color: rgba(255,255,255,0.72);">TODOがありません</div>
          <div class="meta">上の入力欄から追加できます</div>
        </div>
      </li>
    `;
    return;
  }

  els.list.innerHTML = todos
    .map((t) => {
      const safe = escapeText(t.text);
      const priority = PRIORITIES.includes(t.priority) ? t.priority : "medium";
      const priorityLabel = PRIORITY_LABEL[priority] ?? "中";
      const created = t.createdAt ? formatDate(t.createdAt) : "";
      const updated = t.updatedAt ? formatDate(t.updatedAt) : "";
      const meta = updated && updated !== created ? `更新: ${updated}` : `作成: ${created}`;
      return `
        <li class="item priority-${priority} ${t.done ? "done" : ""}" data-id="${t.id}" draggable="true">
          <input class="check" type="checkbox" ${t.done ? "checked" : ""} aria-label="完了" />
          <div class="text">
            <div class="label" title="ダブルクリックで編集">${safe}</div>
            <div class="badges" aria-label="重要度">
              <span class="badge ${priority}">
                <span class="dot" aria-hidden="true"></span>
                重要度: ${escapeText(priorityLabel)}
              </span>
            </div>
            <div class="meta">${escapeText(meta)}</div>
          </div>
          <div class="row-actions">
            <span class="drag-handle" aria-hidden="true" title="ドラッグで並び替え"></span>
            <select class="priority-select" data-action="priority" aria-label="重要度を変更">
              <option value="high" ${priority === "high" ? "selected" : ""}>高</option>
              <option value="medium" ${priority === "medium" ? "selected" : ""}>中</option>
              <option value="low" ${priority === "low" ? "selected" : ""}>低</option>
            </select>
            <button class="icon-btn" data-action="edit" type="button">編集</button>
            <button class="icon-btn danger" data-action="delete" type="button">削除</button>
          </div>
        </li>
      `;
    })
    .join("");
}

function addTodo(text, priority) {
  const trimmed = text.trim();
  if (!trimmed) return;
  const p = PRIORITIES.includes(priority) ? priority : "medium";
  state.todos.unshift({
    id: uid(),
    text: trimmed,
    done: false,
    priority: p,
    createdAt: nowIso(),
    updatedAt: nowIso(),
  });
  saveState(state);
  render();
}

function toggleTodo(id, done) {
  const t = state.todos.find((x) => x.id === id);
  if (!t) return;
  t.done = done;
  t.updatedAt = nowIso();
  saveState(state);
  render();
}

function deleteTodo(id) {
  const idx = state.todos.findIndex((x) => x.id === id);
  if (idx === -1) return;
  state.todos.splice(idx, 1);
  saveState(state);
  render();
}

function setPriority(id, priority) {
  const t = state.todos.find((x) => x.id === id);
  if (!t) return;
  const p = PRIORITIES.includes(priority) ? priority : "medium";
  t.priority = p;
  t.updatedAt = nowIso();
  saveState(state);
  render();
}

function sortTodosByPriority() {
  const weight = { high: 0, medium: 1, low: 2 };
  const oldIndex = new Map(state.todos.map((t, i) => [t.id, i]));
  state.todos.sort((a, b) => {
    const pa = PRIORITIES.includes(a.priority) ? a.priority : "medium";
    const pb = PRIORITIES.includes(b.priority) ? b.priority : "medium";
    const wa = weight[pa] ?? 1;
    const wb = weight[pb] ?? 1;
    if (wa !== wb) return wa - wb;
    return (oldIndex.get(a.id) ?? 0) - (oldIndex.get(b.id) ?? 0);
  });
  saveState(state);
  render();
}

function reorderVisibleTodos(dragId, dropId) {
  if (!dragId || !dropId || dragId === dropId) return;

  const vis = visibleTodos().map((t) => t.id);
  const set = new Set(vis);
  if (!set.has(dragId) || !set.has(dropId)) return;

  const from = vis.indexOf(dragId);
  const to = vis.indexOf(dropId);
  if (from === -1 || to === -1) return;

  vis.splice(from, 1);
  vis.splice(to, 0, dragId);

  const nextVisibleIndex = new Map(vis.map((id, i) => [id, i]));
  const visibleTodosSorted = state.todos
    .filter((t) => set.has(t.id))
    .slice()
    .sort((a, b) => (nextVisibleIndex.get(a.id) ?? 0) - (nextVisibleIndex.get(b.id) ?? 0));

  let vi = 0;
  state.todos = state.todos.map((t) => {
    if (!set.has(t.id)) return t;
    return visibleTodosSorted[vi++];
  });

  saveState(state);
  render();
}

function clearCompleted() {
  state.todos = state.todos.filter((t) => !t.done);
  saveState(state);
  render();
}

function setFilter(filter) {
  state.filter = filter;
  saveState(state);
  render();
}

function startEdit(li) {
  const id = li.dataset.id;
  const t = state.todos.find((x) => x.id === id);
  if (!t) return;

  const labelEl = li.querySelector(".label");
  if (!labelEl) return;

  const input = document.createElement("input");
  input.className = "edit-input";
  input.type = "text";
  input.value = t.text;
  input.maxLength = 200;
  input.setAttribute("aria-label", "TODOを編集");

  labelEl.replaceWith(input);
  input.focus();
  input.setSelectionRange(input.value.length, input.value.length);

  function cancel() {
    input.replaceWith(labelEl);
  }

  function commit() {
    const next = input.value.trim();
    if (!next) {
      deleteTodo(id);
      return;
    }
    t.text = next;
    t.updatedAt = nowIso();
    saveState(state);
    render();
  }

  input.addEventListener("keydown", (e) => {
    if (e.key === "Enter") commit();
    if (e.key === "Escape") cancel();
  });
  input.addEventListener("blur", () => commit());
}

els.form.addEventListener("submit", (e) => {
  e.preventDefault();
  addTodo(els.input.value, els.priority?.value);
  els.input.value = "";
  els.input.focus();
});

els.filterButtons.forEach((btn) => {
  btn.addEventListener("click", () => {
    setFilter(btn.dataset.filter);
  });
});

els.clearCompleted.addEventListener("click", () => clearCompleted());
els.sortByPriority?.addEventListener("click", () => sortTodosByPriority());

els.list.addEventListener("click", (e) => {
  const li = e.target.closest?.("li.item");
  if (!li) return;
  const id = li.dataset.id;

  const action = e.target?.dataset?.action;
  if (action === "delete") return deleteTodo(id);
  if (action === "edit") return startEdit(li);

  if (e.target.classList?.contains("check")) {
    return toggleTodo(id, e.target.checked);
  }
});

els.list.addEventListener("change", (e) => {
  const li = e.target.closest?.("li.item");
  if (!li) return;
  const id = li.dataset.id;
  const action = e.target?.dataset?.action;
  if (action === "priority") {
    return setPriority(id, e.target.value);
  }
});

els.list.addEventListener("dblclick", (e) => {
  const li = e.target.closest?.("li.item");
  if (!li) return;
  startEdit(li);
});

let dragId = null;

els.list.addEventListener("dragstart", (e) => {
  const li = e.target.closest?.("li.item");
  if (!li) return;
  dragId = li.dataset.id;
  li.classList.add("dragging");
  e.dataTransfer?.setData("text/plain", dragId);
  e.dataTransfer?.setDragImage?.(li, 20, 20);
});

els.list.addEventListener("dragend", () => {
  dragId = null;
  for (const el of els.list.querySelectorAll(".item.drag-over, .item.dragging")) {
    el.classList.remove("drag-over", "dragging");
  }
});

els.list.addEventListener("dragover", (e) => {
  const li = e.target.closest?.("li.item");
  if (!li) return;
  e.preventDefault();
  for (const el of els.list.querySelectorAll(".item.drag-over")) {
    if (el !== li) el.classList.remove("drag-over");
  }
  li.classList.add("drag-over");
});

els.list.addEventListener("dragleave", (e) => {
  const li = e.target.closest?.("li.item");
  if (!li) return;
  if (li.contains(e.relatedTarget)) return;
  li.classList.remove("drag-over");
});

els.list.addEventListener("drop", (e) => {
  const li = e.target.closest?.("li.item");
  if (!li) return;
  e.preventDefault();
  const dropId = li.dataset.id;
  const fromData = e.dataTransfer?.getData("text/plain");
  reorderVisibleTodos(fromData || dragId, dropId);
});

render();
