# Café appearance and catalog deletion

The shared palette lives in `src/constants/appearance.ts`. Screens, navigation,
forms and loading states use the original deep green surfaces, cream text and gold accents.
Platform serif headings and the café mark carry the Italian café identity.
Operational status colors remain distinct.

Owners and managers can use **Delete table** on the Tables screen, **Delete dish**
on each menu dish, and **Delete category** for the selected menu category.
Each action asks for confirmation and reports errors without dismissing the dialog.

Deletion archives records using the existing `active` flag. Dish deletion also
sets `available` to false. Historical order and receipt data is preserved.
The existing Firestore owner/manager update rules authorize these writes; no
hard-delete permission or rule deployment is required.

Tables must be available and have no active order. A transaction rechecks those
conditions before archiving, and new orders reject archived tables. Categories
must have no active dishes, including temporarily unavailable dishes. Move or
delete those dishes first. Menu changes clear the session cache before reloading.

Validation: `npm run typecheck`, `npm test`, and
`npx expo export --platform web --output-dir /tmp/flore-cafe-web`.
