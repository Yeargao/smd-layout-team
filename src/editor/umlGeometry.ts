/** Port of Pretty SMD symbol geometry to M's existing box coordinate contract.
 * Source: yyyunx/pretty-state-machine-diagrams@7f0b3ca/src/renderer/renderer.py
 */
import type { UmlKind, VisibleNode } from '../types/graph';
export function umlSize(kind: UmlKind = 'state') {
  if (kind === 'state' || kind === 'submachine') return { width: 120, height: 50 };
  if (kind === 'fork' || kind === 'join') return { width: 80, height: 10 };
  if (kind === 'choice') return { width: 36, height: 36 };
  return { width: 28, height: 28 };
}
export function umlOutlineRatio(node: VisibleNode, dx: number, dy: number): number {
  const w = node.width / 2, h = node.height / 2;
  const kind = node.umlKind ?? 'state';
  if (kind === 'choice') return 1 / (Math.abs(dx) / w + Math.abs(dy) / h);
  if (kind === 'state' || kind === 'submachine' || kind === 'fork' || kind === 'join') return Math.min(w / Math.abs(dx), h / Math.abs(dy));
  return Math.min(w, h) * (kind === 'final' ? .96 : 1) / Math.hypot(dx, dy);
}
