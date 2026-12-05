import {describe,it,expect} from 'vitest';
import {ActivityModel as M,ActivityLayout as AL,prepareActivity,saveActivity,prepareSequence} from '../../src/workspace/candidateAdapters';
import a from '../../src/upstream/activity/sample.json';
import s from '../../src/upstream/sequence/sample.json';
import {moveLifeline,moveMessage,createUserFragment,addFragmentInteraction} from '../../src/upstream/sequence/editor/editorState';
describe('candidate engines in shared workspace',()=>{
 it('loads real activity sample using native swimlane layout, retains edits and imports saved layout',()=>{
  const {doc,mode}=prepareActivity(a);
  expect(mode).toBe('auto');expect(doc.nodes).toHaveLength(a.nodes.length);expect(doc.edges).toHaveLength(a.edges.length);expect(AL.computeMetrics(doc,'uml').nodeOverlaps).toBe(0);
  const login=doc.nodes.find(x=>x.id==='login'),x=login.x,y=login.y;
  M.moveNode(doc,'login',x,y+17);
  expect(login.y).toBe(y+17);
  M.addLane(doc,'Extra lane');
  const added=M.addNode(doc,{type:'action',label:'Audit',cx:doc.lanes.at(-1).x+80,cy:150});
  M.addEdge(doc,'login',added.id);M.syncLanes(doc);doc.meta.layoutState='modified';
  const saved=saveActivity(doc),restored=prepareActivity(saved);
  expect(restored.mode).toBe('restored');
  expect(restored.doc.nodes.map(n=>[n.id,n.x,n.y])).toEqual(doc.nodes.map(n=>[n.id,n.x,n.y]));
  expect(restored.doc.edges.map(e=>[e.id,e.from,e.to,e.waypoints])).toEqual(doc.edges.map(e=>[e.id,e.from,e.to,e.waypoints]));
 });
 it('retains K message occurrence identity, moves lifelines/messages, edits fragments and restores without layout',()=>{
  let model=prepareSequence(s);
  expect(model.messages.map(m=>m.id)).toEqual(s.messages.map(m=>m.id));expect(model.messages.filter(m=>m.interaction==='i1')).toHaveLength(2);
  const l=model.lifelines[0];model=moveLifeline(model,l.id,l.x+35);
  const m=model.messages[0];model=moveMessage(model,m.id,m.y+17);
  const r=createUserFragment(model,{type:'ignore',x1:200,y1:100,x2:380,y2:200});model=addFragmentInteraction(r.model,r.fragment.id,'i1');
  expect(model.fragments.find(f=>f.id===r.fragment.id).interactions).toEqual(['i1']);
  expect(prepareSequence(JSON.parse(JSON.stringify(model)))).toEqual(model);
 });
 it('rejects duplicate and dangling inputs instead of silently losing data',()=>{
  const b=structuredClone(a);b.nodes.push(b.nodes[0]);expect(()=>prepareActivity(b)).toThrow(/duplicate/i);
  const c=structuredClone(s);c.messages[0].receiver='missing';expect(()=>prepareSequence(c)).toThrow('endpoint');
  const bad=prepareSequence(s);bad.messages[0].y=Infinity;expect(()=>prepareSequence(bad)).toThrow('geometry');
 });
});
