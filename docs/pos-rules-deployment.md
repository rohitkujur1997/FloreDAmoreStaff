# POS checkout rules

Orders follow `open → billing → paid`. Staff can add or remove dishes in checkout and can return an unpaid order to Open. Changing dishes in checkout or leaving checkout clears the applied coupon so staff can reapply it to the new total. A previously linked table moves with the order in the same transaction. Owners and managers can cancel an unpaid order from Open or Checkout, which releases any linked table.

Orders saved in older preparation statuses can still be edited, cancelled where authorized, or paid. Staff cannot transition an order into a retired status or access the retired ticket collection under the checked-in rules. Historical documents are preserved. Deploy the app update and Firestore rules together so older app clients are no longer in use when the retired actions are denied.

Run `npm test`, `npm run typecheck`, and `node tests/emulator/billing-flow.cjs` with the local Firestore emulator running on port 8189 for project `demo-bill-customer`. The emulator test covers direct checkout, legacy order compatibility, retired ticket permissions, coupon redemption reads, customer analytics access, checkout edits, and cancellation permissions.
