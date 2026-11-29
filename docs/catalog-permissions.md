# Table and menu management

Verified against the deployed rules in `flore-damore-offers`, database `(default)` (Standard edition), on September 26, 2026. No live rules or documents were changed for this feature.

The deployed `isOwnerOrManager(businessId)` helper requires an authenticated user with an active member document at `businesses/{businessId}/members/{uid}`, a matching business ID, and role `owner` or `manager`.

| Collection | Management access | Fields used by the app |
| --- | --- | --- |
| `businesses/{businessId}/tables` | Owner or manager can create and edit configuration | Name, positive integer number, positive integer capacity; editing preserves status and activeOrderId |
| `businesses/{businessId}/menuCategories` | Owner or manager can create and edit | New category name, integer sortOrder, active flag, timestamps |
| `businesses/{businessId}/menuItems` | Owner or manager can create and edit | Dish details, category, price, tax, stock, favourite, availability |

New menu items must have `active: true` and `available: true` under the current rules. Availability can be changed from Edit after creation. Item updates preserve document identity, business ID and creation timestamp. Older items receive tax/stock defaults from the existing reader when opened for editing.

Regular staff retain read and operational access. The table configuration editor does not use the separate staff rule that allows occupancy transitions tied to orders.

## Verification

Run `node --test tests/catalog-management.test.cjs` and `npx tsc --noEmit`.

On a development account, check:

1. Owner and manager: Tables → Add table, then Edit table. Verify the list refreshes and editing never opens an order.
2. Owner and manager: Menu → Add category → Add dish → Edit. Verify category, price, tax, stock and availability persist.
3. Staff: no Add/Edit controls; existing menu reads and table operations remain accessible.
4. Invalid inputs or denied writes: the editor stays open and shows an error without losing input.

The automated service tests mock the Firestore boundary; they do not write to production or replace end-to-end testing with signed-in roles.
