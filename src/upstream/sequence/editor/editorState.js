/**
 * Pure, DOM-free state transformations for the interactive sequence diagram editor.
 * Every operation returns a deep-cloned LayoutModel without mutating its input.
 */

const MIN_LIFELINE_X = 40;
const MIN_MESSAGE_Y = 80;
const MIN_FRAGMENT_XY = 10;
const MIN_FRAGMENT_WIDTH = 80;
const MIN_FRAGMENT_HEIGHT = 50;
const GENERATED_PADDING_X = 40;

/**
 * Deep-clones a LayoutModel.
 * @param {object} model
 * @returns {object}
 */
export function cloneModel(model) {
  return JSON.parse(JSON.stringify(model));
}

function clamp(value, min) {
  return value < min ? min : value;
}

function getFragmentParticipants(frag, messageById) {
  const ids = new Set();
  if (Array.isArray(frag.messageIds)) {
    for (const msgId of frag.messageIds) {
      const msg = messageById.get(msgId);
      if (!msg) continue;
      if (msg.sender) ids.add(msg.sender);
      if (msg.receiver) ids.add(msg.receiver);
    }
  }
  return ids;
}

/**
 * Moves a lifeline horizontally, re-sorts lifelines by x, and adjusts
 * horizontal bounds of `origin === "generated"` fragments whose messages
 * involve lifelines.
 *
 * @param {object} model
 * @param {string} lifelineId
 * @param {number} newX
 * @returns {object}
 */
export function moveLifeline(model, lifelineId, newX) {
  const next = cloneModel(model);
  const target = next.lifelines.find((l) => l.id === lifelineId);
  if (!target) return next;

  target.x = clamp(Math.round(newX), MIN_LIFELINE_X);
  next.lifelines.sort((a, b) => a.x - b.x);

  const xByLifelineId = new Map(next.lifelines.map((l) => [l.id, l.x]));
  const messageById = new Map(next.messages.map((m) => [m.id, m]));

  for (const frag of next.fragments) {
    if (frag.origin !== "generated") continue;
    const participants = getFragmentParticipants(frag, messageById);
    if (!participants.has(lifelineId)) continue;

    const xs = [];
    for (const id of participants) {
      const x = xByLifelineId.get(id);
      if (x !== undefined) xs.push(x);
    }
    if (xs.length === 0) continue;

    const minX = Math.min(...xs);
    const maxX = Math.max(...xs);
    frag.x = clamp(minX - GENERATED_PADDING_X, MIN_FRAGMENT_XY);
    frag.width = Math.max(maxX - minX + GENERATED_PADDING_X * 2, MIN_FRAGMENT_WIDTH);
  }

  return next;
}

/**
 * Moves a message occurrence vertically without altering sender, receiver,
 * interaction, or id.
 *
 * @param {object} model
 * @param {string} messageId
 * @param {number} newY
 * @returns {object}
 */
export function moveMessage(model, messageId, newY) {
  const next = cloneModel(model);
  const msg = next.messages.find((m) => m.id === messageId);
  if (!msg) return next;

  msg.y = clamp(Math.round(newY), MIN_MESSAGE_Y);
  return next;
}

/**
 * Translates a combined fragment by (dx, dy).
 *
 * @param {object} model
 * @param {string} fragmentId
 * @param {number} dx
 * @param {number} dy
 * @returns {object}
 */
export function moveFragment(model, fragmentId, dx, dy) {
  const next = cloneModel(model);
  const frag = next.fragments.find((f) => f.id === fragmentId);
  if (!frag) return next;

  frag.x = clamp(Math.round(frag.x + dx), MIN_FRAGMENT_XY);
  frag.y = clamp(Math.round(frag.y + dy), MIN_FRAGMENT_XY);
  return next;
}

/**
 * Resizes/repositions a combined fragment while enforcing minimum dimensions.
 *
 * @param {object} model
 * @param {string} fragmentId
 * @param {{ x?: number, y?: number, width?: number, height?: number }} bounds
 * @returns {object}
 */
