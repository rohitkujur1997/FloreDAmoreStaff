# Customer menu media and manager team access

## Menu media

Open the branch’s Menu and add or edit a dish. **Customer menu highlights** lets a manager mark the dish 🔥 **Popular** and attach a photo, GIF, or video via direct HTTPS links. Popular is set manually. The photo remains the main image, and customers open the animation or video from the dish page. Clearing a media field removes its link.

The fields are stored as `popular`, `imageUrl`, `gifUrl`, and `videoUrl` on `businesses/{businessId}/menuItems/{itemId}`. Use hosted links accessible to customers. The editor does not upload files. Menu entries and categories remain branch-specific.

## Team Members

Managers already have VIEW_MEMBERS, but the screen previously required MANAGE_MEMBERS and the database allowed only owner list access. Both checks are now aligned:

- Owners and managers can view their branch’s members.
- Only owners see and load pending invitations, invite people, edit roles or enable/disable accounts.
- Staff retain access to their own membership document, but cannot list the team.
- Managers cannot view a different branch’s team without membership there.

Manager views no longer request owner-only invitation data, preventing a second permission error after opening the screen. In-flight directory loads are invalidated when leaving/changing the branch.

## Rules and release

The staff `firestore.rules` now includes the customer menu read permissions and optional video field validation already required by the customer app. Manager team reads are also updated in the customer repository’s active `firestore.shared.rules`, so either checked-in version retains this particular fix.

The two repositories have other independent rule changes. These files are not full replacements for each other; review the intended rule source before deployment. No live rules deployment is included in this change. Deploy the updated staff rules before testing manager directory access or saving video URLs on live data. Existing customer access remains read-only.

No additional staff native dependency was added.

## Checks

- `npm run typecheck`
- `npm test` — 29 tests, including media create/edit/remove validation and manager directory loading.
- `firebase emulators:exec --config firebase.test.json --only firestore --project demo-customer-rules 'node --test tests/emulator/team-directory.cjs'` — four integration tests against staff rules, using actual staff services with local Firebase clients.
- The integration suite also passes against the customer shared rules, alongside the customer menu, order and notification rule tests.

The emulator command requires Java 21 or newer. It refuses to run against a live project or a non-local Firestore endpoint.
