/** Flatten the pinned Pretty SMD model into the single M editor document.
 * Composite vertex IDs become composite regions, never duplicate invisible nodes.
 * Source: yyyunx/pretty-state-machine-diagrams@7f0b3ca schemas/smd-model.schema.json and src/model/uml.py.
 * No executable source text is evaluated.
 */
import { UML_KINDS, type ExternalGraphInput, type UmlKind } from '../types/graph';
type Rec=Record<string,unknown>;
function record(value:unknown): Rec {
  if (!value || typeof value!=='object' || Array.isArray(value)) throw new Error('Expected Pretty SMD object');
  return value as Rec;
}
function arr(value:unknown): unknown[] {
  if (!Array.isArray(value)) throw new Error('Expected Pretty SMD array');
  return value;
}
function str(value:unknown):string {
  if(typeof value!=='string') throw new Error('Expected Pretty SMD string');
  return value;
}
function name(v:Rec):string|undefined {return v.displayName===undefined?undefined:str(v.displayName);}
function label(v:Rec):string {
  const trigger=v.triggers===undefined?'':arr(v.triggers).map(str).join(', ');
  const guard=v.guard===undefined?'':'['+str(v.guard)+']';
  const effect=v.effect===undefined?'':'/ '+str(v.effect);
  return [trigger,guard,effect].filter(Boolean).join(' ') || (v.sourceText===undefined?'':str(v.sourceText));
}
export function adaptPrettyModel(value:unknown): ExternalGraphInput|null {
  if (!value || typeof value!=='object' || (value as Rec).schemaVersion!=='0.1.0-draft') return null;
  const model=record(value), seen=new Set<string>(), out:ExternalGraphInput={nodes:[],edges:[],regions:[],metadata:{sourceSchema:'0.1.0-draft'}};
  function id(v:Rec):string {
    const key=str(v.id);
    if (!key || /\s/.test(key) || seen.has(key)) throw new Error('Invalid or duplicate Pretty SMD ID: '+key);
    seen.add(key);return key;
  }
  function details(v:Rec):string[]{
    const result:string[]=[];
    if(v.behaviors!==undefined){
      const behaviors=record(v.behaviors);
      for(const k of ['entry','exit','do','defer','invariant']){
        const val=behaviors[k]; if(val!==undefined) result.push(k+' / '+(Array.isArray(val)?val.map(str).join(', '):str(val)));
      }
    }
    if(v.internalTransitions!==undefined) for(const item of arr(v.internalTransitions)){
      const t=record(item);id(t);result.push(label(t));
    }
    if(v.submachine!==undefined){const s=record(v.submachine);result.push('ref: '+(name(s)??str(s.id)));}
    return result.filter(Boolean);
  }
  const rootId=id(model);out.metadata={...out.metadata,sourceModelId:rootId};
  function visit(raw:unknown,parent:string|null):void{
    const r=record(raw), rid=id(r);
    out.regions!.push({id:rid,label:name(r)??'',parentId:parent,umlKind:'region'});
    for(const rawVertex of arr(r.vertices)){
      const v=record(rawVertex), vid=id(v), kind=str(v.kind), lines=details(v);
      if(kind==='composite'){
        out.regions!.push({id:vid,label:name(v)??vid,parentId:rid,umlKind:'composite',umlDetails:lines});
        const children=arr(v.regions);
        if(!children.length)throw new Error('Composite has no regions: '+vid);
        for(const child of children)visit(child,vid);
      }else{
        const umlKind=(kind==='pseudostate'?str(v.pseudostateKind):kind) as UmlKind;
        if(!UML_KINDS.includes(umlKind) || (kind==='pseudostate' && ['state','submachine','final'].includes(umlKind)))throw new Error('Unsupported Pretty SMD kind: '+kind);
        if(!['pseudostate','state','submachine','final'].includes(kind))throw new Error('Unsupported Pretty SMD kind: '+kind);
        const ordinary=umlKind==='state'||umlKind==='submachine';
        out.nodes.push({id:vid,label:name(v)??(ordinary?vid:''),umlKind,regionId:rid,umlDetails:lines,...(ordinary&&lines.length?{width:Math.max(120,...lines.map(s=>s.length*7+20)),height:Math.max(50,48+lines.length*15)}:{})});
      }
    }
    for(const rawEdge of arr(r.transitions)){
      const e=record(rawEdge);out.edges.push({id:id(e),source:str(e.sourceId),target:str(e.targetId),label:label(e),umlRegionId:rid,...(e.triggers===undefined?{}:{umlTriggers:arr(e.triggers).map(str)}),...(e.guard===undefined?{}:{umlGuard:str(e.guard)}),...(e.effect===undefined?{}:{umlEffect:str(e.effect)})});
    }
  }
  const roots=arr(model.regions);if(!roots.length)throw new Error('Pretty SMD has no regions');
  for(const root of roots)visit(root,null);
  return out;
}
