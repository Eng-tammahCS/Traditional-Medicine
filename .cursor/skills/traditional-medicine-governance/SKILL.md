---
name: traditional-medicine-governance
description: Audits and enforces Traditional Medicine Platform domain rules, 7-state knowledge item lifecycle, medical safety disclaimers, RTL/Impeccable UI compliance, and 3-stage execution boundaries. Use when implementing, reviewing, or testing backend endpoints, Prisma schemas, or frontend views in this repository.
---

# Traditional Medicine Platform — Governance & Verification Skill

## Workflow Checklist

Copy and verify against the active stage in `docs/EXECUTION_PLAN.md`:

- [ ] **Phase Boundary Check**: Confirm work belongs strictly to the active execution stage (Stage 1 Backend/DB, Stage 2 Frontend, or Stage 3 Integration/E2E).
- [ ] **Lifecycle & Visibility Audit**:
  - Public queries filter strictly by `status === 'PUBLISHED'`.
  - Transitions match the 9 authorized transitions in `docs/SRS.md §4.2`.
  - `IN_REVIEW` locks researcher edits; editing `APPROVED` or `PUBLISHED` content reverts status to `IN_REVIEW` and unpublishes immediately.
  - `NEEDS_REVISION`, `REJECTED`, and `ARCHIVED` enforce non-empty notes/reason and write an `AuditLog`.
- [ ] **Safety Charter Audit**:
  - No clinical diagnosis, prescription copy, visitor comments, visitor uploads, or numeric reliability scores exist.
  - Public pages render `SafetyCharterBar` and `DocumentarySealBadge`.
  - Materials with warnings or `isIncomplete === true` display high-contrast ochre alerts.
- [ ] **Impeccable & RTL Craft Audit (Frontend)**:
  - Logical CSS properties only (`ms-*`, `me-*`, `ps-*`, `pe-*`, `border-s-*`).
  - Fonts (`IBM Plex Sans Arabic` + `Amiri`, zero positive letter-spacing, `tabular-nums`), Phosphor icons (`<RtlIcon />`), and Sovereign OKLCH tokens match `DESIGN.md`.
  - Run `pnpm.cmd dlx impeccable detect` and resolve all findings.

## Authoritative References
- Requirements & State Machine: [docs/SRS.md](../../../docs/SRS.md)
- System Architecture & RBAC: [docs/ARCHITECTURE.md](../../../docs/ARCHITECTURE.md)
- Visual Identity & UX: [DESIGN.md](../../../DESIGN.md)
- Stage Gates: [docs/EXECUTION_PLAN.md](../../../docs/EXECUTION_PLAN.md)
