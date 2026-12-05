# M + N State Machine Diagram integration

This branch uses Group M's existing React/TypeScript dynamic editor as its foundation. Group N integration adapts the professional SVG symbol and transition-label conventions of Pretty State Machine to the same interactive canvas. See [provenance](docs/UPSTREAM.md) and [work allocation](docs/MN_INTEGRATION.md).

## Run
```sh
npm ci
npm run dev
```
Select `uml-symbols.json` and Load Preset. Choose a UML node type, then 新增狀態節點, then click the canvas. Use existing transition, drag, waypoint, region context-menu, save/load and auto-layout controls. Save JSON preserves optional UML kinds. Run `npm run build` and `npm test`.

Stage 2 requires the actual JK and QT repositories and coordination. It is not yet implemented.
