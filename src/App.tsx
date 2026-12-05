import { useCallback, useMemo, useRef, useState } from 'react';
import { umlDiagnostics } from './model/umlDiagnostics';
import { backend } from './editor/backend';
import { DiagramCanvas } from './editor/DiagramCanvas';
import { openPreset, presets } from './editor/presets';
import {
  openExternalGraph,
  openPrettyFiles,
  openSavedDocument,
  runAutoLayout,
  trackLatestRequest,
  type OpenedDocument,
} from './editor/session';
import { useDiagramInteraction } from './editor/useDiagramInteraction';
import type { LayoutComparison, LayoutMetrics, StateMachineDocument } from './types/graph';
import { MetricsPanel } from './ui/MetricsPanel';
import { ActivityEditor, SequenceEditor, type WorkspaceCache } from './workspace/OtherEditors';
import { Toolbar } from './ui/Toolbar';

const SAVE_FILE_NAME = 'state-machine-layout.json';

function StateMachineEditor({active}:{active:boolean}) {
  const [doc, setDoc] = useState<StateMachineDocument | null>(null);
  const [comparison, setComparison] = useState<LayoutComparison | null>(null);
  const [status, setStatus] = useState({ text: '載入範例或匯入 JSON 開始。', isError: false });
  const notify = useCallback((text: string) => setStatus({ text, isError: false }), []);
  const editor = useDiagramInteraction(doc, setDoc, notify, active);
  const lastMetrics = useRef<LayoutMetrics | null>(null);
  // Defer O(E^2) metric recomputation while actively dragging so large graphs stay responsive.
  const metrics = useMemo(() => {
    if (!doc) {
      lastMetrics.current = null;
      return null;
    }
    if (editor.isDragging && lastMetrics.current) {
      return lastMetrics.current;
    }
    const evaluated = backend.evaluateLayout(doc);
    lastMetrics.current = evaluated;
    return evaluated;
  }, [doc, editor.isDragging]);

  const fail = (action: string, error: unknown) =>
    setStatus({ text: `${action}失敗：${error instanceof Error ? error.message : String(error)}`, isError: true });

  const open = (action: string, produce: () => OpenedDocument) => {
    try {
      const opened = produce();
      setDoc(opened.doc);
      setComparison(opened.comparison);
      editor.reset();
      editor.fitToView(opened.doc);
      notify(opened.notice ?? `${action}完成。`);
    } catch (error) {
      fail(action, error);
    }
  };

  const [startOpenRequest] = useState(trackLatestRequest);

  const openFile = (action: string, file: File, parse: (text: string) => OpenedDocument) => {
    // A file chosen earlier may finish reading later; it must not replace the newer choice.
    const isLatest = startOpenRequest();
    file.text().then(
      (text) => {
        if (isLatest()) open(action, () => parse(text));
      },
      (error: unknown) => {
        if (isLatest()) fail(action, error);
      },
    );
  };

  const openPair = (files: File[]) => {
    const isLatest=startOpenRequest();
    Promise.all(files.map(f=>f.text())).then(texts=>{if(!isLatest())return;open('匯入 Pretty 配對',()=>{
      if(texts.length!==2)throw Error('請同時選擇 model 與 layout JSON');
      const i=texts.findIndex(t=>{try{return typeof JSON.parse(t).modelId==='string';}catch{return false;}});
      if(i<0)throw Error('找不到 layout JSON');return openPrettyFiles(texts[1-i],texts[i]);
    });},e=>{if(isLatest())fail('匯入 Pretty 配對',e);});
  };

  const loadPreset = (index: number) => {
    startOpenRequest(); // any file still being read is now out of date
    open('載入範例', () => openPreset(presets[index]));
  };

  const save = () => {
    if (!doc) return;
    const url = URL.createObjectURL(new Blob([backend.exportDocument(doc)], { type: 'application/json' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = SAVE_FILE_NAME;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 0);
    notify(`已匯出 ${SAVE_FILE_NAME}。`);
  };

  const diagnostics=useMemo(()=>doc&&!editor.isDragging?umlDiagnostics(doc):[],[doc,editor.isDragging]);
  const modeHint =
    editor.mode === 'add-state'
      ? '點畫布放置新狀態（Esc 取消）'
      : editor.mode === 'add-transition'
        ? editor.pendingSource
          ? '再點目標節點；點同一個節點會建立自環（Esc 取消）'
          : '先點來源節點（Esc 取消）'
        : '拖曳節點或空白處、滾輪縮放；點連線後可拖轉折點，雙擊新增，右鍵或 Delete 刪除；區域按右鍵收合';

  return (
    <div className="app-shell">
      <header className="app-header">
        <h1>State Machine Diagram Layout Editor</h1>
      </header>
      <Toolbar
        presetNames={presets.map((preset) => preset.name)}
        hasDocument={doc !== null}
        mode={editor.mode}
        umlKind={editor.umlKind}
        onUmlKindChange={editor.setUmlKind}
        onLoadPreset={loadPreset}
        onImportExternal={(file) => openFile('匯入外部 JSON', file, openExternalGraph)}
        onImportPrettyPair={openPair}
        onSave={save}
        onLoadSaved={(file) => openFile('載入儲存檔', file, openSavedDocument)}
        onAutoLayout={() => doc && open('自動排版', () => runAutoLayout(doc))}
        onFitView={() => doc && editor.fitToView(doc)}
        onModeChange={editor.setMode}
      />
      <main className="app-main">
        <section className="canvas-area">
          <DiagramCanvas
            svgRef={editor.svgRef}
            graph={editor.graph}
            viewport={editor.viewport}
            selection={editor.selection}
            mode={editor.mode}
            pendingSource={editor.pendingSource}
            handlers={editor.handlers}
          />
          {!doc && <p className="canvas-hint">載入範例或匯入外部 JSON 開始</p>}
          {editor.menu && (
            <div className="context-menu" role="menu" style={{ left: editor.menu.x, top: editor.menu.y }}>
              <button type="button" role="menuitem" onClick={editor.runMenuAction}>
                {editor.menu.collapse ? 'Collapse Region' : 'Expand Region'}
              </button>
            </div>
          )}
        </section>
        <aside className="inspection-panel"><MetricsPanel current={metrics} comparison={comparison} />{doc&&<details className="uml-diagnostics"><summary>UML diagnostics ({diagnostics.length})</summary>{diagnostics.length===0?<p>No detected issues</p>:<ul>{diagnostics.map((d,i)=><li key={i}><strong>{d.severity}: {d.id}</strong> — {d.message}</li>)}</ul>}</details>}</aside>
      </main>
      <footer className="status-bar">
        <span role="status" className={status.isError ? 'error' : undefined}>
          {status.text}
        </span>
        <span className="mode-hint">{modeHint}</span>
      </footer>
    </div>
  );
}

export function App(){
  const [kind,setKind]=useState<'state'|'activity'|'sequence'>('state');
  const cache=useRef<WorkspaceCache>({});
  return <div className="behavioral-workspace">
    <header className="workspace-header"><strong>Behavioral Diagram Studio</strong><nav aria-label="Diagram type">{(['state','activity','sequence'] as const).map(value=><button key={value} type="button" aria-pressed={kind===value} onClick={()=>setKind(value)}>{({state:'State Machine',activity:'Activity',sequence:'Sequence'})[value]}</button>)}</nav></header>
    <div className="workspace-pane" hidden={kind!=='state'}><StateMachineEditor active={kind==='state'} /></div>
    {kind==='activity'&&<div className="workspace-pane"><ActivityEditor cache={cache.current} /></div>}
    {kind==='sequence'&&<div className="workspace-pane"><SequenceEditor cache={cache.current} /></div>}
  </div>;
}
