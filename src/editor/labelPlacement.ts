import type { Point,VisibleGraph } from '../types/graph';
import type { Box,DrawnEdge } from './geometry';
const overlaps=(a:Box,b:Box)=>a.x<b.x+b.width&&a.x+a.width>b.x&&a.y<b.y+b.height&&a.y+a.height>b.y;
/** Deterministic, bounded search across route segments and both sides. */
export function placeTransitionLabels(graph:VisibleGraph,edges:DrawnEdge[]):Map<string,Point>{
 const occupied:Box[]=[...graph.nodes,...graph.regions.flatMap(r=>[{x:r.x,y:r.y,width:Math.min(r.width,Math.max(32,Math.max((r.label??r.id).length,...(r.umlDetails??[]).map(s=>s.length))*8+20)),height:24+(r.umlDetails?.length??0)*14}])];
 const result=new Map<string,Point>();
 for(const {edge,points} of edges){if(!edge.label)continue;const w=Math.max(16,Array.from(edge.label).reduce((sum,c)=>sum+(c.charCodeAt(0)>255?12:7),0)+10),h=17;
 const segments=points.slice(1).map((b,i)=>({a:points[i],b,length:Math.hypot(b.x-points[i].x,b.y-points[i].y)})).filter(s=>s.length>0).sort((a,b)=>b.length-a.length);
 let best:Point|undefined,score=Infinity;
 for(const s of segments)for(const t of [.5,.25,.75])for(const offset of [13,-13,25,-25,40,-40]){const p={x:s.a.x+(s.b.x-s.a.x)*t-(s.b.y-s.a.y)/s.length*offset,y:s.a.y+(s.b.y-s.a.y)*t+(s.b.x-s.a.x)/s.length*offset};const box={x:p.x-w/2,y:p.y-h,width:w,height:h};const cost=occupied.filter(b=>overlaps(b,box)).length*10000+Math.abs(offset)+Math.abs(.5-t)*20;if(cost<score){score=cost;best=p;}}
 if(best){result.set(edge.id,best);occupied.push({x:best.x-w/2,y:best.y-h,width:w,height:h});}
 }
 return result;
}
