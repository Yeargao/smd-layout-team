/** Import a paired Pretty model/layout into the M editor's canonical document.
 * Layout geometry is retained, not re-laid out. Source endpoint pixels, label
 * placements and separator fragments are presentation hints; M recomputes them.
 */
import { adaptPrettyModel } from './prettyAdapter';
import { importExternalGraph, loadSavedDocument } from './serialization';
import type { Point, StateMachineDocument } from '../types/graph';
type Rec=Record<string,unknown>;
function record(v:unknown):Rec{if(!v||typeof v!=='object'||Array.isArray(v))throw Error('Invalid Pretty layout object');return v as Rec;}
function num(v:unknown):number{if(typeof v!=='number'||!Number.isFinite(v))throw Error('Invalid Pretty layout coordinate');return v;}
function point(v:unknown):Point{const r=record(v);return {x:num(r.x),y:num(r.y)};}
function bounds(v:unknown){const r=record(v),p=point(r),width=num(r.width),height=num(r.height);if(width<=0||height<=0)throw Error('Invalid Pretty layout bounds');return {...p,width,height};}
function exact(r:Rec,ids:string[],name:string){if(Object.keys(r).length!==ids.length||ids.some(id=>!Object.hasOwn(r,id)))throw Error('Pretty layout '+name+' IDs do not match model');}
export function openPrettyPair(model:unknown,layout:unknown):StateMachineDocument{
  const input=adaptPrettyModel(model);if(!input)throw Error('Unsupported Pretty model');
  const doc=importExternalGraph(input), l=record(layout);
  if(l.schemaVersion!=='0.1.0-draft'||l.modelId!==doc.metadata?.sourceModelId)throw Error('Pretty layout modelId or schema mismatch');
  bounds(l.viewport);
  const nodes=record(l.nodes),regions=record(l.regions),edges=record(l.edges);
  exact(nodes,[...doc.nodes.map(n=>n.id),...doc.regions.filter(r=>r.umlKind==='composite').map(r=>r.id)],'node');
  exact(regions,doc.regions.filter(r=>r.umlKind!=='composite').map(r=>r.id),'region');
  exact(edges,doc.edges.map(e=>e.id),'edge');
  for(const n of doc.nodes)Object.assign(n,bounds(record(nodes[n.id]).bounds));
  for(const r of doc.regions)Object.assign(r,bounds(record((r.umlKind==='composite'?nodes:regions)[r.id]).bounds));
  for(const e of doc.edges){const p=record(edges[e.id]).points;if(!Array.isArray(p)||p.length<2)throw Error('Invalid Pretty edge points');e.waypoints=p.map(point).slice(1,-1);}
  return loadSavedDocument({...doc,layoutApplied:true});
}
