# NightJar Intelligence — integration candidate, 2026-12-26

**Status: partial implementation, not release-ready.** This is designed for the existing NightJar app and Firebase project, not a separate staging app. PR #380 remains draft. Do not merge or deploy until scope, provenance review, Firebase authorization and end-to-end acceptance are addressed.

## Implemented in this candidate
- Admin navigation and lazy-loaded responsive Intelligence workspace; 17 agreed departments plus Data Quality and Business Continuity. Simulation/preview cannot open authenticated Intelligence.
- A single region-scoped callable, `nightjarIntelligence`, with server-only Firestore access. Strict department/action allowlist, verified email, signed Firebase MFA claim, disabled/revoked account checks, suspension checks, per-UID rate limit, bounded period reads, and audit records. Existing Firestore rules remain unchanged.
- The two existing human owners are the only owners. The existing service/operational identity cannot be an owner. Explicit expiring view/export grants are currently restricted to that existing identity because the legacy admin entry gate has not been migrated. This does not restrict legacy general-admin access or claim to replace that broader authorization model.
- Owner Control Centre: two-owner feature enable/disable and temporary Intelligence permission proposals; recent MFA required for writes; independent reviewer; optimistic configuration revision; transactionally recorded decision and audit. No emergency override or notification delivery yet.
- Source-defined aggregate counts and sums with exact units and scope, UTC 1–90 complete days, previous equivalent period, change values, daily trend tables and bars, per-metric failure state, internal CSV/JSON reports generated through the audited server operation. Numeric sum inputs must be safe integers. Zero baselines produce no percentage change. Snapshot metrics are not represented as date-specific.
- Counts/sums use only checked-in collection/field names; no raw account details, listening identifiers, feedback text or security evidence are returned. Date-field reads are capped at 2,000 documents per metric across both periods; source overflows are unavailable rather than silently truncated. Current aggregate count queries can still incur index-read charges; review runtime cost before broad access.
- Source gaps remain visible. Raw listening telemetry is not qualified listens. Finance displays reconciled settlement net only, excluding adjustments; no changes to finance, payouts, subscriptions, account state, existing listening logic, Didit, or media access.

## Before / after and affected roles
Before: searchable department shell with no server data. After: real server aggregation where source definitions are known, default-denied authenticated data access, audited exports and approval records. Owners and explicitly granted existing operational administrator only. No change to public and creator/listener screens. No statistics or approval success is fabricated.

## Test evidence
- Local frontend TypeScript and Vite build; backend TypeScript build/check; eight focused tests for MFA/owner exclusion, grants/expiry, permissions, date bounds, comparisons and registry.
- The existing integrated-release contract requires an independently reviewed SHA-pinned App.tsx follow-up. The existing first slice and current source changes fail this until reviewed; do not bypass or rewrite the historical manifest. Full standard validation therefore cannot be claimed.
- NOT RUN: signed-in owner/admin journeys, MFA enrolment/challenge, revoked session against production, real Firestore query/index coverage, data correctness reconciliation, owner proposal concurrency against emulator or live data, audit retention, actual Android/iOS/desktop accessibility, restore testing, deployed backend or Hosting confirmation. No Firebase connection in this session.

## Release completion checklist
1. Review and approve the exact App.tsx changes against the original RC provenance. Register the new narrowly scoped independent review using the existing SHA-pin approach (not a guard bypass). Review the backend permissions separately.
2. Reconnect Firebase to inspect MFA support/enrollment for both owners; the existing NightJar sign-in currently does not implement a Firebase MFA enrolment/challenge flow. Until MFA is configured the new callable is intentionally locked. Verify real account and collection structure, indexes, source history, costs and backup restore evidence.
3. Finish core metric definitions and privacy-aware validated event pipeline, cache/aggregation and retention, listening qualification history and data quality; preserve playback and payment semantics. Migrate legacy admin permissions as a separate audited change, not a frontend-only grant.
4. Finish creator/listener/content historical metrics, paying subscription cohorts, full financial reconciliation and forecasting, experiment assignments and significance, acquisition/attribution, geographic aggregation, customer satisfaction, growth, admin workload/performance and compliance calendar. Integrate validated backup/health monitoring.
5. Finish AI provider/budget/usage and reviewed briefing workflows after approved configuration; no invented AI results, autonomous financial/account actions or personal data disclosure. Add scheduled PDF/XLSX report generation, approvals/redaction, report archive, search and external-delivery controls. Implement emergency procedure, retrospective review and notification.
6. Add MFA enrolment/challenge UI once provider capability is verified; confirm both distinct owners can enter, route and device acceptance, and only the intended administrator may see permitted departments. Verify actual permission revocation and access audit.
7. Run full standard CI, backend tests and independent security review. Build a reviewed *exact* backend-first release gate for the selected `nightjarIntelligence` callable, using existing protected backend-deploy workflow (no broad cloud deploy and no removal of the Hosting guard). Do not merge partial product.
8. Deploy completed system directly into current `nightjar-audio` app (backend first, then Hosting). Verify live endpoints, build SHA and UI, run in-place owner/admin acceptance, no simulated changes to real finance or accounts, roll back via approved prior artifact if required. Record actual release acceptance.

## Acceptance cases
- Signed-out/unverified/no MFA: denied; operational admin is never owner.
- Delegated grant: only allowed departments, export not equivalent to view, expired/revoked grants denied. Client requests cannot choose arbitrary source data.
- Date bounds include complete UTC days only; previous range equal length; zero previous yields unavailable relative comparison; invalid date rejected. Source failure is distinct from genuine zero.
- Owner propose/review: second distinct owner only, no self-approval; revision change blocks stale approval; no mutation to core accounts or financial policies. Verify audit entries and second-owner notification once implemented.
- Desktop and handset: search, keyboard focus, date inputs, chart accessible table, loading/error/empty states, accurate export feedback. Verify with real accounts after deploy.
