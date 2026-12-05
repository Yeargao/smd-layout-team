import { DEFAULT_WEIGHTS, evaluateOrderingCost, extractFragmentLifelines } from "./cost.js";
import { optimizeLifelineOrder } from "./ordering.js";

export { DEFAULT_WEIGHTS, evaluateOrderingCost, optimizeLifelineOrder };

export const DEFAULT_LAYOUT_CONFIG = {
  startX: 100,
  lifelineSpacing: 160,
  startY: 120,
  messageSpacing: 60,
  fragmentPaddingX: 40,
  fragmentPaddingTop: 32,
  fragmentPaddingBottom: 24,
  nestedStep: 12,
  exhaustiveLimit: 7,
  weights: DEFAULT_WEIGHTS,
};

function normalizeLifelines(rawLifelines = []) {
  return rawLifelines.map((entry) =>
    typeof entry === "string"
      ? { id: entry }
      : { id: entry.id, ...(entry.label !== undefined ? { label: entry.label } : {}) }
  );
}

function isProperSuperset(supersetIds, subsetIds) {
  if (supersetIds.size <= subsetIds.size || subsetIds.size === 0) return false;
  for (const id of subsetIds) {
    if (!supersetIds.has(id)) return false;
  }
  return true;
}

/**
 * Computes initial coordinates for lifelines, messages, and combined fragments
 * from a logical sequence diagram description without mutating the input.
 *
 * @param {object} rawDiagram
 * @param {object} [userConfig]
 * @returns {object} LayoutModel
 */
export function computeInitialLayout(rawDiagram, userConfig = {}) {
  const config = {
    ...DEFAULT_LAYOUT_CONFIG,
    ...userConfig,
    weights: { ...DEFAULT_LAYOUT_CONFIG.weights, ...(userConfig.weights || {}) },
  };

  const normalizedLifelines = normalizeLifelines(rawDiagram?.lifelines || []);
  const lifelineById = new Map(normalizedLifelines.map((l) => [l.id, l]));
  const lifelineIds = normalizedLifelines.map((l) => l.id);

  const rawMessages = Array.isArray(rawDiagram?.messages) ? rawDiagram.messages : [];
  const rawFragments = Array.isArray(rawDiagram?.fragments) ? rawDiagram.fragments : [];

  // 1. Optimize lifeline ordering
  const { order, cost, method } = optimizeLifelineOrder(lifelineIds, rawMessages, rawFragments, {
    exhaustiveLimit: config.exhaustiveLimit,
    weights: config.weights,
  });

  // 2. Assign X coordinates to lifelines
  const xByLifelineId = new Map();
  const lifelines = order.map((id, idx) => {
    const x = config.startX + idx * config.lifelineSpacing;
    xByLifelineId.set(id, x);
    const meta = lifelineById.get(id) || { id };
    return {
      ...meta,
      x,
    };
  });

  // 3. Assign Y coordinates to message occurrences
  const messageById = new Map();
  const messages = rawMessages.map((msg, idx) => {
    const positioned = {
      id: msg.id,
      interaction: msg.interaction,
      sender: msg.sender,
      receiver: msg.receiver,
      y: config.startY + idx * config.messageSpacing,
    };
    messageById.set(positioned.id, positioned);
    return positioned;
  });

  // 4. Compute initial bounding boxes for combined fragments
  const msgSetByFragIndex = rawFragments.map((frag) => new Set(frag.messageIds || []));

  const boxByFragIndex = rawFragments.map((frag) => {
    const participantIds = extractFragmentLifelines(frag, messageById);
    const xs = [];
    for (const id of participantIds) {
      const x = xByLifelineId.get(id);
      if (x !== undefined) xs.push(x);
    }

    const minX = xs.length > 0 ? Math.min(...xs) : config.startX;
    const maxX = xs.length > 0 ? Math.max(...xs) : minX;

    const ys = [];
    if (Array.isArray(frag.messageIds)) {
      for (const msgId of frag.messageIds) {
        const msg = messageById.get(msgId);
        if (msg) ys.push(msg.y);
      }
    }

    const minY = ys.length > 0 ? Math.min(...ys) : config.startY;
    const maxY = ys.length > 0 ? Math.max(...ys) : minY;

    const x = minX - config.fragmentPaddingX;
    const y = minY - config.fragmentPaddingTop;
    const width = Math.max(maxX - minX, 0) + config.fragmentPaddingX * 2;
    const height = Math.max(maxY - minY, 0) + config.fragmentPaddingTop + config.fragmentPaddingBottom;

    return {
      left: x,
      top: y,
      right: x + width,
      bottom: y + height,
    };
  });

  // 5. Expand outer boxes around nested inner boxes (bottom-up by message count)
  const indicesBySize = rawFragments
    .map((_, idx) => idx)
    .sort((a, b) => msgSetByFragIndex[a].size - msgSetByFragIndex[b].size);

  for (const outerIdx of indicesBySize) {
    const outerMsgs = msgSetByFragIndex[outerIdx];
    const outerBox = boxByFragIndex[outerIdx];
    for (const innerIdx of indicesBySize) {
      if (outerIdx === innerIdx) continue;
      const innerMsgs = msgSetByFragIndex[innerIdx];
      if (isProperSuperset(outerMsgs, innerMsgs)) {
        const innerBox = boxByFragIndex[innerIdx];
        outerBox.left = Math.min(outerBox.left, innerBox.left - config.nestedStep);
        outerBox.top = Math.min(outerBox.top, innerBox.top - config.nestedStep);
        outerBox.right = Math.max(outerBox.right, innerBox.right + config.nestedStep);
        outerBox.bottom = Math.max(outerBox.bottom, innerBox.bottom + config.nestedStep);
      }
    }
  }

  const fragments = rawFragments.map((frag, idx) => {
    const box = boxByFragIndex[idx];
    return {
      id: frag.id,
      type: frag.type,
      origin: frag.origin || "generated",
      x: box.left,
      y: box.top,
      width: box.right - box.left,
      height: box.bottom - box.top,
      messageIds: Array.isArray(frag.messageIds) ? [...frag.messageIds] : [],
      interactions: Array.isArray(frag.interactions) ? [...frag.interactions] : [],
      ...(frag.label !== undefined ? { label: frag.label } : {}),
    };
  });

  return {
    diagramId: rawDiagram?.diagramId || "untitled",
    lifelines,
    messages,
    fragments,
    layoutMeta: {
      orderingMethod: method,
      cost,
    },
  };
}
