# Customer app audit — 16 October 2026

Reviewed the sibling customer repository and shared Firestore rules. Read the required Expo SDK 57 documentation before edits. This is a scoped source/rules assessment, not a guarantee of zero defects or a completed penetration test of installed binaries.

## Verified

The deployed default Firestore release was read using the existing Firebase login. At audit start, its contents exactly matched both app repositories. Ruleset: `projects/flore-damore-offers/rulesets/7a77ca46-7573-45ff-a1c4-9b3f4a1bdb47`, updated `2026-10-16T09:40:06.881568Z`.

Customer TypeScript and uncached ESLint pass. Seventeen focused tests pass (cache isolation, menu/media filtering, branch selection, service errors, notification registration). Thirty emulator integration tests pass after fixes: private coupons, profile isolation/validation, invitation escalation, account pause, menu access, receipt ownership and raw POS denial, notification permissions, and new push-token/read-marker cases. Tests use demo projects, not production data.

## Changes prepared

Both shared rules copies now validate push-token fields, sizes, types and timestamps on customer creation and updates; prevent changing an existing token string; and restrict customer notification read markers to server time. Customer regression tests cover invalid create/update payloads and cross-account attempts. Customer ESLint configuration excludes generated outputs and recognizes CommonJS `__dirname`.

## Outstanding

After explicit user approval, the rules were deployed and independently read back. Production exactly matches both tested local files. Active ruleset: `projects/flore-damore-offers/rulesets/5e384076-02a9-487d-bc65-99166faac276`, updated `2026-10-16T09:52:07.835264Z` (15:22 IST). No app update was published. The proposed rules diff affects only customer push-token validation and notification read timestamps. Changing shared rules can reject malformed legacy client writes; current customer registration and mark-read services match the new schema and tests pass.

After explicit user approval, `npm audit --omit=dev --json` completed. It reports 39 affected packages: 1 critical, 27 high, 11 moderate. Counts include transitive/metavulnerability findings and do not establish exploitability in mobile runtime. Full results: `customer-npm-audit-2026-10-16.json`. The critical finding is shell-quote GHSA-pqg4-j6r4-53mv (installed through react-devtools-core). Direct advisory sources also include grpc-js, braces, decode-uri-component, node-forge, source-map-js and uuid. A non-mutating `npm audit fix --dry-run --ignore-scripts --json` preview proposed 41 changed packages and still reported 40 affected packages; it was not applied. Several force-fix suggestions downgrade Expo to 44 or Firebase to 9 and are unsuitable for this SDK 57 app. Dependency remediation remains outstanding; no packages were changed. EAS production update-list failed, so installed app/OTA parity is unverified. Native sign-in, actual push delivery, offline/device behavior, store submission status, retention/deletion operations, Storage/IAM and other external services were not certified by this check.

## Rules auditor assessment

```json
{
  "score": 4,
  "summary": "Scoped customer rules review found validation weaknesses; fixes pass regression tests and are deployed; dependency vulnerabilities remain to be assessed and remediated. No cross-customer read bypass was reproduced in the tested cases. This score does not certify the entire application or backend.",
  "findings": [
    {
      "check": "Update bypass, type safety and resource bounds",
      "severity": "minor",
      "issue": "Customer push-token updates retained ownership checks but accepted arbitrary fields, invalid token/metadata types and oversized values; creation validation was also incomplete.",
      "recommendation": "Maintain deployed shared rules enforcing the same schema on creation and updates, bounded metadata, immutable token string and server update time."
    },
    {
      "check": "Type safety",
      "severity": "minor",
      "issue": "Customers could store arbitrary readAt values on their own notifications.",
      "recommendation": "Maintain deployed server-time validation for notification read markers."
    }
  ]
}
```
