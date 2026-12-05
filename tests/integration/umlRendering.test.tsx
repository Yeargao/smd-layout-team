import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { UML_KINDS } from '../../src/types/graph';
import { backend } from '../../src/editor/backend';
import { createState, dragNode } from '../../src/editor/editorActions';
import { DiagramCanvas, type CanvasHandlers } from '../../src/editor/DiagramCanvas';
import { clipToOutline } from '../../src/editor/geometry';
import { openPreset, presets } from '../../src/editor/presets';
import { sampleDoc } from '../editor/sampleDoc';
const noop=()=>{};
const handlers: CanvasHandlers={onBackgroundPointerDown:noop,onBackgroundContextMenu:noop,onRegionContextMenu:noop,onNodePointerDown:noop,onNodeContextMenu:noop,onEdgePointerDown:noop,onEdgeDoubleClick:noop,onWaypointPointerDown:noop,onWaypointContextMenu:noop};
describe('N rendering integrated into M editor',()=>{
  it('keeps every UML type through creation, dragging, saved layout and projection',()=>{
    // Normalize the pre-existing legacy fixture through M's saved-document loader first.
    // It intentionally defaults missing isUserCreated to false.
    let doc=backend.loadSavedDocument(backend.exportDocument(sampleDoc()));
    for(const [i,kind] of UML_KINDS.entries()){
      const created=createState(doc,{x:700+i*140,y:200},kind);
      doc=dragNode(created.doc,created.id,700+i*140,300);
    }
    const saved=backend.loadSavedDocument(backend.exportDocument(doc));
    expect(saved.nodes).toEqual(doc.nodes);
    const html=renderToStaticMarkup(<DiagramCanvas graph={backend.projectVisibleGraph(saved)} viewport={{x:0,y:0,scale:1}} selection={null} mode="select" pendingSource={null} handlers={handlers}/>);
    for(const kind of UML_KINDS) expect(html).toContain('data-kind="'+kind+'"');
  });
  it('imports symbols and region types, preserves labels and collapse semantics',()=>{
    const input={nodes:[{id:'a',umlKind:'choice' as const,regionId:'r'},{id:'b',umlKind:'final' as const}],edges:[{id:'e',source:'a',target:'b',label:'[ok]'}],regions:[{id:'r',umlKind:'composite' as const}]};
    const doc=backend.computeLayout(backend.importExternalGraph(input)).document;
    const collapsed=backend.toggleRegionCollapse(doc,'r',true);
    expect(backend.projectVisibleGraph(collapsed).edges[0].displaySource).toBe('r');
    const restored=backend.toggleRegionCollapse(backend.loadSavedDocument(backend.exportDocument(collapsed)),'r',false);
    expect(restored.nodes).toEqual(doc.nodes);
    expect(restored.edges).toEqual(doc.edges);
    expect(restored.regions[0].umlKind).toBe('composite');
    const html=renderToStaticMarkup(<DiagramCanvas graph={backend.projectVisibleGraph(restored)} viewport={{x:0,y:0,scale:1}} selection={null} mode="select" pendingSource={null} handlers={handlers}/>);
    expect(html).toContain('class="edge-label"');
    expect(html).toContain('[ok]');
  });
  it('clips transitions to diamond and circle outlines',()=>{
    const n={id:'n',kind:'state' as const,x:0,y:0,width:40,height:40,regionId:null};
    expect(clipToOutline({...n,umlKind:'choice'},{x:100,y:100})).toEqual({x:30,y:30});
    const point=clipToOutline({...n,umlKind:'initial'},{x:100,y:100});
    expect(Math.hypot(point.x-20,point.y-20)).toBeCloseTo(20);
  });
  it('opens the new full UML demo using the same layout and renders all symbols',()=>{
    const preset=presets.find(p=>p.name==='uml-symbols.json');
    expect(preset).toBeDefined();
    const {doc,comparison}=openPreset(preset!);
    expect(doc.layoutApplied).toBe(true);
    expect(comparison).not.toBeNull();
    expect(comparison!.optimized.nodeOverlaps).toBe(0);
    const html=renderToStaticMarkup(<DiagramCanvas graph={backend.projectVisibleGraph(doc)} viewport={{x:0,y:0,scale:1}} selection={null} mode="select" pendingSource={null} handlers={handlers}/>);
    for(const kind of UML_KINDS) expect(html).toContain('data-kind="'+kind+'"');
    expect(html).toContain('data-kind="composite"');
    expect(html).toContain('data-kind="region"');
  });
  it('rejects invalid symbol type',()=>expect(()=>backend.importExternalGraph({nodes:[{id:'a',umlKind:'bogus'}],edges:[]} as never)).toThrow('Invalid UML node kind'));
});
