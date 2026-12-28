# NightJar Intelligence

> **Current governance decision (2026-12-28):** Intelligence has one owner, `mike.owen230792@gmail.com`. The configured owner can approve their own proposals, work-register decisions, report schedules and emergency restore/confirm actions. TOTP-only MFA, recent TOTP for sensitive actions, audit logging and scoped delegated grants remain in force. Production code release also requires the same creator's explicit GitHub Actions dispatch (`Mort2307`) and exact merged-source verification; no second human reviewer is required. Earlier dated two-owner descriptions below are historical.
 — integration candidate, 2026-12-26

**Status: advancing integration candidate; not yet a full release.** Code head `ed1e869bb6fe17c3e90e984bfe79494ea3ee8c28` passed the GitHub modular validation, full Nightjar validation, PR preflight, backend release-plan and secret-history scan workflows on 2026-12-26. The full validation and preflight workflows include the backend `test:systems` suite (54 tests, including the five advanced-analysis tests); both passed. PR preflight also passed isolated verified-credit and dedicated Intelligence Auth/Firestore emulator acceptance using synthetic records in the disposable demo project. The no-deploy Hosting build also passed for that code head; no production deployment occurred. Emulator acceptance is not live Firebase production-schema acceptance. The target is the existing NightJar app and Firebase project, not a separate testing copy. PR #380 remains a draft until final-head automated checks and live infrastructure/acceptance gates are complete.

## Implemented in the candidate

- Admin navigation and lazy-loaded responsive Intelligence workspace covering 17 departments plus Data Quality and Business Continuity. Simulation/preview cannot open authenticated Intelligence.
- A region-scoped callable using server-only Firestore access, strict action and department allowlists, verified email, Firebase MFA, disabled/revoked account and suspension checks, bounded reads, per-UID rate limits and audits. Existing Firestore rules remain unchanged.
- One configured human owner (`mike.owen230792@gmail.com`) controls Intelligence governance; the former second owner is not an owner. Expiring view/export grants are currently confined to the existing operational administrator identity; general legacy admin authorization has not been replaced.
- Single-owner feature enable/disable and temporary grant decisions with recent MFA, transactionally recorded decisions, optimistic configuration revisions and audit. Emergency department-only disable, internal owner notification record and retrospective review due date. No external notification delivery.
- Source-defined aggregate counts and sums, exact units, complete UTC dates, equivalent previous period, change values, daily trend tables/bars, evidence-based comparisons and median-absolute-deviation anomaly screening where observations suffice. These are deterministic analytics, not model-generated AI or proof of causation/statistical significance.
- All departments have persistent owner review registers, owner decision/closure and audit. Report schedules are owner-approved for daily, weekly, monthly, quarterly and annual UTC periods. Hourly scheduled runner handles up to three due schedules per invocation with a lease and idempotent archive. Reports remain internal; no automatic external email or financial/account action.
- Audited report generation and archived scheduled report retrieval; client-side PDF, XLSX, CSV and JSON downloads. Reports cover allowlisted metrics and review summaries; missing data is distinguished from zero. Export remains separate from view permission.
- TOTP MFA enrolment and second-factor challenge in existing account flows; actual provider enablement, enrolment and real owner sign-in remain unverified. Secrets are not sent to external QR services. Passkey authentication alone does not satisfy the Intelligence MFA requirement.
- Source metrics now include approved creator allocations, recorded signed adjustments, workflow counts and available report quality coverage. No payout, listening, account, age verification or entitlement mutation. Date-field reads capped at 2,000 documents per metric across comparison periods; source overflows are unavailable, not silently truncated.
- Narrow App.tsx SHA pin for the proposed follow-up, preserving historical provenance. The production release gate verifies the sole creator's explicit workflow dispatch, the merged PR #380 author/target, the pinned App.tsx blob and every changed file against the exact merge tree. The protected backend and Hosting workflows retain scoped release markers and backend-first deployment of only the two Intelligence exports before Hosting.
- Dependency overrides address the observed websocket-driver advisory and backend transitive advisories; local dependency installation and suites succeeded. Future dependency updates require regression checks.

## Verification evidence

