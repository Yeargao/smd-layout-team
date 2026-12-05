# M/N integration responsibilities and review

| Workstream | Responsibility / evidence |
|---|---|
| M baseline | Existing dynamic graph, layout, routing, metrics, interactive controls, persistence and original tests; exact upstream revision in UPSTREAM.md. |
| N integration | Current integration agent adapts Pretty renderer symbol conventions in UmlSymbol.tsx and umlGeometry.ts, adds optional UML types and preservation to the existing graph contract, integrates toolbar selection and edge labels, provides demonstration and regression tests. |
| M review (requested next) | Review dynamic regression and hierarchy behavior; confirm graph semantics, layout and interaction invariants. |
| N review (requested next) | Validate UML notation and rendering with the M reviewers; correct any visual discrepancies. |
| Joint Stage 2 (pending) | Obtain actual JK/QT repositories and negotiate common controls, theme, persistence and integration. |

This is proposed ownership and actual code provenance, not evidence that classmates reviewed or authored new integration commits. No fabricated human approvals, collaboration events or test results.

Phase 1 follow-up: native Pretty 0.1.0-draft model imports into M graph, composite regions are actual transition endpoints, behavior/internal-transition display compartments and live orthogonal separators are supported. The importer is a visual-editor conversion, not a lossless semantic Pretty exporter. Boundary placement of entry/exit points, complete UML semantic validation and orthogonal partition enforcement remain pending. Diagram-specific label collision avoidance and browser E2E require further validation. Stage 2 source links are missing. Graphify/groupctl not available in this connector-only environment.

## Stage 1 acceptance follow-up
- Connection-point snapping uses nearest composite owner and preserves original region membership. The paired Pretty layout importer restores node/region bounds and intermediate waypoints; arrow attachment, labels and separators are recomputed live, not pixel-identical to the static export.
- The diagnostics port checks represented UML constraints, with explicit warnings where context is missing; free-text transition labels are not parsed as executable semantics. This is not a full UML metamodel validator.
- Label placement uses bounded deterministic candidates. Dense graphs can still overlap; no global optimum is claimed.
- Orthogonal direct-child drags are bounded by the child region. Arbitrary nested manual geometry and authoring of new composite/orthogonal regions are not guaranteed to be globally collision-free.
- Browser smoke checks run Chromium at 320/360/390/768/1024/1280/1440px. Passing screenshots are automated evidence, not human review or full WCAG certification.
