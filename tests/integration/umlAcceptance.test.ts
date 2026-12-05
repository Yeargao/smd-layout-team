import {describe,it,expect} from 'vitest';
import model from '../../fixtures/pretty/nested-orthogonal.smd.json';
import layout from '../../fixtures/pretty/nested-orthogonal.layout.json';
import internal from '../../fixtures/pretty/submachine-internal.smd.json';
import {openPrettyPair} from '../../src/model/prettyLayout';
import {openExternalGraph} from '../../src/editor/session';
import {backend} from '../../src/editor/backend';
import {boundaryOwner} from '../../src/model/boundary';
import {umlDiagnostics} from '../../src/model/umlDiagnostics';
import {placeTransitionLabels} from '../../src/editor/labelPlacement';
import {drawEdges} from '../../src/editor/geometry';
import {orthogonalSeparators} from '../../src/editor/orthogonalSeparators';
describe('stage 1 acceptance',()=>{
 it('imports exact upstream geometry without running initial layout and round trips',()=>{
  const d=openPrettyPair(model,layout);
  for(const n of d.nodes)expect(n).toMatchObject(layout.nodes[n.id as keyof typeof layout.nodes].bounds);
  for(const r of d.regions){const source=r.umlKind==='composite'?layout.nodes[r.id as keyof typeof layout.nodes]:layout.regions[r.id as keyof typeof layout.regions];expect(r).toMatchObject(source.bounds);}
  for(const e of d.edges)expect(e.waypoints).toEqual(layout.edges[e.id as keyof typeof layout.edges].points.slice(1,-1));
  expect(backend.loadSavedDocument(backend.exportDocument(d))).toEqual(d);
  expect(orthogonalSeparators(backend.projectVisibleGraph(d).regions)).toHaveLength(2);
 });
 it('rejects wrong model, missing ID, malformed coordinate and path',()=>{
  expect(()=>openPrettyPair(model,{...layout,modelId:'other'})).toThrow('mismatch');
  const missing=structuredClone(layout);delete (missing.nodes as Partial<typeof missing.nodes>).start;
  expect(()=>openPrettyPair(model,missing)).toThrow('IDs');
  const bad=structuredClone(layout);bad.nodes.start.bounds.x=Infinity;
  expect(()=>openPrettyPair(model,bad)).toThrow('coordinate');
  const path=structuredClone(layout);path.edges.begin.points=[];
  expect(()=>openPrettyPair(model,path)).toThrow('points');
 });
 it('snaps entry/exit to owner during layout and drag without changing other node positions',()=>{
  const {doc}=openExternalGraph(JSON.stringify(internal));
  const onBoundary=(id:string,d:typeof doc)=>{const n=d.nodes.find(n=>n.id===id)!;const r=boundaryOwner(n,d.regions)!;const x=n.x+n.width/2,y=n.y+n.height/2;expect(Math.min(Math.abs(x-r.x),Math.abs(x-r.x-r.width),Math.abs(y-r.y),Math.abs(y-r.y-r.height))).toBeCloseTo(0);};
  onBoundary('entry',doc);onBoundary('exit',doc);
  const next=backend.moveNode(doc,'entry',-100,-100);
  onBoundary('entry',next);expect(next.nodes.filter(n=>n.id!=='entry')).toEqual(doc.nodes.filter(n=>n.id!=='entry'));
 });
 it('keeps an orthogonal child inside its own region when dragged',()=>{
  const {doc}=openExternalGraph(JSON.stringify(model));const next=backend.moveNode(doc,'move',100000,100000);
  const n=next.nodes.find(n=>n.id==='move')!,r=next.regions.find(r=>r.id===n.regionId)!;
  expect(n.x+n.width).toBeLessThanOrEqual(r.x+r.width);expect(n.y+n.height).toBeLessThanOrEqual(r.y+r.height);
  expect(next.regions).toEqual(doc.regions);expect(next.nodes.filter(n=>n.id!=='move')).toEqual(doc.nodes.filter(n=>n.id!=='move'));
 });
 it('reports semantic violations without mutating graph or preventing incomplete edits',()=>{
  const d=backend.importExternalGraph({nodes:[{id:'i',umlKind:'initial'},{id:'j',umlKind:'initial'},{id:'f',umlKind:'final'},{id:'fork',umlKind:'fork'}],edges:[{id:'e',source:'f',target:'i'},{id:'g',source:'i',target:'f',umlGuard:'x'},{id:'h',source:'i',target:'fork'},{id:'k',source:'fork',target:'i'}]});
  const before=JSON.stringify(d),codes=umlDiagnostics(d).map(x=>x.code);
  for(const code of ['final-outgoing','duplicate-region-pseudostate','pseudostate-outgoing','segment-guard','fork-target','fork-incomplete'])expect(codes).toContain(code);
  expect(JSON.stringify(d)).toBe(before);
 });
 it('places labels deterministically and does not mutate the graph',()=>{
  const {doc}=openExternalGraph(JSON.stringify(model));const g=backend.projectVisibleGraph(doc),edges=drawEdges(g),before=JSON.stringify(g);
  const first=placeTransitionLabels(g,edges);expect(first.size).toBe(doc.edges.filter(e=>e.label).length);expect(placeTransitionLabels(g,edges)).toEqual(first);expect(JSON.stringify(g)).toBe(before);
 });
});