- Frontend TypeScript, production Vite build and full validation (including source contracts and bundle budget).
- Backend TypeScript build and 49 systems tests, including 14 Intelligence tests. Regression tests for source review gate and PDF/XLSX/CSV/JSON exports. Synthetic generated PDF and XLSX parsed with PyMuPDF and openpyxl respectively. Workflow YAML parsed locally.
- Dedicated Auth/Firestore emulator acceptance with synthetic data has passed, including the compiled Intelligence service authorization, single-owner workflows, schedules, archive, exports and audit path. No live production Firebase inspection, real owner TOTP enrolment/sign-in, production index creation/readiness, real metrics reconciliation, device accessibility, backup restore, sole-owner dispatch authorization or deployment acceptance has been performed. Local/emulator tests are not live security or production user acceptance.

## Remaining work / release gates

1. Complete validated historical telemetry/metric definitions, privacy-aware aggregation and retention, creator/listener/content histories, cohorts, financial reconciliation and forecasting, experiment assignment and significance, acquisition/attribution, geography, satisfaction/growth, admin performance, compliance calendar, and validated infrastructure/backup monitoring. Existing listening and financial semantics must remain intact.
2. Configure approved AI provider, data handling, budget, metering, redaction and reviewed briefings. Current insights are deterministic only. Complete external report delivery and notification policy, archive retention and workflow acceptance. No external model API calls or charges authorized by this implementation.
3. Reconnect Firebase, inspect existing real account/collection schemas and indexes, source history, cost, backup and recovery; enable/configure TOTP if appropriate, enrol the configured owner and verify claims and actual access/revocation. Do not broaden legacy general-admin permissions without its own audited migration.
4. Complete final-head GitHub CI and source-integrity checks. The sole creator authorizes production by dispatching the backend workflow from account `Mort2307`; use `INTELLIGENCE-OWNER-APPROVE` for the Intelligence index/function scopes. No second reviewer is required.
5. Deploy the finished candidate to current NightJar Firebase project (selected two Intelligence exports first, then Hosting), verify live build SHA, endpoints and in-place owner/admin workflows, data and device acceptance. No simulated real finance/account effects. Record rollback and actual release results.

## Didit account continuity (separate from Intelligence)

Keep the existing Didit organization and invite the NightJar domain email as Admin; accept, transfer ownership from the original owner, create replacement API keys, replace the integration secret and test before removing the original member. Didit's documented ownership transfer keeps organization history in place; removal invalidates keys created by the departing member. See https://help.didit.me/account-organization/login-and-account-access and https://help.didit.me/account-organization/team-members-and-roles. Do not create a separate organization, delete the existing one, overwrite approval records, mark unverified people verified, or change provider pause/age assurance logic. NightJar retains provider-linked age assurance records by UID and existing session IDs. Validate retained approved status, existing session access and webhook authentication using the same organization; pending sessions and actual provider checks must remain distinct. No Didit account or verification changes made in this candidate.

## Offline advanced calculations added (2026-12-26)

- Added pure, coverage-aware cohort retention, experiment arm comparison, read-only settlement reconciliation and bounded linear forecast functions in `functions/src/intelligence/advanced-analysis.ts`.
- Added five regression tests and registered them in the standard backend systems suite. The complete `npm run test:systems` suite passed in both GitHub `Nightjar validation` and `NightJar PR preflight` on code head `ed1e869bb6fe17c3e90e984bfe79494ea3ee8c28`; 54 tests passed, including the five advanced-analysis tests.
- Missing, incomplete, duplicate, invalid and overflow inputs fail closed. Forecasts require contiguous complete UTC history. Experiment significance is not claimed; the normal approximation is a screening statistic only and does not establish randomisation integrity, causation or sequential validity.
- These calculations are not connected to production collections, departmental dashboards or scheduled reports. Live schema, retention, deduplication, privacy-safe aggregation and source reconciliation remain required before activation. No model provider, external report delivery or production deployment has been added.


## Verified GitHub checks (2026-12-26, code head `ed1e869bb6fe17c3e90e984bfe79494ea3ee8c28`)

- `Nightjar validation` — success; includes app validation, Functions typecheck, full systems test suite, release-scope tests and backend audit guard where applicable.
- `NightJar PR preflight` — success; includes frontend contracts/build, Functions typecheck/build, entitlement and Didit guard suites, full systems suite, audit guard and isolated verified-credit Firestore/Auth emulator security checks. These emulator checks are not Intelligence-specific production-schema acceptance.
- `Nightjar modular validation` — success; frontend build and Functions typecheck.
- `Nightjar PR build (no deployment)` — subsequently completed successfully on the same code head; no production deployment.
- `Nightjar backend release candidates` — success; advisory/planning only, no deploy.
- `NightJar secret history scan` — success.
- Results above are tied to PR #380 code head `ed1e869bb6fe17c3e90e984bfe79494ea3ee8c28`. Any subsequent commit requires its own checks before it can be treated as validated.
- The Intelligence snapshot-count query now applies the same `LIMIT + 1` ceiling as sum and period queries, returning a source-unavailable result rather than aggregating an unbounded collection.


