# M + N State Machine Diagram integration

This branch uses Group M's existing React/TypeScript dynamic editor as its foundation. Group N integration adapts the professional SVG symbol and transition-label conventions of Pretty State Machine to the same interactive canvas. See [provenance](docs/UPSTREAM.md) and [work allocation](docs/MN_INTEGRATION.md).

## Run
```sh
npm ci
npm run dev
```
Select `uml-symbols.json` and Load Preset. Choose a UML node type, then 新增狀態節點, then click the canvas. Use existing transition, drag, waypoint, region context-menu, save/load and auto-layout controls. Save JSON preserves optional UML kinds. Run `npm run build` and `npm test`.

Stage 2 requires the actual JK and QT repositories and coordination. It is not yet implemented.

Native Pretty model files (`schemaVersion: 0.1.0-draft`) can be imported using Import External JSON. The original Pretty layout file is not imported: M computes the initial layout, then Save JSON preserves it. Click a composite header in Add Transition mode to use its actual ID as an endpoint. Real upstream examples are in `fixtures/pretty/`.

To retain imported coordinates, choose Import Pretty Pair and select both nested-orthogonal.smd.json and nested-orthogonal.layout.json from fixtures/pretty. The live editor recalculates label positions and arrow attachments. UML diagnostics are advisory and do not discard incomplete work.

Browser smoke: `npm install --prefix .browser-test --no-save --package-lock=false playwright@1.56.1`, `.browser-test/node_modules/.bin/playwright install chromium`, `npm run build`, `node scripts/browser-smoke.mjs`.

## Behavioral workspace (provisional Stage 2)
Use the top navigation to switch State Machine / Activity / Sequence. The State Machine editor remains the base; Activity uses the actual PQT layout/model core and Sequence uses Group K's actual editor and engine. Each retains its own document when switching. Import, Save JSON, Load Saved JSON, Auto Layout and Fit use consistent controls. See [source confirmation and limitations](docs/STAGE2_SOURCES.md).
