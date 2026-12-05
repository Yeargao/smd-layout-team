# M/N integration responsibilities and review

| Workstream | Responsibility / evidence |
|---|---|
| M baseline | Existing dynamic graph, layout, routing, metrics, interactive controls, persistence and original tests; exact upstream revision in UPSTREAM.md. |
| N integration | Current integration agent adapts Pretty renderer symbol conventions in UmlSymbol.tsx and umlGeometry.ts, adds optional UML types and preservation to the existing graph contract, integrates toolbar selection and edge labels, provides demonstration and regression tests. |
| M review (requested next) | Review dynamic regression and hierarchy behavior; confirm graph semantics, layout and interaction invariants. |
| N review (requested next) | Validate UML notation and rendering with the M reviewers; correct any visual discrepancies. |
| Joint Stage 2 (pending) | Obtain actual JK/QT repositories and negotiate common controls, theme, persistence and integration. |

This is proposed ownership and actual code provenance, not evidence that classmates reviewed or authored new integration commits. No fabricated human approvals, collaboration events or test results.

Limitations: M's region hierarchy represents composite regions, not a full UML state-owner model; boundary placement of entry/exit points, semantic validation of pseudostates and full orthogonal separator layout are not implemented. Diagram-specific label collision avoidance and browser E2E require further validation. Stage 2 source links are missing. Graphify/groupctl not available in this connector-only environment.