## Workspace usability pass (2026-12-26)

- Added client-side metric search across each authorised department dashboard, with a visible result count and a no-match state. This filters the already-authorised response only; it does not widen data access or trigger extra reads.
- Added status filtering to the owner review register and frequency filtering to the scheduled report archive. Filters operate on the bounded result sets already returned by the server and preserve the server-side 50-item review and 100-report limits.
- These UI-only changes are on code commit `74bb7fc3cb1f993d8e85d315c3078bc1b26eca4f`. Their final-head CI is required before they are considered validated.
- This does not fill intentionally unconnected source domains (AI, experiments, geography, recovery, and several historical/attribution metrics). Their source definitions remain absent or explicitly described as not connected; no synthetic numbers have been introduced. They need live-schema verification and agreed privacy/retention rules before activation.


## Archive release and source-semantics hardening (2026-12-26)

- The report archive query now orders by `periodEnd` descending in Firestore before applying its bounded 101-document read; the previous client-side sort happened only after an unordered first page and could omit newer reports.
- Added the matching additive composite index for `intelligenceReportArchive(department ASC, periodEnd DESC)`.
- Added `scripts/intelligence-index-contracts.mjs` to the frontend contract validation chain. It verifies the composite-index shape and server query ordering/limit so these cannot silently drift apart.
- Added backend regression tests that pin the financial data semantics (reconciled settlement-only net, signed adjustments by recording date, pence units) and listening semantics (raw event history is not qualified listening; release listenCount is lifetime snapshot only).
- Hardened the production release sequence to require the exact independent review gate before Firestore index deployment as well as the two scoped Intelligence Functions. The Hosting release workflow now deploys the additive index first, then the two Functions, and only then publishes Hosting. No live deployment has occurred.
- Added `docs/NIGHTJAR_INTELLIGENCE_FIREBASE_HANDOVER.md`, a read-only-first handover and acceptance runbook covering actual schemas, retention, privacy, MFA, emulator validation, cost controls, deployment order and rollback checks.
- These changes are on the current feature branch after commit `f76d193d15173a5c1aeadca519eff3564b347ff2`. Their final-head GitHub validation is pending; the previous commit `f76d193` had only its backend release-candidate check confirmed before these follow-up commits.


## Final integration-readiness improvements (2026-12-26)

- Intelligence metric cards now expose the source collection and distinguish a completed source query from an unavailable query. The dashboard continues to state that historical coverage and retention have not yet been verified; query success is not presented as proof of completeness.
- The source/index contract now checks the visible source metadata, the unverified-coverage notice, finance/listening semantic regression assertions, the composite index definition and the query order.
- The backend release workflow installs the Google Cloud CLI for index-only releases and polls the exact composite index until Firestore reports `READY`. It fails closed after the bounded wait rather than allowing dependent Functions and Hosting to proceed while the index is still building.
- The Hosting workflow waits for the index deployment run to complete successfully before dispatching the two Intelligence Functions; Hosting remains after both.
- Firebase handover documentation now explicitly records this index readiness gate.
- These changes are in the current feature branch following commit `f76d193d15173a5c1aeadca519eff3564b347ff2`. The final branch-head CI must complete before the candidate is considered validated.


## Intelligence emulator acceptance added (2026-12-26)

- Added `scripts/intelligence-emulator.mjs`, which calls the real compiled Intelligence service against only the Auth and Firestore emulators in the throwaway `demo-nightjar-credit-ci` project.
- The acceptance path creates synthetic owner and operational-admin identities and fixtures, then checks the 19-department owner catalogue, MFA denial, no-grant denial, dashboard source queries, dual-owner schedule approval, actual scheduled report generation, archive retrieval, independent review of work items, scoped view/export grants, emergency department restore and audit writes.
- Added it to the existing read-only PR preflight emulator job after the verified-credit emulator tests. The script refuses to run without both emulator host variables and the expected demo project. It deletes its created Auth users and terminates its Firestore connection; emulator data is discarded with the job.
- This exercises the Intelligence backend service against emulated Auth/Firestore, not the deployed Cloud Functions runtime, production indexes, real owner sessions or live data. It passed in `NightJar PR preflight` on code head `534de5472da68ae7a1321d3edbdb954e7c7713bd`; the TOTP-only hardening and expanded non-TOTP-factor emulator cases passed in the later final-head preflight on `a25be3172734f6bb09b42442fa857a667c53f847`.


