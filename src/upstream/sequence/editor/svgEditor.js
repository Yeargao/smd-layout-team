import {
  addFragmentInteraction,
  cloneModel,
  createUserFragment,
  deleteUserFragment,
  moveFragment,
  moveLifeline,
  moveMessage,
  removeFragmentInteraction,
  resizeFragment,
} from "./editorState.js";
import { createContextMenu, createInteractionModal } from "./interactionModal.js";

const SVG_NS = "http://www.w3.org/2000/svg";

function svgEl(tag, attrs = {}) {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [key, val] of Object.entries(attrs)) {
    el.setAttribute(key, String(val));
  }
  return el;
}

/**
 * Mounts an interactive simplified UML Sequence Diagram editor inside `containerEl`.
 *
 * @param {HTMLElement} containerEl
 * @param {object} initialModel - LayoutModel matching web/shared/DATA_MODEL.md
 * @param {object} [options]
 * @param {(model: object) => void} [options.onChange]
 * @returns {{ getModel: () => object, setModel: (nextModel: object) => void, destroy: () => void }}
 */
export function mountEditor(containerEl, initialModel, options = {}) {
  const onChange = typeof options.onChange === "function" ? options.onChange : () => {};
  let state = cloneModel(initialModel);
  let drawModeType = null; // null | "ignore" | "consider"
  let dragAction = null;

  containerEl.classList.add("dsd-editor-root");
  containerEl.innerHTML = "";

  const banner = document.createElement("div");
  banner.className = "dsd-draw-banner";
  banner.hidden = true;
  containerEl.appendChild(banner);

  const svg = svgEl("svg", { class: "dsd-svg-canvas", 'aria-label':'Sequence Diagram canvas' });
  containerEl.appendChild(svg);

  const contextMenu = createContextMenu(containerEl, {
    onSelectType(type) {
      drawModeType = type;
      svg.classList.add("dsd-crosshair");
      banner.textContent = `Draw mode: Drag a rectangle on the canvas to create a "${type}" block (Esc to cancel).`;
      banner.hidden = false;
    },
  });

  const modal = createInteractionModal(containerEl);

  function getSvgPoint(clientX, clientY) {
    const matrix=svg.getScreenCTM();
    if(matrix){const point=new DOMPoint(clientX,clientY).matrixTransform(matrix.inverse());return {x:point.x,y:point.y};}
    const rect=svg.getBoundingClientRect();return {x:clientX-rect.left,y:clientY-rect.top};
  }

  function cancelDrawMode() {
    drawModeType = null;
    svg.classList.remove("dsd-crosshair");
    banner.hidden = true;
  }

  function updateState(nextState, emit = true) {
    state = nextState;
    render();
    if (emit) onChange(cloneModel(state));
  }

  function getAvailableInteractions() {
    const set = new Set();
    for (const msg of state.messages) {
      if (msg.interaction) set.add(msg.interaction);
    }
    return [...set];
  }

  function openFragmentEditor(fragmentId) {
    const frag = state.fragments.find((f) => f.id === fragmentId);
    if (!frag) return;
    modal.open(frag, getAvailableInteractions(), {
      onAdd(fId, name) {
        updateState(addFragmentInteraction(state, fId, name));
        return state.fragments.find((f) => f.id === fId);
      },
      onRemove(fId, name) {
        updateState(removeFragmentInteraction(state, fId, name));
        return state.fragments.find((f) => f.id === fId);
      },
      onDelete(fId) {
        updateState(deleteUserFragment(state, fId));
      },
    });
  }

  function render() {
    const maxX = Math.max(960, ...state.lifelines.map((l) => l.x + 140), ...state.fragments.map((f) => f.x + f.width + 60));
    const maxY = Math.max(540, ...state.messages.map((m) => m.y + 120), ...state.fragments.map((f) => f.y + f.height + 60));
    svg.setAttribute("viewBox", `0 0 ${maxX} ${maxY}`);
    svg.setAttribute("width", String(maxX));
    svg.setAttribute("height", String(maxY));
    svg.innerHTML = "";

    // Arrowhead marker
    const defs = svgEl("defs");
    const marker = svgEl("marker", {
      id: "dsd-arrowhead",
      markerWidth: 10,
      markerHeight: 7,
      refX: 9,
      refY: 3.5,
      orient: "auto",
    });
    marker.appendChild(svgEl("polygon", { points: "0 0, 10 3.5, 0 7", fill: "#1e293b" }));
    defs.appendChild(marker);
    svg.appendChild(defs);

    // 1. Lifelines (rendered behind messages, vertical dashed lines without termination)
    const lifelineXById = new Map();
    const lifelineLayer = svgEl("g", { class: "dsd-layer-lifelines" });
    for (const ll of state.lifelines) {
      lifelineXById.set(ll.id, ll.x);
      const group = svgEl("g", { class: "dsd-lifeline", "data-id": ll.id });

      group.appendChild(
        svgEl("line", {
          x1: ll.x,
          y1: 56,
          x2: ll.x,
          y2: maxY - 20,
          class: "dsd-lifeline-line",
        })
      );

      const headerRect = svgEl("rect", {
        x: ll.x - 45,
        y: 20,
        width: 90,
        height: 36,
        rx: 6,
        class: "dsd-lifeline-box",
      });
      const headerText = svgEl("text", {
        x: ll.x,
        y: 43,
        "text-anchor": "middle",
        class: "dsd-lifeline-label",
      });
      headerText.textContent = ll.label || ll.id;

      group.append(headerRect, headerText);
      group.addEventListener("mousedown", (e) => {
        if (e.button !== 0 || drawModeType) return;
        e.stopPropagation();
        const pt = getSvgPoint(e.clientX, e.clientY);
        dragAction = {
          kind: "lifeline",
          id: ll.id,
          offsetX: ll.x - pt.x,
        };
      });

      lifelineLayer.appendChild(group);
    }
    svg.appendChild(lifelineLayer);

    // 2. Combined Fragments
    const fragLayer = svgEl("g", { class: "dsd-layer-fragments" });
    for (const frag of state.fragments) {
      const isFilterFrag = frag.type === "ignore" || frag.type === "consider";
      const group = svgEl("g", {
        class: `dsd-fragment dsd-fragment-${frag.type}`,
        "data-id": frag.id,
      });

      group.appendChild(
        svgEl("rect", {
          x: frag.x,
          y: frag.y,
          width: frag.width,
          height: frag.height,
          rx: 4,
          class: "dsd-fragment-rect",
        })
      );

      const listSummary =
        isFilterFrag && Array.isArray(frag.interactions) && frag.interactions.length > 0
          ? ` [${frag.interactions.join(", ")}]`
          : isFilterFrag
            ? " [edit...]"
            : "";
      const tagLabel = `${frag.label || frag.type}${listSummary}`;
      const tagWidth = Math.max(64, Math.min(frag.width - 8, tagLabel.length * 7.5 + 18));

      const tagRect = svgEl("rect", {
        x: frag.x,
        y: frag.y,
        width: tagWidth,
        height: 22,
        class: "dsd-fragment-tag",
      });
      const tagText = svgEl("text", {
        x: frag.x + 8,
        y: frag.y + 15,
        class: "dsd-fragment-tag-text",
      });
      tagText.textContent = tagLabel;

      const tagGroup = svgEl("g", { class: "dsd-fragment-handle" });
      tagGroup.append(tagRect, tagText);

      let movedDuringFragDrag = false;
      tagGroup.addEventListener("mousedown", (e) => {
        if (e.button !== 0 || drawModeType) return;
        e.stopPropagation();
        movedDuringFragDrag = false;
        const pt = getSvgPoint(e.clientX, e.clientY);
        dragAction = {
          kind: "fragment-move",
          id: frag.id,
          lastX: pt.x,
          lastY: pt.y,
          onMoved: () => {
            movedDuringFragDrag = true;
          },
        };
      });

      if (isFilterFrag) {
        tagGroup.classList.add("dsd-clickable");
        tagGroup.addEventListener("click", (e) => {
          if (movedDuringFragDrag) return;
          e.stopPropagation();
          openFragmentEditor(frag.id);
        });
      }

      const resizeHandle = svgEl("rect", {
        x: frag.x + frag.width - 10,
        y: frag.y + frag.height - 10,
        width: 10,
        height: 10,
        class: "dsd-resize-handle",
      });
      resizeHandle.addEventListener("mousedown", (e) => {
        if (e.button !== 0 || drawModeType) return;
        e.stopPropagation();
        const pt = getSvgPoint(e.clientX, e.clientY);
        dragAction = {
          kind: "fragment-resize",
          id: frag.id,
          startX: pt.x,
          startY: pt.y,
          origW: frag.width,
          origH: frag.height,
        };
      });

      group.append(tagGroup, resizeHandle);
      fragLayer.appendChild(group);
    }
    svg.appendChild(fragLayer);

    // 3. Messages (ordinary arrows, vertically draggable)
    const msgLayer = svgEl("g", { class: "dsd-layer-messages" });
    for (const msg of state.messages) {
      const sx = lifelineXById.get(msg.sender);
      const rx = lifelineXById.get(msg.receiver);
      if (sx === undefined || rx === undefined) continue;

      const group = svgEl("g", { class: "dsd-message", "data-id": msg.id });

      if (sx === rx) {
        // Self-message loop
        const d = `M ${sx} ${msg.y} L ${sx + 40} ${msg.y} L ${sx + 40} ${msg.y + 20} L ${sx + 4} ${msg.y + 20}`;
        group.appendChild(
          svgEl("path", { d, fill: "none", class: "dsd-message-line", "marker-end": "url(#dsd-arrowhead)" })
        );
        group.appendChild(svgEl("path", { d, fill: "none", class: "dsd-message-hit" }));
        const label = svgEl("text", { x: sx + 46, y: msg.y + 12, class: "dsd-message-label" });
        label.textContent = msg.interaction;
        group.appendChild(label);
      } else {
        const dir = rx > sx ? 1 : -1;
        group.appendChild(
          svgEl("line", {
            x1: sx,
            y1: msg.y,
            x2: rx - dir * 4,
            y2: msg.y,
            class: "dsd-message-line",
            "marker-end": "url(#dsd-arrowhead)",
          })
        );
        group.appendChild(
          svgEl("line", {
            x1: sx,
            y1: msg.y,
            x2: rx,
            y2: msg.y,
            class: "dsd-message-hit",
          })
        );
        const label = svgEl("text", {
          x: (sx + rx) / 2,
          y: msg.y - 7,
          "text-anchor": "middle",
          class: "dsd-message-label",
        });
        label.textContent = msg.interaction;
        group.appendChild(label);
      }

      group.addEventListener("mousedown", (e) => {
        if (e.button !== 0 || drawModeType) return;
        e.stopPropagation();
        const pt = getSvgPoint(e.clientX, e.clientY);
        dragAction = {
          kind: "message",
          id: msg.id,
          offsetY: msg.y - pt.y,
        };
      });

      msgLayer.appendChild(group);
    }
    svg.appendChild(msgLayer);
  }

  // Canvas interactions: right-click context menu & draw-mode rectangle
  const onContextMenu = (e) => {
    e.preventDefault();
    contextMenu.show(e.clientX, e.clientY);
  };

  const onSvgMouseDown = (e) => {
    contextMenu.hide();
    if (!drawModeType || e.button !== 0) return;
    const pt = getSvgPoint(e.clientX, e.clientY);
    const preview = svgEl("rect", {
      x: pt.x,
      y: pt.y,
      width: 1,
      height: 1,
      class: "dsd-draw-preview",
    });
    svg.appendChild(preview);
    dragAction = {
      kind: "draw-fragment",
      type: drawModeType,
      x1: pt.x,
      y1: pt.y,
      x2: pt.x,
      y2: pt.y,
      preview,
    };
  };

  const onWindowMouseMove = (e) => {
    if (!dragAction) return;
    const pt = getSvgPoint(e.clientX, e.clientY);

    if (dragAction.kind === "lifeline") {
      updateState(moveLifeline(state, dragAction.id, pt.x + dragAction.offsetX));
    } else if (dragAction.kind === "message") {
      updateState(moveMessage(state, dragAction.id, pt.y + dragAction.offsetY));
    } else if (dragAction.kind === "fragment-move") {
      const dx = pt.x - dragAction.lastX;
      const dy = pt.y - dragAction.lastY;
      if (Math.abs(dx) > 1 || Math.abs(dy) > 1) {
        dragAction.onMoved();
        dragAction.lastX = pt.x;
        dragAction.lastY = pt.y;
        updateState(moveFragment(state, dragAction.id, dx, dy));
      }
    } else if (dragAction.kind === "fragment-resize") {
      const width = dragAction.origW + (pt.x - dragAction.startX);
      const height = dragAction.origH + (pt.y - dragAction.startY);
      updateState(resizeFragment(state, dragAction.id, { width, height }));
    } else if (dragAction.kind === "draw-fragment") {
      dragAction.x2 = pt.x;
      dragAction.y2 = pt.y;
      const x = Math.min(dragAction.x1, pt.x);
      const y = Math.min(dragAction.y1, pt.y);
      const w = Math.abs(pt.x - dragAction.x1);
      const h = Math.abs(pt.y - dragAction.y1);
      dragAction.preview.setAttribute("x", String(x));
      dragAction.preview.setAttribute("y", String(y));
      dragAction.preview.setAttribute("width", String(w));
      dragAction.preview.setAttribute("height", String(h));
    }
  };

  const onWindowMouseUp = () => {
    if (!dragAction) return;
    if (dragAction.kind === "draw-fragment") {
      const { type, x1, y1, x2, y2, preview } = dragAction;
      preview.remove();
      const { model: next } = createUserFragment(state, { type, x1, y1, x2, y2 });
      cancelDrawMode();
      updateState(next);
    }
    dragAction = null;
  };

  const onKeyDown = (e) => {
    if (e.key === "Escape" && drawModeType) {
      cancelDrawMode();
      dragAction = null;
    }
  };

  svg.addEventListener("contextmenu", onContextMenu);
  svg.addEventListener("mousedown", onSvgMouseDown);
  window.addEventListener("mousemove", onWindowMouseMove);
  window.addEventListener("mouseup", onWindowMouseUp);
  document.addEventListener("keydown", onKeyDown);

  render();

  return {
    setDrawMode(type){
      if(type!=='ignore'&&type!=='consider'){cancelDrawMode();return;}
      drawModeType=type;svg.classList.add('dsd-crosshair');banner.textContent='Draw '+type+' block (Esc to cancel)';banner.hidden=false;
    },
    fit(){const w=Number(svg.getAttribute('width')),h=Number(svg.getAttribute('height'));const scale=Math.min(1,containerEl.clientWidth/w,containerEl.clientHeight/h);if(scale>0){svg.style.width=(w*scale)+'px';svg.style.height=(h*scale)+'px';containerEl.scrollTo(0,0);}},
    getModel() {
      return cloneModel(state);
    },
    setModel(nextModel) {
      cancelDrawMode();
      updateState(cloneModel(nextModel), false);
    },
    destroy() {
      svg.removeEventListener("contextmenu", onContextMenu);
      svg.removeEventListener("mousedown", onSvgMouseDown);
      window.removeEventListener("mousemove", onWindowMouseMove);
      window.removeEventListener("mouseup", onWindowMouseUp);
      document.removeEventListener("keydown", onKeyDown);
      contextMenu.destroy();
      modal.destroy();
      containerEl.innerHTML = "";
    },
  };
}