export function resizeFragment(model, fragmentId, bounds) {
  const next = cloneModel(model);
  const frag = next.fragments.find((f) => f.id === fragmentId);
  if (!frag) return next;

  if (bounds.x !== undefined) frag.x = clamp(Math.round(bounds.x), MIN_FRAGMENT_XY);
  if (bounds.y !== undefined) frag.y = clamp(Math.round(bounds.y), MIN_FRAGMENT_XY);
  if (bounds.width !== undefined) frag.width = Math.max(Math.round(bounds.width), MIN_FRAGMENT_WIDTH);
  if (bounds.height !== undefined) frag.height = Math.max(Math.round(bounds.height), MIN_FRAGMENT_HEIGHT);

  return next;
}

/**
 * Creates a new user-drawn `ignore` or `consider` combined fragment.
 * Normalizes reverse-direction drag coordinates and enforces minimum dimensions.
 *
 * @param {object} model
 * @param {{ type: "ignore" | "consider", x1: number, y1: number, x2: number, y2: number }} spec
 * @returns {{ model: object, fragment: object }}
 */
export function createUserFragment(model, { type, x1, y1, x2, y2 }) {
  if (type !== "ignore" && type !== "consider") {
    throw new Error(`Invalid user fragment type "${type}". Must be "ignore" or "consider".`);
  }

  const next = cloneModel(model);
  const existingIds = new Set(next.fragments.map((f) => f.id));
  let counter = 1;
  while (existingIds.has(`frag_user_${type}_${counter}`)) {
    counter += 1;
  }

  const left = clamp(Math.round(Math.min(x1, x2)), MIN_FRAGMENT_XY);
  const top = clamp(Math.round(Math.min(y1, y2)), MIN_FRAGMENT_XY);
  const width = Math.max(Math.round(Math.abs(x2 - x1)), MIN_FRAGMENT_WIDTH);
  const height = Math.max(Math.round(Math.abs(y2 - y1)), MIN_FRAGMENT_HEIGHT);

  const fragment = {
    id: `frag_user_${type}_${counter}`,
    type,
    origin: "user",
    x: left,
    y: top,
    width,
    height,
    messageIds: [],
    interactions: [],
  };

  next.fragments.push(fragment);
  return { model: next, fragment };
}

/**
 * Adds an interaction name to a fragment's `interactions` list (both generated and user).
 * Ignores blank strings and prevents duplicates.
 *
 * @param {object} model
 * @param {string} fragmentId
 * @param {string} interactionName
 * @returns {object}
 */
export function addFragmentInteraction(model, fragmentId, interactionName) {
  const trimmed = typeof interactionName === "string" ? interactionName.trim() : "";
  const next = cloneModel(model);
  if (!trimmed) return next;

  const frag = next.fragments.find((f) => f.id === fragmentId);
  if (!frag) return next;

  if (!Array.isArray(frag.interactions)) {
    frag.interactions = [];
  }
  if (!frag.interactions.includes(trimmed)) {
    frag.interactions.push(trimmed);
  }
  return next;
}

/**
 * Removes an interaction name from a fragment's `interactions` list.
 *
 * @param {object} model
 * @param {string} fragmentId
 * @param {string} interactionName
 * @returns {object}
 */
export function removeFragmentInteraction(model, fragmentId, interactionName) {
  const next = cloneModel(model);
  const frag = next.fragments.find((f) => f.id === fragmentId);
  if (!frag || !Array.isArray(frag.interactions)) return next;

  frag.interactions = frag.interactions.filter((item) => item !== interactionName);
  return next;
}

/**
 * Deletes a fragment only if `origin === "user"`.
 *
 * @param {object} model
 * @param {string} fragmentId
 * @returns {object}
 */
export function deleteUserFragment(model, fragmentId) {
  const next = cloneModel(model);
  next.fragments = next.fragments.filter(
    (f) => !(f.id === fragmentId && f.origin === "user")
  );
  return next;
}
