# Employee invitations on Spark

Saving an invitation creates `businesses/{businessId}/invitations/{invitationId}` in Firestore. It does not create a Firebase Authentication user. The selected flow keeps the Spark plan: the employee creates or signs into their account in the app, verifies their email, and activates their branch access.

## Owner steps

1. Open Café Employees and invite the employee using their exact email, name, and role.
2. Find the record under **Pending invitations** and use **Share activation instructions**. Sharing opens the device share sheet; the owner chooses how to deliver it. No invitation email is automatically sent.
3. After the employee activates, refresh the list. Their profile appears in the employee list and the invitation is no longer pending.

Pending invitations can be cancelled. Cancellation does not delete the Authentication account, which may also be used by the customer app or another branch. New invitations use an email-derived document ID to prevent duplicate concurrent creation. Existing random-ID invitations continue to work; when legacy duplicates exist, activation selects the newest pending invitation in the branch. Owners can cancel unwanted older invitations.

## Employee steps

1. Open the staff app and tap **Invited employee? Activate your account** on the sign-in screen.
2. For a new account, enter the invited email and choose a password. The account appears in **Firebase Authentication → Users** at this point.
3. Open the verification email from Firebase, follow its link, then return to the app and tap **I verified my email — activate access**.
4. Activation atomically creates `businesses/{businessId}/members/{uid}` and changes the invitation to `accepted`, recording `acceptedBy` and `acceptedAt`.

For an existing account, sign in with the same email. **Set up / reset password** supports existing Google accounts that need password sign-in in the staff app; it keeps their existing UID. After following the reset link, sign in and verify email if prompted. Do not create a second account with another email: the invitation is tied to the invited address.

Firebase's hosted verification/password-reset pages are used, so this flow does not depend on Dynamic Links or a custom email backend. See [Firebase account management](https://firebase.google.com/docs/auth/web/manage-users).

## Access and deployment

Email/password sign-in and account creation were confirmed enabled in production. The invitation rules were deployed on 2026-09-27 after validation. No Cloud Functions or Blaze upgrade were added.

The rules are a prototype validated for this flow. A recipient must have a verified matching email, can create only their own UID's membership, and must keep the exact role/name/branch/creator from the invitation. Member creation and invitation acceptance must occur in the same transaction. Cancelled or already-used invitations cannot grant new access. Creating an Authentication account alone does not grant staff access. Existing active memberships retain their existing login behavior.

The app must be reloaded or rebuilt/updated to expose the new activation screen and pending-invitation controls. Existing pending invitations do not need to be recreated.

## Verification

- `npm run typecheck`
- `npm test`
- Firebase rules dry run
- Local Auth + Firestore integration test: `node tests/emulator/employee-activation.cjs`

For the integration test, start Authentication on port `9099` and Firestore on `8189`, using project `demo-employee-activation` and the checked-in rules. The script resets only that local demo project's fixtures. It tests signup, verification email, atomic activation, duplicate prevention, owner pending-list/cancellation/re-invitation, branch discovery, rejection of unverified/wrong-email/forged-role requests, and password setup for an existing Google account while preserving its UID. No production test users or real emails are created by this test.