## Final verified candidate checks (2026-12-26)

Code head `534de5472da68ae7a1321d3edbdb954e7c7713bd` passed all seven GitHub workflows:

- `Nightjar validation` — success.
- `NightJar PR preflight` — success, including frontend contracts/build, Functions typecheck/build, full systems tests, verified-credit emulators and the dedicated Intelligence Auth/Firestore emulator acceptance.
- `Nightjar modular validation` — success.
- `Nightjar build` — success.
- `Nightjar PR build (no deployment)` — success; no Hosting deployment.
- `Nightjar backend release candidates` — success; planning/validation only.
- `NightJar secret history scan` — success.

These results apply to the code head stated above. No Firebase production resource was inspected or changed by these CI runs. A subsequent documentation-only commit requires its own final-head CI before the branch can be called fully validated.


## TOTP-specific authorization hardening (2026-12-26)

- Intelligence server authorization now requires the Firebase ID token's `firebase.sign_in_second_factor` to equal `totp`. An arbitrary second-factor string is no longer accepted; phone and WebAuthn/passkey factor claims are explicitly rejected.
- Added unit regression tests for phone and WebAuthn factor claims and extended the dedicated emulator acceptance to assert denial for both, as well as for no second factor.
- This aligns the backend with the existing NightJar authenticator enrollment and TOTP challenge flow. A real owner must still enrol/sign in with TOTP in the connected Firebase project; the emulator tests supply synthetic token claims and do not prove real enrollment.
- TOTP hardening commits: `92acc51413571a61e1527303bac73f858f7bb9d6`, `0e7b12ce8ccd44456b159a42440d4b4a20e88659`, `f8227d414475bbb60a7e0b29b682125417cd5cf8`, followed by emulator coverage `ac12daa237da66a6cf7b4caf958e83f39b7450be` and regression contract `77804cabd480efcc315dc686eaecb2c9c008db1c`.


## Review register ordering and composite index (2026-12-26)

- The bounded owner review register now orders by `createdAt DESC` in Firestore before its 51-document query limit. This prevents sorting only an arbitrary first page in application code and potentially hiding newer review items.
- Added the exact additive composite index `intelligenceWorkItems(department ASC, createdAt DESC)`.
- Expanded `scripts/intelligence-index-contracts.mjs` to assert both the archive and review-register index/query definitions.
- Expanded the backend release readiness poll to require both Intelligence composite indexes to reach Firestore `READY` before the dependent Functions can deploy. Hosting remains downstream of the successful index and Functions deployment.
- The new index/query/readiness changes passed final-head CI on candidate `a25be3172734f6bb09b42442fa857a667c53f847`; no production index has been created.


## Signed-value trend chart hardening (2026-12-26)

- Daily trend bars now scale using absolute values so negative finance adjustments render with a valid bar height instead of an invalid negative CSS height.
- Negative values receive a distinct bar style and an explanatory legend; the tabular values remain signed and formatted in pence/GBP.
- Added a static regression contract for absolute-height scaling and negative-value styling. Final-head CI passed on candidate `a25be3172734f6bb09b42442fa857a667c53f847` for this presentation change.


## Archived report coverage honesty (2026-12-26)

- Scheduled archive records now classify coverage as `partial` when the department has known source/history/methodology gaps, even if every currently defined metric query succeeds. `no_source` remains reserved for a report with no metrics; `available` is possible only when there are no known gaps and all metric queries are available.
- Updated the Data Quality metric label/definition so it counts partial or unavailable source coverage rather than incorrectly implying only query failures.
- Added pure unit tests for no-source, unavailable-query, known-gap and complete-coverage cases, plus a source contract protecting the classification. Final-head CI passed on candidate `a25be3172734f6bb09b42442fa857a667c53f847`.


## Archived coverage visibility (2026-12-26)

- The bounded report archive metadata query now returns `coverageState` alongside period, frequency and generation time.
- The owner archive list displays `available`, `partial`, `no_source` or `unknown` for older records created before the coverage field was added.
- The client type keeps the field optional for backward compatibility. No report contents are fetched merely to display the archive list.
- The archive query/index contract now verifies the additional selected field and UI rendering. Final-head CI is pending.


