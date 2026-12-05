/** UML checks adapted from Pretty SMD src/model/uml.py at 7f0b3ca.
 * Diagnostics are non-destructive: an incomplete diagram must remain editable.
 */
import type { StateMachineDocument } from '../types/graph';
export interface UmlDiagnostic {code:string;id:string;severity:'warning'|'error';message:string}
export function umlDiagnostics(doc:StateMachineDocument):UmlDiagnostic[]{
 const out:UmlDiagnostic[]=[];
 const issue=(code:string,id:string,message:string,severity:UmlDiagnostic['severity']='error')=>out.push({code,id,message,severity});
 const regionMap=new Map(doc.regions.map(r=>[r.id,r]));
 const vertices=[...doc.nodes.map(n=>({id:n.id,kind:n.umlKind??'state',scope:n.regionId})),...doc.regions.filter(r=>r.umlKind==='composite').map(r=>({id:r.id,kind:'composite',scope:r.parentId}))];
 const byId=new Map(vertices.map(v=>[v.id,v]));
 const chain=(scope:string|null)=>{const a:string[]=[];while(scope&&!a.includes(scope)){a.unshift(scope);scope=regionMap.get(scope)?.parentId??null;}return a;};
 const stateKinds=['state','submachine','composite','final'];
 const history=['shallowHistory','deepHistory'];
 const singleton=new Set<string>();
 const orthogonal=(a:string|null,b:string|null)=>{const x=chain(a),y=chain(b);const i=x.findIndex((v,j)=>v!==y[j]);return i>0&&!!y[i]&&regionMap.get(x[i-1])?.umlKind==='composite'&&regionMap.get(x[i])?.umlKind==='region'&&regionMap.get(y[i])?.umlKind==='region';};
 for(const e of doc.edges){
  const s=byId.get(e.source),t=byId.get(e.target);if(!s||!t){issue('dangling',e.id,'Transition endpoint is missing');continue;}
  const trigger=!!e.umlTriggers?.length,guard=!!e.umlGuard;
  if(trigger&&!stateKinds.includes(s.kind)){if(s.kind==='initial'&&chain(s.scope).length<=1)issue('initial-trigger-context',e.id,'Review top-level initial trigger context','warning');else issue('pseudostate-trigger',e.id,'Outgoing pseudostate segments cannot have triggers');}
  if(trigger&&t.kind==='join')issue('join-trigger',e.id,'Incoming join segments cannot have triggers');
  if(guard&&(s.kind==='initial'||s.kind==='fork'||t.kind==='join'))issue('segment-guard',e.id,'Initial/fork outgoing and join incoming segments cannot have guards');
  if(s.kind==='fork'&&!stateKinds.includes(t.kind))issue('fork-target',e.id,'Fork must target a state');
  if(t.kind==='join'&&!stateKinds.includes(s.kind))issue('join-source',e.id,'Join must originate from a state');
  const sc=chain(s.scope),tc=chain(t.scope),common=sc.filter((v,i)=>v===tc[i]);
  if(e.umlRegionId!==undefined&&common.at(-1)!==e.umlRegionId)issue('region-owner',e.id,'Review innermost common transition owner','warning');
  if(history.includes(s.kind)&&s.scope&&!tc.includes(s.scope))issue('history-default-region',e.id,'Review history destination outside its region','warning');
 }
 for(const v of vertices){
  const incoming=doc.edges.filter(e=>e.target===v.id),outgoing=doc.edges.filter(e=>e.source===v.id);
  if(v.kind==='final'&&outgoing.length)issue('final-outgoing',v.id,'Final state cannot have outgoing transitions');
  if(v.kind==='initial'&&incoming.length)issue('initial-incoming-context',v.id,'Review incoming transition to initial state','warning');
  if(['entryPoint','exitPoint'].includes(v.kind)&&!chain(v.scope).some(id=>regionMap.get(id)?.umlKind==='composite'))issue('boundary-owner-context',v.id,'Connection point needs an owner context','warning');
  if(v.kind==='initial'||history.includes(v.kind)){
    const key=JSON.stringify([v.scope,v.kind]);if(singleton.has(key))issue('duplicate-region-pseudostate',v.id,'Region already has a '+v.kind);singleton.add(key);
    if(outgoing.length>1)issue('pseudostate-outgoing',v.id,'At most one outgoing transition');
  }
  if(v.kind==='fork'||v.kind==='join'){
    const one=v.kind==='fork'?incoming:outgoing,branches=v.kind==='fork'?outgoing:incoming;
    if(one.length>1)issue(v.kind+'-cardinality',v.id,'Only one transition on the unbranched side');
    if(!one.length||branches.length<2)issue(v.kind+'-incomplete',v.id,'Needs one unbranched transition and at least two branches','warning');
    for(let i=0;i<branches.length;i++)for(let j=i+1;j<branches.length;j++){
      const endpoint=(e:typeof branches[number])=>byId.get(v.kind==='fork'?e.target:e.source);
      const a=endpoint(branches[i]),b=endpoint(branches[j]);if(a&&b&&!orthogonal(a.scope,b.scope))issue(v.kind+'-orthogonal-regions',v.id,'Branches must touch distinct regions of an orthogonal state');
    }
  }
 }
 return out;
}
