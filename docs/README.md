# workerpool documentation index

Active documents, verified against the code on 2026-12-28.

## Runtime guides

- [BROWSER_SUPPORT.md](BROWSER_SUPPORT.md) - Browser matrix, COOP/COEP requirements
- [NODE_SUPPORT.md](NODE_SUPPORT.md) - Node.js matrix, worker types (CI tests 20/22/24)
- [BUN_COMPATIBILITY.md](BUN_COMPATIBILITY.md) - Bun runtime compatibility
- [LIBRARY_INTEGRATION.md](LIBRARY_INTEGRATION.md) - Patterns for wrapping workerpool

## Release documents (for the unreleased v11)

- [BREAKING_CHANGES.md](BREAKING_CHANGES.md) - v11 breaking changes
- [MIGRATION_v10_to_v11.md](MIGRATION_v10_to_v11.md) - v10 to v11 migration guide

## Architecture

- [architecture/OVERVIEW.md](architecture/OVERVIEW.md) - What workerpool is
- [architecture/ARCHITECTURE.md](architecture/ARCHITECTURE.md) - Design and patterns
- [architecture/COMPONENTS.md](architecture/COMPONENTS.md) - Component reference
- [architecture/DATAFLOW.md](architecture/DATAFLOW.md) - Message protocol and data flow
- [architecture/POOLIFIER_COMPARISON.md](architecture/POOLIFIER_COMPARISON.md) - Workerpool vs poolifier

## Planning (open work)

- [planning/IMPROVEMENT_PLAN.md](planning/IMPROVEMENT_PLAN.md) - Phase 2 plan. Sprints 1, 2, 4,
  7, 8 partly or fully shipped; Sprint 5 partly shipped; Sprints 3 (WASM MPMC queue) and
  6 (back-pressure policies) are open. Done items carry strike-through and commit evidence.
- `planning/PHASE_2_SPRINT_1_TODO.json` .. `PHASE_2_SPRINT_8_TODO.json` - Per-sprint task
  trackers. Statuses verified against the code on 2026-12-28.
- [planning/SHARED_MEMORY_PROTOCOL.md](planning/SHARED_MEMORY_PROTOCOL.md) - Protocol spec for
  `src/ts/platform/shared-memory.ts`, which references this path.

## Assessments (dated, partly actioned)

- [CODEBASE_EVALUATION.md](CODEBASE_EVALUATION.md) - 2025 evaluation of v10.0.1. Shipped
  recommendations are struck through with commit evidence; open ones remain.
- [TS_WASM_OPTIMIZATION_ANALYSIS.md](TS_WASM_OPTIMIZATION_ANALYSIS.md) - Optimization analysis.
  Shipped items carry status marks; open items are marked open.

## Archive

Completed plans, sprint trackers, specs and reports live in [archive/](archive/).
Each archived file starts with an evidence line: `> Archived 2026-12-28: completed (evidence: ...)`.
