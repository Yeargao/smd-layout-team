import ActivityModel from '../upstream/activity/model.js';
import ActivityLayout from '../upstream/activity/layout-engine.js';
import {computeInitialLayout} from '../upstream/sequence/layout/layoutEngine.js';
import {isValidLayoutModel,parseImportedJson,serializeLayout} from '../upstream/sequence/persistence/storage.js';
export {ActivityModel,ActivityLayout,computeInitialLayout,serializeLayout};
function ids(items,what){const result=new Set();for(const x of items){if(!x||typeof x.id!=='string'||!x.id||result.has(x.id))throw Error('Invalid or duplicate '+what+' id');result.add(x.id);}return result;}
const finite=x=>typeof x==='number'&&Number.isFinite(x);
export function prepareActivity(raw){if(!raw||typeof raw!=='object'||Array.isArray(raw)||!Array.isArray(raw.nodes??raw.activities)||!Array.isArray(raw.edges??raw.flows))throw Error('Expected Activity Diagram JSON');const result=ActivityModel.prepare(raw,{shapeMode:'uml'});if(result.warnings.some(w=>/duplicate|dropped/i.test(w)))throw Error(result.warnings.join('; '));ids(result.doc.nodes,'activity node');ids(result.doc.edges,'activity edge');ids(result.doc.lanes,'lane');for(const n of result.doc.nodes)if(![n.x,n.y,n.width,n.height].every(finite)||n.width<=0||n.height<=0)throw Error('Invalid activity geometry');return result;}
export function saveActivity(doc){return ActivityModel.serialize(ActivityModel.clone(doc));}
export function prepareSequence(raw){
 if(!raw||typeof raw!=='object'||!Array.isArray(raw.lifelines)||!Array.isArray(raw.messages))throw Error('Expected Sequence Diagram JSON');
 const ll=ids(raw.lifelines.map(x=>typeof x==='string'?{id:x}:x),'lifeline'),messages=ids(raw.messages,'message');
 for(const m of raw.messages)if(typeof m.interaction!=='string'||!ll.has(m.sender)||!ll.has(m.receiver))throw Error('Invalid sequence message endpoint or label');
 const fragments=raw.fragments??[];if(!Array.isArray(fragments))throw Error('Invalid fragments');ids(fragments,'fragment');
 for(const f of fragments){if(typeof f.type!=='string'||(f.messageIds!==undefined&&(!Array.isArray(f.messageIds)||f.messageIds.some(x=>!messages.has(x))))||(f.interactions!==undefined&&(!Array.isArray(f.interactions)||f.interactions.some(x=>typeof x!=='string'))))throw Error('Invalid sequence fragment');}
 const hasPosition=raw.lifelines.some(l=>typeof l==='object'&&l&&'x'in l)||raw.messages.some(m=>'y'in m)||fragments.some(f=>'x'in f||'y'in f||'width'in f||'height'in f);
 if(hasPosition&&(!isValidLayoutModel(raw)||raw.lifelines.some(l=>!finite(l.x))||raw.messages.some(m=>!finite(m.y))||fragments.some(f=>![f.x,f.y,f.width,f.height].every(finite)||f.width<=0||f.height<=0)))throw Error('Invalid or partial saved sequence geometry');
 return parseImportedJson(JSON.stringify(raw),computeInitialLayout).model;
}
