import type { VisibleGraph, VisibleNode, VisibleRegion } from '../types/graph';
/** Expanded composites are semantic endpoints, but not ordinary nodes or overlap candidates. */
export function compositeEndpoint(region: VisibleRegion): VisibleNode {
  return { id: region.id, label: region.label, kind: 'state', x: region.x, y: region.y, width: region.width, height: region.height, regionId: region.parentId };
}
export function visibleEndpoints(graph: VisibleGraph): Map<string, VisibleNode> {
  return new Map([...graph.nodes, ...graph.regions.filter(r=>r.umlKind==='composite').map(compositeEndpoint)].map(n=>[n.id,n]));
}
