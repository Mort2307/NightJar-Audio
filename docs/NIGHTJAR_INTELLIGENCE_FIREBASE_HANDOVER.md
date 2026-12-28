# NightJar Intelligence — Firebase handover and acceptance runbook

**Target:** the existing `nightjar-audio` Firebase project, `europe-west2` Functions region, and the existing NightJar application. Do not create a second production project or replace existing data.

This is the integration checklist for the first Firebase-connected build. It does not authorize deployment, change account or payment data, or enable an external AI provider. Complete each gate and record evidence before moving to the next.

## 1. Read-only connection and baseline

1. Authenticate the existing Firebase/Google Cloud connection on the owner's PC and confirm the active project is exactly `nightjar-audio`.
2. Confirm Hosting's current `version.json` commit, current deployed Functions, scheduled Functions, Firestore database location, Storage bucket and Auth tenant/provider configuration.
3. Record the current Firestore composite indexes, single-field overrides and TTL policies. Compare them with `firestore.indexes.json`; retain all remote indexes and overrides. The release helper `scripts/prepare-safe-firestore-indexes.mjs` is additive and should block rather than discard an unknown remote configuration.
4. Read the current database backup schedule, backup inventory and point-in-time recovery status. Confirm actual restore capability separately; a listed backup is not proof of recoverability.
5. Record recent Firebase/Google Cloud usage and billing baselines (Firestore reads/writes/storage, Functions invocations/compute, Hosting, Storage and logs). Intelligence should not be enabled until an acceptable spend/alert ceiling is agreed.
6. Do not export account documents, emails, messages, audio, verification records, tokens or other personal data for this review. Inspect field names/types and only the minimum anonymised aggregate evidence required.

## 2. Validate each source before enabling its metric

The current allowlist is in `functions/src/intelligence/metrics.ts`. A matching collection name alone is not enough: verify the field types, status lifecycle, timestamp format, retention and completeness in the connected database.

| Source | Required verification | Interpretation guard |
|---|---|---|
| `accounts` | `createdAt` type, account status and document lifecycle | Account documents are not automatically unique active members or paid subscribers. |
| `releases` | `status`, `createdAt`, integer `listenCount` | `listenCount` is a lifetime qualified-listen counter on currently released recordings, not a daily listen history. |
| `listeningEvents` | `createdAt`, `eventType`, `creatorUserId`, retention and exclusions | This is raw event history. Do not report it as qualified listens, unique listeners or listening minutes. Playback start/progress/complete events include admin, creator and credited-contributor activity; qualified-listen increments have additional server checks. |
| `subscriptions` | actual status set and confirmed monthly amount fields | Active subscription records are not necessarily unique paid members. Separate active, trialing, past-due and unpriced records. |
| `financeRevenueSettlements` | ISO date `settledAt`, integer `eligibleNetRevenuePence`, status transition | Only `reconciled` records contribute to the reconciled-net metric. Pending reconciliation is not cash received or recognised profit. |
| `financeRevenueAdjustments` | `createdAt`, signed integer `amountPence`, source-reference/period semantics | The Intelligence adjustment series is by recording date, not necessarily the settlement date or affected accounting period. Keep it separate from settlement net. |
| `creatorPayoutPeriods` | status lifecycle, `totalAllocatedPence`, period and approval semantics | Approved allocations are not amounts paid, cash remaining or entitlement to a new payout. |
| `professionalApplications`, `releaseReviews`, `creatorSuggestions` | creation/status fields and any deletion/retention policy | Counts describe recorded workflow documents, not unique applicants, quality or business outcomes. |
| `nightjarTesterFeedback`, `nightjarTeamFeedback` | creation/status fields and retention | Counts are recorded feedback items, not satisfaction scores or representative survey results. |
| `authenticationEvents`, `securityAlerts`, `communityReports` | event timestamps, status transitions and retention | Counts are operational records only, not a security-risk score. Do not surface investigation evidence in Intelligence. |
| `emailCampaigns`, `adminAssistanceEvents`, `financePolicies` | exact creation/effective date and status semantics | Campaign creation is not acquisition or ROI; policy records are not a legal compliance certification. |

Any mismatch should leave that metric unavailable and be documented for a reviewed schema update. Do not silently coerce dates, replace missing values with zero, infer fields, or widen the allowlist to make a chart populate.

## 3. Historical coverage and privacy gate

Before period metrics are described as complete:

- Establish the earliest reliable date for each source and whether TTL, deletion, migration or provider retention removes older events.
- Verify event de-duplication and the exact denominator for any rate. A missing document is not automatically a zero event.
- For listener or creator cohorts, use privacy-safe aggregates and minimum cohort sizes. Never return raw listener IDs or per-person playback histories to the dashboard.
- For geographic reporting, only use an explicitly approved, sufficiently coarse and privacy-protective aggregate. Do not derive or display precise location from IP or device data without a separate approved lawful basis and retention design.
- For experiments, validate assignment, exposure, contamination, deduplication, sample-ratio checks and stopping rules before calculating an effect. The current pure helper is a screening calculation, not a production experiment platform or causal proof.
- For forecasts, validate continuous daily coverage, outliers, seasonality and an appropriate holdout/backtest. The current linear function is a bounded screening baseline, not a financial projection suitable for commitments.
- For Finance, reconcile source totals to the existing settlement/payout controls. Intelligence is read-only and must never create, approve, release or pay a settlement or payout.

