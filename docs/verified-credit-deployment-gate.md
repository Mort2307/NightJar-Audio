# Verified Credit Claim System — implementation and release record

**Engineering status: IMPLEMENTED in source and previously production-deployed.**  
**Human acceptance status: NOT VERIFIED.** The real-account and device acceptance work below remains outstanding. This document supersedes the original pre-implementation deployment proposal; do not use that proposal's old “domain types only / NOT READY” statement as the current implementation status.

## Implementation record

The consolidated implementation was authored in [PR #206](https://github.com/Mort2307/NightJar-Audio/pull/206) and integrated through [PR #207](https://github.com/Mort2307/NightJar-Audio/pull/207), merged on 16 October 2026. PR #206 itself was closed as a draft and was not merged directly.

The implementation includes:
- Member-initiated credit claims against published release contributor slots.
- Uploader invitations and claimant accept/decline.
- Uploader confirm, dispute and unsure decisions.
- Independent administrator review, rejection, appeal resolution and revocation.
- Caller-scoped claim access, paginated member/admin queues and audit history.
- Notifications and public-profile credit presentation without granting professional roles or the official professional badge.
- Firestore rules/index support and emulator security/transaction-contention coverage.

The original PR's six CI workflow groups passed, including frontend build, validation, backend checks, emulator security and preflight.

## Production deployment evidence

The verified-credit release has previously been deployed independently of this pending closed-beta policy change:
- Firestore verified-credit indexes reached READY: [workflow #38967338917](https://github.com/Mort2307/NightJar-Audio/actions/runs/38967338917).
- Selected credit Cloud Functions were deployed and live metadata verification passed: [workflow #39013730331](https://github.com/Mort2307/NightJar-Audio/actions/runs/39013730331).
- Matching Hosting publication and deployed-version verification passed: [workflow #43766885596](https://github.com/Mort2307/NightJar-Audio/actions/runs/43766885596).

These records establish that the credited-account implementation was deployed at that release revision. They do **not** establish that all current main-branch code is deployed, nor do they replace authenticated end-to-end acceptance with real accounts.

## Security and data boundaries

- Existing `releases/{releaseId}.contributors` data is attribution, not proof of account ownership.
- A claim or invitation never independently grants a professional role, publishing privilege, payment entitlement or official professional badge.
- Only server-authorised functions may create or mutate verified-credit links and audit events; direct client writes remain denied by Firestore rules.
- Claimant, uploader and administrator permissions remain separate. A reviewer cannot be the claimant or uploader for the same decision.
- Public profile output must not expose private claim evidence, identity documents, email addresses or internal moderation notes.
- Revocation removes the active verified association without erasing the historical audit record.
- Existing Didit approval is reused; credit workflows must not start paid identity-verification sessions.

## Outstanding human acceptance — do not mark passed without evidence

The authoritative checklist is [docs/nightjar-release-acceptance.md](nightjar-release-acceptance.md), and the detailed test procedure is [docs/credited-release-real-account-test-plan.md](credited-release-real-account-test-plan.md).

The real-account test plan remains **NOT VERIFIED** until three distinct consenting, already-verified adults complete the workflows:
1. Uploader: invite and confirm/dispute a contributor.
2. Credited member: claim a published release slot, accept/decline an invitation and appeal where appropriate.
3. Independent administrator: approve/reject/revoke and resolve an appeal, with the audit trail checked.

Use only a safe, owner-approved test environment and genuine agreed attribution. Do not fabricate a public credit, force a role change, reuse another person's identity or create a new paid Didit session solely for testing. If no safe staging environment or suitable agreed release exists, retain **NOT VERIFIED / BLOCKED — TEST DATA**.

Android, iOS and desktop acceptance, responsive layouts, accessibility, cross-account permissions, real push delivery and deep links also remain outstanding where listed in the release matrix.

## Release decision

The implementation source and prior production release are established. The remaining real-account/device acceptance is a separate evidence gate. No merge or deployment is authorised by this record. Any future release must:
- pass the current CI, build, typecheck, contract and emulator checks;
- identify the exact source SHA and exact backend resources/indexes/functions;
- deploy only the required backend resources first, then the matching Hosting revision;
- verify live function metadata and the deployed frontend version;
- preserve the fail-closed 18+ Didit gate, CLOSED_BETA controls, account isolation, rights and privacy boundaries.

A green CI run or previous deployment is not proof that the outstanding human acceptance has passed.