## Latest final-head verification — 2026-12-26

Final candidate `a25be3172734f6bb09b42442fa857a667c53f847` passed all seven GitHub workflows:

- `Nightjar validation` — success.
- `NightJar PR preflight` — success. Includes frontend validation/contracts, Functions typecheck/build and systems tests, verified-credit emulator checks, and the dedicated Intelligence Auth/Firestore emulator acceptance. The Intelligence emulator log explicitly passed TOTP-only MFA, rejection of non-TOTP claims, all 19 departments, dashboard queries, single-owner approvals, scheduled reports/archive, scoped grants, emergency restore, export separation and audit.
- `Nightjar modular validation` — success.
- `Nightjar build` — success.
- `Nightjar PR build (no deployment)` — success; no deployment.
- `Nightjar backend release candidates` — success.
- `NightJar secret history scan` — success.

The final validated candidate includes the newest-first report archive and owner review register, both required composite indexes and their READY gate, honest known-gap coverage classification, visible archive coverage, TOTP-only server authorization, signed trend chart handling, and the offline handover. All evidence is from GitHub CI and disposable emulators. It does not constitute live Firebase inspection, real-owner TOTP enrollment, production index deployment, production data reconciliation, or production acceptance.


## Expanded identity-denial emulator coverage (2026-12-26)

- Extended `scripts/intelligence-emulator.mjs` to verify that disabled Auth users, unverified email users, suspended account records and revoked sign-in tokens are denied by the same production Intelligence authentication path.
- Kept the existing TOTP-only, non-TOTP factor, two-owner approvals, scoped grant, report scheduler/archive, audit and export-separation scenarios.
- The static contract now requires these additional denial cases. The prior final candidate passed all seven checks; this expanded emulator suite requires its own final-head CI before it can be marked passed.


## Rate-limit emulator acceptance (2026-12-26)

- Extended the isolated Intelligence emulator acceptance to exercise the per-UID Firestore-backed request throttle. It performs the permitted request budget and asserts the next request is rejected with `resource-exhausted`.
- The static source contract now requires this scenario. The current expanded identity and rate-limit suite must pass on its final candidate before being marked complete.


## Final expanded security candidate — 2026-12-26

Final code head `be474b8de9b0c692c2c44ec8ed94c1b3b046626d` passed all seven GitHub workflows:

- `Nightjar validation` — success.
- `NightJar PR preflight` — success, including the dedicated Intelligence emulator test.
- `Nightjar modular validation` — success.
- `Nightjar build` — success.
- `Nightjar PR build (no deployment)` — success; no deployment.
- `Nightjar backend release candidates` — success.
- `NightJar secret history scan` — success.

The successful emulator log for this head explicitly confirms TOTP-only MFA, rejection of non-TOTP factors, denial of disabled/unverified/suspended/revoked accounts, access to the 19-department catalogue, dashboard queries, single-owner schedule and review workflows, grant/view/export separation, emergency restore, per-user request throttling, report archive retrieval and audit writes. It uses the disposable `demo-nightjar-credit-ci` Auth/Firestore emulators and synthetic records only.

No production Firebase resources were inspected or changed. Live schema/retention, real owner TOTP enrollment, production composite indexes, production callable runtime, real data reconciliation, independent final-head human approval and production deployment remain release gates.


## Single-owner governance decision (2026-12-27)

- Governance is now controlled solely by `mike.owen230792@gmail.com`; `megan.wright666@hotmail.com` is no longer an Intelligence owner.
- The configured owner can approve/reject their own governance proposals, decide their own work-register items, approve report schedules, and confirm or restore emergency department disables.
- Delegated operational grants remain scoped, time-limited and separate from owner authority. Owner actions continue to require a recent TOTP-authenticated session and are audited.
- The production release gate uses the creator's explicit GitHub Actions workflow dispatch as the sole approval. It verifies the dispatch actor is `Mort2307`, the merged PR #380 was authored by that same account and targets `main`, and the pinned source blobs exactly match. Automated CI, scoped deployment confirmation, index readiness and source-integrity checks remain mandatory; no second human reviewer is required.
- The emulator and static contract have been updated for the single-owner model. Final-head CI and a full review of legacy two-owner pending records remain required. No production Firebase resources have been changed.
