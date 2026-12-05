/**
 * Floating HTML context menu (right-click) and interaction-list editor modal
 * for `ignore` and `consider` combined fragments.
 */

/**
 * Creates a right-click context menu for creating `consider` or `ignore` blocks.
 *
 * @param {HTMLElement} containerEl
 * @param {{ onSelectType: (type: "consider" | "ignore") => void }} handlers
 */
export function createContextMenu(containerEl, { onSelectType }) {
  const menu = document.createElement("div");
  menu.className = "dsd-context-menu";
  menu.hidden = true;

  const items = [
    { type: "consider", label: "Create consider block" },
    { type: "ignore", label: "Create ignore block" },
  ];

  for (const item of items) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "dsd-context-menu-item";
    btn.textContent = item.label;
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      hide();
      onSelectType(item.type);
    });
    menu.appendChild(btn);
  }

  containerEl.appendChild(menu);

  function show(clientX, clientY) {
    const rect = containerEl.getBoundingClientRect();
    menu.style.left = `${Math.max(0, clientX - rect.left)}px`;
    menu.style.top = `${Math.max(0, clientY - rect.top)}px`;
    menu.hidden = false;
  }

  function hide() {
    menu.hidden = true;
  }

  const onDocClick = () => hide();
  const onKeyDown = (e) => {
    if (e.key === "Escape") hide();
  };

  document.addEventListener("click", onDocClick);
  document.addEventListener("keydown", onKeyDown);

  return {
    show,
    hide,
    destroy() {
      document.removeEventListener("click", onDocClick);
      document.removeEventListener("keydown", onKeyDown);
      menu.remove();
    },
  };
}

/**
 * Creates an interaction-list editor modal for `ignore` / `consider` fragments
 * (supports both `"generated"` and `"user"` fragments).
 *
 * @param {HTMLElement} containerEl
 */
export function createInteractionModal(containerEl) {
  const backdrop = document.createElement("div");
  backdrop.className = "dsd-modal-backdrop";
  backdrop.hidden = true;

  const modal = document.createElement("div");
  modal.className = "dsd-modal";
  backdrop.appendChild(modal);

  const header = document.createElement("div");
  header.className = "dsd-modal-header";
  const titleEl = document.createElement("h3");
  const closeBtn = document.createElement("button");
  closeBtn.type = "button";
  closeBtn.className = "dsd-modal-close";
  closeBtn.textContent = "×";
  header.append(titleEl, closeBtn);

  const metaEl = document.createElement("div");
  metaEl.className = "dsd-modal-meta";

  const chipsEl = document.createElement("div");
  chipsEl.className = "dsd-chip-list";

  const form = document.createElement("form");
  form.className = "dsd-modal-form";
  const input = document.createElement("input");
  input.type = "text";
  input.placeholder = "Add an interaction (e.g. i3)...";
  const addBtn = document.createElement("button");
  addBtn.type = "submit";
  addBtn.textContent = "Add";
  form.append(input, addBtn);

  const suggestionsWrap = document.createElement("div");
  suggestionsWrap.className = "dsd-suggestions";

  const footer = document.createElement("div");
  footer.className = "dsd-modal-footer";
  const deleteBtn = document.createElement("button");
  deleteBtn.type = "button";
  deleteBtn.className = "dsd-btn-danger";
  deleteBtn.textContent = "Delete User Block";
  const doneBtn = document.createElement("button");
  doneBtn.type = "button";
  doneBtn.className = "dsd-btn-primary";
  doneBtn.textContent = "Done";
  footer.append(deleteBtn, doneBtn);

  modal.append(header, metaEl, chipsEl, form, suggestionsWrap, footer);
  containerEl.appendChild(backdrop);

  let activeCallbacks = null;
  let activeFragment = null;
  let activeAvailableInteractions = [];

  function render() {
    if (!activeFragment) return;
    titleEl.textContent = `${activeFragment.type} — Interaction List`;
    metaEl.textContent = `ID: ${activeFragment.id} (${activeFragment.origin})`;
    deleteBtn.hidden = activeFragment.origin !== "user";

    chipsEl.innerHTML = "";
    if (!activeFragment.interactions || activeFragment.interactions.length === 0) {
      const empty = document.createElement("span");
      empty.className = "dsd-empty-hint";
      empty.textContent = "No interactions listed yet.";
      chipsEl.appendChild(empty);
    } else {
      for (const name of activeFragment.interactions) {
        const chip = document.createElement("span");
        chip.className = "dsd-chip";
        const label = document.createElement("span");
        label.textContent = name;
        const remove = document.createElement("button");
        remove.type = "button";
        remove.textContent = "×";
        remove.title = `Remove ${name}`;
        remove.addEventListener("click", () => {
          activeFragment = activeCallbacks.onRemove(activeFragment.id, name);
          render();
        });
        chip.append(label, remove);
        chipsEl.appendChild(chip);
      }
    }

    suggestionsWrap.innerHTML = "";
    const remaining = activeAvailableInteractions.filter(
      (i) => !(activeFragment.interactions || []).includes(i)
    );
    if (remaining.length > 0) {
      const hint = document.createElement("span");
      hint.className = "dsd-suggestions-label";
      hint.textContent = "Quick add:";
      suggestionsWrap.appendChild(hint);
      for (const name of remaining) {
        const qBtn = document.createElement("button");
        qBtn.type = "button";
        qBtn.className = "dsd-suggestion-btn";
        qBtn.textContent = `+ ${name}`;
        qBtn.addEventListener("click", () => {
          activeFragment = activeCallbacks.onAdd(activeFragment.id, name);
          render();
        });
        suggestionsWrap.appendChild(qBtn);
      }
    }
  }

  function open(fragment, availableInteractions, callbacks) {
    activeFragment = fragment;
    activeAvailableInteractions = availableInteractions;
    activeCallbacks = callbacks;
    backdrop.hidden = false;
    render();
    input.focus();
  }

  function close() {
    backdrop.hidden = true;
    activeFragment = null;
    activeCallbacks = null;
  }

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    if (!activeFragment || !activeCallbacks) return;
    const val = input.value.trim();
    if (!val) return;
    activeFragment = activeCallbacks.onAdd(activeFragment.id, val);
    input.value = "";
    render();
  });

  deleteBtn.addEventListener("click", () => {
    if (!activeFragment || !activeCallbacks) return;
    activeCallbacks.onDelete(activeFragment.id);
    close();
  });

  closeBtn.addEventListener("click", close);
  doneBtn.addEventListener("click", close);
  backdrop.addEventListener("click", (e) => {
    if (e.target === backdrop) close();
  });

  const onKeyDown = (e) => {
    if (!backdrop.hidden && e.key === "Escape") close();
  };
  document.addEventListener("keydown", onKeyDown);

  return {
    open,
    close,
    destroy() {
      document.removeEventListener("keydown", onKeyDown);
      backdrop.remove();
    },
  };
}
