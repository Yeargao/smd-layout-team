/** React SVG adaptation of Pretty SMD _SVG.node_symbols and edge_labels.
 * https://github.com/yyyunx/pretty-state-machine-diagrams/blob/7f0b3cae9774cb4ff94d58eaca096a8959042279/src/renderer/renderer.py
 * Receives the M editor projection; never owns graph state or layout.
 */
import type { Point, VisibleNode } from '../types/graph';
export function UmlSymbol({ node }: { node: VisibleNode }) {
  const { x, y, width: w, height: h } = node;
  const cx = x + w / 2, cy = y + h / 2, r = Math.min(w, h) / 2;
  const kind = node.umlKind ?? 'state';
  const label = node.label ?? node.id;
  const ordinary = kind === 'state' || kind === 'submachine';
  const details = ordinary ? node.umlDetails ?? [] : [];
  const cross = <path className="uml-mark" d={`M ${cx-r*.56} ${cy-r*.56} L ${cx+r*.56} ${cy+r*.56} M ${cx+r*.56} ${cy-r*.56} L ${cx-r*.56} ${cy+r*.56}`} />;
  return <>
    {ordinary ? <rect className="uml-shape" x={x} y={y} width={w} height={h} rx={Math.min(8,h/3)} /> :
      kind === 'choice' ? <path className="uml-shape" d={`M ${cx} ${y} L ${x+w} ${cy} L ${cx} ${y+h} L ${x} ${cy} Z`} /> :
      kind === 'fork' || kind === 'join' ? <rect className="uml-solid" x={x} y={y} width={w} height={h} /> :
      kind === 'initial' || kind === 'junction' ? <circle className="uml-solid" cx={cx} cy={cy} r={r} /> :
      kind === 'final' ? <><circle className="uml-shape" cx={cx} cy={cy} r={r*.96} /><circle className="uml-solid" cx={cx} cy={cy} r={r*.62} /></> :
      kind === 'terminate' ? <><rect className="uml-hit" x={x} y={y} width={w} height={h} />{cross}</> :
      <><circle className="uml-shape" cx={cx} cy={cy} r={r} />{kind === 'exitPoint' && cross}{(kind === 'shallowHistory' || kind === 'deepHistory') && <text x={cx} y={cy}>{kind === 'deepHistory' ? 'H*' : 'H'}</text>}</>}
    {label && <text className={ordinary ? undefined : 'uml-caption'} x={cx} y={ordinary ? details.length ? y+14 : cy : y+h+12}>{label}</text>}
    {details.length > 0 && <><line className="uml-mark" x1={x} y1={y+26} x2={x+w} y2={y+26} />{details.map((line,i)=><text className="uml-detail" key={i} x={x+8} y={y+40+i*15}>{line}</text>)}</>}
    {kind === 'submachine' && <g className="uml-mark"><rect x={x+w-26} y={y+h-15} width={9} height={6} rx={2} /><rect x={x+w-13} y={y+h-15} width={9} height={6} rx={2} /><path d={`M ${x+w-17} ${y+h-12} h 4`} /></g>}
  </>;
}
export function TransitionLabel({ points, label, position }: { points: Point[]; label: string; position?: Point }) {
  const lengths = points.slice(1).map((p,i) => Math.hypot(p.x-points[i].x,p.y-points[i].y));
  let remaining = lengths.reduce((a,b)=>a+b,0)/2;
  let mid = points[0] ?? {x:0,y:0};
  for (let i=0;i<lengths.length;i++) {
    if (remaining <= lengths[i] && lengths[i]>0) {
      const t=remaining/lengths[i]; mid={x:points[i].x+(points[i+1].x-points[i].x)*t,y:points[i].y+(points[i+1].y-points[i].y)*t}; break;
    }
    remaining-=lengths[i];
  }
  return <text className="edge-label" x={position?.x ?? mid.x} y={position?.y ?? mid.y-8}>{label}</text>;
}
