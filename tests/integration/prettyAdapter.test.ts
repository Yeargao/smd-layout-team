import { describe, expect, it } from 'vitest';
import nested from '../../fixtures/pretty/nested-orthogonal.smd.json';
import internal from '../../fixtures/pretty/submachine-internal.smd.json';
import { openExternalGraph } from '../../src/editor/session';
import { backend } from '../../src/editor/backend';
import { drawEdges } from '../../src/editor/geometry';
import { orthogonalSeparators } from '../../src/editor/orthogonalSeparators';
import { createTransition } from '../../src/editor/editorActions';
import { adaptPrettyModel } from '../../src/model/prettyAdapter';
describe('native Pretty model integration',()=>{
  it('preserves every source edge, including composite state endpoints, in the dynamic layout and saved document',()=>{
    const {doc}=openExternalGraph(JSON.stringify(nested));
    expect(doc.nodes.map(n=>n.id).sort()).toEqual(['start','end','control-start','control-end','motion-start','move','motion-end','calibration-start','calibrate','calibration-end','monitor-start','sample','monitor-end'].sort());
    expect(doc.regions.filter(r=>r.umlKind==='composite').map(r=>r.id)).toEqual(['operating','control']);
    expect(doc.edges).toHaveLength(10);
    expect(doc.edges.find(e=>e.id==='begin')).toMatchObject({source:'start',target:'operating'});
    expect(doc.edges.find(e=>e.id==='monitor-stop')?.label).toBe('done [ok] / flush()');
    const visible=backend.projectVisibleGraph(doc);
    expect(drawEdges(visible)).toHaveLength(doc.edges.length);
    expect(backend.evaluateLayout(doc).nodeOverlaps).toBe(0);
    expect(orthogonalSeparators(visible.regions)).toHaveLength(2);
    const saved=backend.loadSavedDocument(backend.exportDocument(doc));
    expect(saved.nodes).toEqual(doc.nodes);
    expect(saved.edges).toEqual(doc.edges);
    const collapsed=backend.toggleRegionCollapse(saved,'operating',true);
    const projection=backend.projectVisibleGraph(collapsed);
    expect(drawEdges(projection).map(e=>e.edge.id).sort()).toEqual(['begin','finish']);
    const expanded=backend.toggleRegionCollapse(collapsed,'operating',false);
    expect(expanded.nodes).toEqual(saved.nodes);
    expect(expanded.edges).toEqual(saved.edges);
    expect(drawEdges(backend.projectVisibleGraph(expanded))).toHaveLength(10);
  });
  it('preserves displayed behavior, submachine reference and internal transition compartments',()=>{
    const {doc}=openExternalGraph(JSON.stringify(internal));
    const node=doc.nodes.find(n=>n.id==='controller')!;
    expect(node.umlDetails).toContain('sample(period) [資料有效 && ready] / record()');
    expect(node.umlDetails).toContain('ref: Motor controller');
    expect(node.umlDetails).toContain('do / monitor()');
    expect(doc.regions.find(r=>r.id==='running')?.umlDetails).toContain('entry / initialize()');
    expect(drawEdges(backend.projectVisibleGraph(doc))).toHaveLength(doc.edges.length);
  });
  it('creates a new transition to a real composite endpoint',()=>{
    const {doc}=openExternalGraph(JSON.stringify(nested));
    const {doc:next,id}=createTransition(doc,'start','operating');
    expect(next.edges.find(e=>e.id===id)).toMatchObject({source:'start',target:'operating'});
    expect(drawEdges(backend.projectVisibleGraph(next)).some(e=>e.edge.id===id)).toBe(true);
  });
  it('rejects duplicate IDs and dangling endpoints rather than dropping edges',()=>{
    const duplicate=structuredClone(nested); duplicate.regions[0].vertices[0].id='root';
    expect(()=>adaptPrettyModel(duplicate)).toThrow('duplicate');
    const dangling=structuredClone(nested); dangling.regions[0].transitions[0].targetId='missing';
    expect(()=>openExternalGraph(JSON.stringify(dangling))).toThrow('unknown target');
  });
});
