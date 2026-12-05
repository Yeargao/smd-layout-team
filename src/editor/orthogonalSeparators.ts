import type { Point, VisibleRegion } from '../types/graph';
/** Separators in the gaps of non-overlapping sibling regions, using live M bounds.
 * Do not draw a misleading separator when manually moved regions overlap.
 */
export function orthogonalSeparators(regions:VisibleRegion[]): {id:string,a:Point,b:Point}[]{
  const out:{id:string,a:Point,b:Point}[]=[];
  for(const parent of regions.filter(r=>r.umlKind==='composite')){
    const children=regions.filter(r=>r.parentId===parent.id&&r.umlKind==='region');
    if(children.length<2)continue;
    const byX=[...children].sort((a,b)=>a.x-b.x),byY=[...children].sort((a,b)=>a.y-b.y);
    if(byY.every((r,i)=>i===0||byY[i-1].y+byY[i-1].height<=r.y)){
      for(let i=1;i<byY.length;i++){const y=(byY[i-1].y+byY[i-1].height+byY[i].y)/2;out.push({id:parent.id+':'+i,a:{x:parent.x,y},b:{x:parent.x+parent.width,y}});}
    }else if(byX.every((r,i)=>i===0||byX[i-1].x+byX[i-1].width<=r.x)){
      for(let i=1;i<byX.length;i++){const x=(byX[i-1].x+byX[i-1].width+byX[i].x)/2;out.push({id:parent.id+':'+i,a:{x,y:Math.min(parent.y+parent.height,parent.y+24+(parent.umlDetails?.length??0)*14)},b:{x,y:parent.y+parent.height}});}
    }
  }
  return out;
}
