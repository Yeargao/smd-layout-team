import type { RegionNode, StateNode } from '../types/graph';
export function boundaryOwner(node:Pick<StateNode,'umlKind'|'regionId'>,regions:RegionNode[]):RegionNode|undefined {
  if(node.umlKind!=='entryPoint'&&node.umlKind!=='exitPoint')return;
  const byId=new Map(regions.map(r=>[r.id,r])),seen=new Set<string>();
  for(let id=node.regionId;id&&!seen.has(id);){seen.add(id);const r=byId.get(id);if(!r)return;if(r.umlKind==='composite')return r;id=r.parentId;}
}
/** Snap the center to the closest side, without changing semantic ownership. */
export function snapBoundary<T extends Pick<StateNode,'x'|'y'|'width'|'height'|'regionId'|'umlKind'>>(node:T,regions:RegionNode[]):T{
  const r=boundaryOwner(node,regions);if(!r||r.width<=0||r.height<=0)return node;
  const x=node.x+node.width/2,y=node.y+node.height/2;
  const clamp=(v:number,lo:number,hi:number)=>Math.min(hi,Math.max(lo,v));
  const candidates=[{x:r.x,y:clamp(y,r.y,r.y+r.height)},{x:r.x+r.width,y:clamp(y,r.y,r.y+r.height)},{x:clamp(x,r.x,r.x+r.width),y:r.y},{x:clamp(x,r.x,r.x+r.width),y:r.y+r.height}];
  const best=candidates.reduce((a,b)=>Math.hypot(b.x-x,b.y-y)<Math.hypot(a.x-x,a.y-y)?b:a);
  return {...node,x:best.x-node.width/2,y:best.y-node.height/2};
}
