# Shared Offers and Coupons

Offers & Coupons is an organization-wide catalog. Selecting a branch changes billing and staff operations, but does not change the promotional catalog.

- **Offer** means a public campaign visible/claimable in the customer app.
- **Coupon** means a private campaign available for printable or personal issuance.
- Validity presets remain available; Custom validity accepts 1–3650 whole days starting immediately.
- Generate Coupons lists only active, currently valid private Coupons. The service and Firestore rules also reject issuing printable/personal coupons from public Offers.

## Personal delivery

Choose **All customers — personal** or **One customer — personal** in Generate Coupons. The latter searches registered active customers by name/email and shows up to 20 matches. All customers means the active registered customer directory at the time it was loaded; refresh before sending to include newer registrations.

Each recipient gets one private coupon for the selected campaign. It appears through the existing `flore-damore-customer` My Coupons subscription. Personal coupons are account-assigned; other customer accounts cannot read them, including by a guessed token. Staff retain access for checkout. The existing customer notification dispatcher now watches the shared catalog regardless of the staff member's selected branch.

Sending runs on the staff device (Spark compatible). Keep the screen open. Progress and errors are shown. A durable delivery record makes retries and concurrent sends skip previously assigned customers, including already redeemed coupons. To intentionally issue another reward to those customers, create a new Coupon campaign.

## Storage and compatibility

The canonical organization catalog remains at `businesses/flore-damore/campaigns` and `businesses/flore-damore/batches` to preserve existing customer-app paths and campaign IDs. New records always use this catalog, from every branch. Coupons remain at `coupons/{token}`, with `businessId: flore-damore`; personal coupons use `source: manual` and the recipient's `customerId`.

A personal assignment atomically creates the coupon and `businesses/flore-damore/campaigns/{campaignId}/deliveries/{customerId}`. No emails or real coupon deliveries are sent by the development/test scripts.

`organizations/flore-damore/staffAccess/{uid}` stores a branch pointer, not a role. After loading a valid staff profile, the app writes this pointer. Rules validate the underlying live membership and active branch for all shared access, so a revoked employee cannot retain permissions from the pointer.

Shared coupons can be redeemed in any active organization branch. Orders, payments and redemption history stay under the actual branch. `redeemedBusinessId` records that branch on the global coupon. Its single redemption counter prevents reuse in another branch. Legacy non-primary business coupons remain valid only in their original business. Customer profiles from the shared app can be linked to bills at registered branches.

## Validation

- `npm run typecheck`
- `npm test`
- `node tests/emulator/shared-coupons.cjs` (local Firestore emulator on 8189, project `demo-employee-activation`, with this repository's rules)
- Existing `tests/emulator/billing-flow.cjs` and `tests/emulator/employee-activation.cjs` regressions.

The coupon integration test covers private-only issuance, recipient queries matching the customer app, forbidden cross-customer reads, concurrent delivery, duplicate retries, staff vs manager privileges, shared customer linking, another branch's checkout/payment, reuse rejection, revoked membership and invalid validity dates.
