# Optional bill customers

From an open order or during checkout, staff can search registered, active customers of the current business by first name, last name or email. Selecting a customer saves `customerId` and `customerDisplayFields` on the POS order. The display defaults to all three fields and can be adjusted before payment. Removing the customer clears both values. Existing orders without these fields continue to work.

Customer identity comes from the customer app's `customers/{uid}` documents. Names and email are never copied onto the order. The order screen listens for profile changes; each receipt preview fetches the profile from the server again. Existing printed/exported receipts cannot change retroactively. Unavailable or inactive profiles do not display personal details. A failed receipt lookup shows an error so staff can retry instead of unknowingly printing stale details.

Completed bills now appear in the tagged customer's customer-app order history, with or without a coupon. Payment atomically writes a safe customerOrders receipt for each distinct tagged customer/personal-coupon owner. When both refer to the same customer, only the existing coupon-token receipt is written; otherwise the linked customer gets order_{businessId}_{orderId}. Anonymous coupons on tagged bills are supported. Internal notes, payment IDs and staff IDs remain excluded. Matching receipt rules validate paid orders, ownership, totals, timestamps and coupon redemption links. Previously paid linked-only bills were not backfilled.

The change was approved and applied on 2026-10-16. Both app typechecks, all 74 staff unit tests, ten receipt/permission emulator tests and six real checkout combinations passed. The rule deployment was validated against live rules, with no differences outside the receipt block. Release/install the updated staff app to enable the new receipt writer on devices. No app build or OTA update was published during this fix.

## Rules rollout

`firestore.rules` was initialized from the deployed default database rules on 2026-09-27. The additions permit active customer lookup by operational staff, permit only customer-link/display-field/timestamp updates on active orders before payment, validate the customer's business and active status, and prevent injecting a customer during order creation. Existing rule permissions are preserved. Check for intervening production rule edits before deployment; this database is shared with the customer app.

The rules are a prototype requiring review. They passed a Firebase dry run and local emulator tests and were deployed on 2026-09-27 to fix customer-link permission errors. For future rules releases:

```sh
firebase deploy --only firestore:rules --project flore-damore-offers
```

Validation:

```sh
npm run typecheck
npm test
firebase deploy --only firestore:rules --dry-run --project flore-damore-offers
```

For the integration test, start the Firestore emulator with project `demo-bill-customer`, the checked-in `firestore.rules`, and port `8189`, then run `node tests/emulator/bill-customer.mjs`. The test uses a local demo project only. It covers selection, removal, scoped customer queries, unauthorized users, cross-business/missing/inactive customers, invalid/duplicate display fields, stale timestamps, changes to unrelated bill fields, and edits after payment or cancellation.

## Search behavior

Select **Add customer** on the order to open the search box. Suggestions appear only for nonblank input, after a 250 ms debounce, and display at most 20 matches. The active business customer directory is fetched once on first search and reused for the lifetime of the checkout component; it is not continuously subscribed or re-fetched for every keystroke. Filtering is case-insensitive across first name, last name and email. A failed load can be retried. Selection is still validated against the current profile in a transaction, and the selected profile stays live.

This reduces repeat reads but still reads the full active customer directory on the first search. Large directories would benefit from a server-maintained normalized search index shared with the customer app.

## Owner analytics and redemption history

An owner can click the linked customer name or **View customer analytics** on a bill. Linked redemption entries also expose the analytics link. The analytics route and service check owner access. The page shows current name/email/phone, paid bill count, total spend, average paid bill, discounts, coupon bill count, pending bills, first/last paid visit, and links to bill history. Summaries include only paid bills in the currently selected business; earlier bills without a customer link are not attributed retroactively. The underlying order/profile read permissions remain the existing operational permissions; this adds an owner-only app view, not a new private dataset.

Analytics queries only orders with the selected `customerId`, and loads on demand when the owner opens the screen. It currently reads all that customer's matching bills to calculate lifetime totals, displaying 20 at a time. No new indexes or rule deployment are required.

Redemption history keeps its latest-50 limit. Bill IDs/numbers are read from the existing redemption records; coupon codes resolve from the redemption, then the linked order, then the coupon record if needed. Related records are fetched in batches of up to 10, with duplicate IDs removed. Standalone scanner redemptions explicitly show that no bill is linked.


## Checkout update — 2026-10-24

The current source and deployed rules already support `customerOrders` receipts for bills linked through customer selection without a coupon. The customer app queries by customer UID and accepts optional coupon fields. Missing history on an installed staff app is consistent with a build predating the receipt writer; the installed version has not been inspected. Select a registered search result before paying: merely typing into search does not link an account. Previously paid bills without receipts are not backfilled by this change.

Applying a personal coupon (QR or manual code) now validates and links its active, business-scoped owner in the coupon transaction and displays first name, last name and email. Existing display choices are preserved when the same customer is already selected. A coupon for a different selected customer is rejected with instructions to change/remove that selection. Anonymous coupons preserve any selected customer. No customer app UI, receipt schema or history-query changes are needed.

**Remove coupon** is available during checkout. Removal clears the discount, restores the saved original added tax and total, preserves the customer link, and leaves the coupon unredeemed. Apply/remove operations disable payment while saving. Paid/cancelled orders reject removal. Legacy coupons without a saved original tax use saved item tax metadata where available, otherwise retain the recorded tax; a legacy full-discount bill without original tax may require review rather than permitting an unverifiable tax change.

The shared rules permit only the coupon/total/timestamp and verified owner-link changes. Original tax snapshots must equal the pre-discount tax. Money calculations explicitly use floating-point division: integer division in the prior rule could truncate a ₹4.50 discounted GST amount to ₹4 and reject legitimate checkout. Existing client snapshots without the new optional tax field remain accepted.

Validation: both apps typecheck; 74 staff unit tests; five real-service checkout paths in the Firestore emulator; 10 customer receipt/privacy regression tests against the updated rules; shared-rule equality check. The broad existing shared-coupon-generation integration script encountered the rules' 1,000-expression evaluation limit during personal coupon generation, before reaching checkout. Focused checkout testing seeds fixtures directly and covers selected-customer/no-coupon, personal coupon autofill, coupon removal, anonymous coupon with a customer, guest payment, exact GST restoration, conflicting customer rejection, customer-app pagination, receipt privacy and repeated payment rejection.

Release the shared rules before installing the updated staff app. The shared Firestore rules were deployed to `flore-damore-offers` on 2026-10-24 and the live contents were verified against the tested local file (ruleset `0dbb4e47-28d7-4e22-aefb-a4a121e5d5d1`). No app build or OTA publication was performed for this update. Both app repositories have identical shared rules. Do not deploy a stale copy from either repository.

```sh
firebase deploy --only firestore:rules --project flore-damore-offers
eas build --platform android --profile production
```

Local checkout integration test (demo data only):

```sh
firebase emulators:exec --only firestore --project demo-employee-activation --config firebase.test.json 'node tests/emulator/checkout-customer-history.cjs'
```