## 4. Auth and authorization acceptance

Use the single configured owner account (`mike.owen230792@gmail.com`) only. The former second owner account is not an Intelligence owner. With Firebase TOTP MFA enabled:

1. Enrol the configured owner with the in-app authenticator flow; confirm password reauthentication, TOTP verification and refreshed ID token.
2. Sign out and sign back in using password plus TOTP. Confirm owner dashboard and Owner Control Centre access.
3. Verify the server accepts only a Firebase TOTP second-factor claim. Phone-only, WebAuthn/passkey-only and sessions with no second factor must be denied. Verify a passkey-only session cannot enter Intelligence without TOTP.
4. Verify unverified, disabled, suspended, revoked-token, non-owner and expired-grant accounts are denied.
5. Verify the existing operational administrator can only see specifically owner-approved, unexpired Intelligence grants, and cannot gain owner controls or broader legacy admin roles.
6. Verify view and export permissions separately; confirm all owner changes require recent TOTP MFA and are attributable to the configured owner.
7. Verify emergency disable applies only to one Intelligence department and the configured owner can confirm or restore it.

Do not change the legacy admin entry gate, Didit verification pause, beta eligibility, age-assurance records or payment permissions as part of this acceptance.

## 5. Emulator and release order

1. Run `npm run validate`, `npm --prefix functions run check`, `npm --prefix functions run test:systems`, the Intelligence report/index contracts and the existing security/audit guards.
2. Run the isolated Auth/Firestore emulator acceptance included in PR preflight (`scripts/intelligence-emulator.mjs`) against synthetic fixtures for MFA denial, department access, dashboard source queries, single-owner grants and approvals, work-item transitions, emergency restore, scheduled report generation, archive retrieval, export separation and audit records. The existing credit emulator tests run in the same throwaway `demo-nightjar-credit-ci` project. Never seed synthetic records into the live project.
3. Merge the completed PR #380 after its automated checks pass. The sole creator then authorizes production by dispatching the workflow from GitHub account `Mort2307` and entering `INTELLIGENCE-OWNER-APPROVE` for the Intelligence index/function scopes. The deployment gate verifies that PR #380 was authored by the same creator, is merged to `main`, and that the pinned `src/App.tsx` blob and every changed PR file match the exact merged source. No second human reviewer is required.
4. In the existing production release workflow, deploy additive Firestore indexes first. The backend workflow polls both required composite indexes—the report archive and owner review register—and blocks the dependent Functions deployment until both states are `READY` (up to ten minutes). Do not bypass this wait.
5. Only after the index is ready, deploy `nightjarIntelligence` and `scheduledNightjarIntelligenceReports`, then Hosting. Do not deploy all Functions, rules, storage policies or unrelated resources for this feature.
6. Verify Hosting's `version.json` equals the intended source commit. Verify callable region, owner MFA, archive ordering, report exports, audit records, scheduler idempotency, disabled departments and rollback behaviour.
7. Record exact deployed commit, index state, function versions, smoke-test outcomes, monitoring window and approved rollback decision.

The production workflow's release marker/manual dispatch is an explicit release action. Do not merge or deploy merely to make a workflow run.

## 6. Cost and optional integrations

- Each metric read is capped at 2,000 source documents; over-limit periods must be shortened or remain unavailable. Access is rate-limited per UID.
- The report runner handles at most three due schedules per hourly invocation. Report archives and audit records have no assumed retention period in code; agree a retention policy before long-term production use.
- No external AI provider, model API, paid enrichment, email delivery or external reporting is enabled by this candidate. Keep AI Intelligence deterministic/provider-free until a provider, privacy boundary, budget, redaction policy, metering and owner approval are explicitly selected.
- No Didit provider or age-assurance operation belongs in this release.

## 7. Acceptance sign-off

Do not call the build complete until all applicable items below have evidence:

- [ ] Existing Firebase project and production baseline confirmed.
- [ ] Remote indexes, TTL and backup configuration preserved and reviewed.
- [ ] Metric source fields, status lifecycle and retention validated.
- [ ] Historical coverage, privacy and financial semantics approved.
- [ ] Configured owner enrolled and signed in with TOTP; former second-owner denial and access-denial tests pass.
- [ ] Emulator security and workflow acceptance passes with synthetic data.
- [ ] Sole creator's explicit production workflow dispatch recorded against the exact merged source.
- [ ] Additive indexes and the two Intelligence Functions deployed successfully.
- [ ] Existing Hosting build deployed and source commit verified.
- [ ] Archive ordering, scheduled reports, exports, audit and recovery checks pass.
- [ ] Monitoring, cost limits, retention and rollback recorded.

**Current status (2026-12-28):** offline code candidate at PR #380 head `c92860a53c44d64ccd20c2533d6ce6f6651c9b85`. All seven final-head GitHub workflows passed, including the PR preflight's isolated Auth/Firestore emulator acceptance, release-candidate checks, secret scan, builds and validation. The sole-creator release authorization and exact-source checks are included in this candidate. No live Firebase inspection, real owner TOTP enrolment/sign-in, production index creation, deployment or production data reconciliation has been performed. The PR remains draft pending the read-only production baseline and owner TOTP acceptance.
