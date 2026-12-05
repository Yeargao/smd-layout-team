# Provisional behavioral workspace integration (source confirmation pending)

Real sources inspected on 2026-12-06 Taiwan time:

- Activity candidate: https://github.com/5243549/Dynamic-Activity-Diagrams-GroupPQT/tree/e223b05a9e533699d423648da0ce47c581e54c50. README describes A+B+C dynamic integration, including Q's implementation. It is not evidence of the final QT static+dynamic deliverable. We import its layout and model functions (UMD wrapper converted to ES module; internals preserved), and real sample.
- Sequence candidate: https://github.com/bruh0422/dynamic_sequence_diagrams/tree/68291a0399f3f0c1dec67b3bdd667dca09f442ab. `.group/group.json` explicitly identifies Group K, and `.group/final/final_report.md` is Group K's report. Its layout engine, editor, persistence and real sample are reused. It is not evidence of the final JK static+dynamic deliverable.
- State Machine: accepted M/N source baseline as documented in UPSTREAM.md.

The workspace is a provisional integration of actual functional sources, not an assertion that JK and QT have handed over or approved their final editors. Confirm official source revisions, permissions, missing static rendering features and cross-group acceptance before FINAL. No fabricated team contribution or approval.

## Common workspace
The React shell preserves M's state editor and adds a candidate Activity adapter using its native model/layout and common SVG shapes, plus Group K's mounted native sequence editor (with cleanup and scale-aware coordinates). The UI provides common file import/save/load/auto-layout/fit controls and retains independent edits during diagram switches. Activity supports node/edge/lane creation, node dragging, lane ordering, edge segment editing and route reset. Sequence retains lifeline/message/fragment editing and ignore/consider controls. The original standalone Activity server and all advanced controls were not copied; the original group-native static+dynamic final versions are not confirmed. Do not present this preview as a formal JK/QT handoff.
