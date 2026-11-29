# Store readiness review — 26 September 2026

Status: NOT ready to submit. This is a source/configuration review, not certification of compliance or an inspection of the production backend, store accounts, or signed binaries. Existing local work was preserved. No deployment or submission was performed.

## Release blockers and owner decisions

- Publish a real, publicly accessible HTTPS privacy policy identifying the operating legal entity, privacy contact, data collected, purposes, processors, retention periods, deletion process, and applicable employee/customer rights. Confirm actual backend behavior before publishing. Set EXPO_PUBLIC_PRIVACY_POLICY_URL and EXPO_PUBLIC_SUPPORT_EMAIL in the production build environment. Login and Settings display the links when configured. Run `npm run check:store` with those environment values. Missing configuration is a blocker; conditional links alone do not satisfy policy.
- Complete Google Data safety and Apple App Privacy based on the full app AND server/SDK behavior. Candidate data from source: staff name/email/UID/role, attendance timestamps, branch association, team messages, device push token, order/payment records, coupon redemptions, selected flyer artwork. Inspect customer fields and payment services as well. Do not claim no data collected. Determine which information leaves the device and which is retained. No ad tracking implementation was found; confirm all dependencies/server integrations before declaring no tracking.
- Chat currently sends free text without visible report/block/filter flows. Review Apple's user-generated-content rule 1.2 and Google's UGC policy for this restricted employee audience. Implement appropriate reporting, moderation, objectionable-content controls and user blocking where required, with a staffed support process. Do not submit on the assumption that employee login exempts chat.
- No self-service registration or account deletion was found. Establish how staff Firebase accounts are provisioned (including external flows). Apple requires in-app deletion when account creation is supported; Google requires in-app and web deletion request paths when its account-creation rule applies. Document any qualifying enterprise exception. Even if exempt, provide a real employee data-request process, retention explanation and removal of access/tokens. Signing out is not deletion. Do not delete only the Auth record and orphan business data.
- Give reviewers a working, reusable account and a populated demonstration branch. Provide camera/coupon test instructions and a safe sample coupon; avoid real customer or employee data. Explain restricted staff access, role-specific features and physical café payments. Reviewers must be able to reach the features without an invitation, location restriction, or inaccessible OTP.
- Decide public versus private staff distribution. Review Apple Custom Apps/Unlisted distribution and managed Google Play if appropriate for the intended workforce. Do not change identifiers after creating store records.
- Production Firestore/Storage authorization is unverified: firebase.json references indexes but no rules file. UI permission guards are not server authorization. Audit deployed branch isolation, role escalation, financial mutations, invitation access and chat writes against the actual backend before release.
- Push tokens are stored per member/branch. Verify removal on logout, account disabling and branch reassignment, multiple-device behavior, server recipient authorization and lock-screen privacy before sending staff/customer details. The current source does not demonstrate a complete token lifecycle.

## Build and configuration

- Google new submissions/updates must target Android 16/API 36 from 31 August 2026. Expo 57 documents target/compile SDK 36. Verify the final AAB manifest, not just package.json. [Google target API policy](https://support.google.com/googleplay/android-developer/answer/11926878)
- Apple requires Xcode 26+ and iOS 26 SDK for uploads from 28 April 2026. Expo 57 documents Xcode 26.4+ and iOS deployment minimum 16.4. Confirm the EAS image/build log. [Apple requirements](https://developer.apple.com/news/upcoming-requirements/) · [Expo 57](https://docs.expo.dev/versions/v57.0.0/)
- Validate Android 16 KB native-library compatibility on the signed artifact and a 16 KB emulator/device. Modern Expo does not prove every native dependency is compliant. [Android guidance](https://developer.android.com/guide/practices/page-sizes)
- Inspect the generated iOS privacy manifest, required-reason API declarations and applicable third-party SDK signatures. Do not invent declarations. [Apple SDK requirements](https://developer.apple.com/support/third-party-SDK-requirements/)
- Production EAS profile produces an AAB and uses remote build-number auto-increment. Internal APK profiles are not the Play submission artifact. Confirm signing ownership, APNs/FCM credentials, production Firebase settings and release version history.
- Current encryption declaration is ITSAppUsesNonExemptEncryption=false. Confirm it matches actual encryption use and export-compliance answers; configuration alone is not a legal determination.
- OTA updates must stay compatible with the installed native runtime and store policies. Native permission/plugin changes in this review require a fresh binary, not only an OTA update.
- Review final merged Android permissions. Microphone and broad photo/storage access are blocked; artwork uses the system image picker. Camera usage describes coupon scanning. Verify selecting a photo and scanning on physical devices with permissions denied and granted.
- Confirm notification artwork renders as a white silhouette on transparent background; the configured full app icon may not be suitable as an Android small notification icon.

## Store-console checklist

- Verified developer identity, agreements, tax/banking where applicable, app signing, support URL/email, privacy URL, countries and distribution settings.
- Truthful title, description, category (Business is a plausible fit), age/content questionnaire (include chat), ads declaration, app access instructions and screenshots from the release build. No placeholder screens or misleading feature claims. Review the unused flyer-preview ComingSoon route and exclude unfinished flows from the release experience.
- Physical food/drink payments generally use ordinary payment methods rather than store digital-content billing. Verify the app never sells digital functionality or subscriptions through that same payment path. [Apple review guidelines](https://developer.apple.com/app-store/review/guidelines/)
- New personal Google developer accounts may need 12 opted-in closed testers for 14 continuous days and approval for production access. Check account-specific eligibility. [Google testing requirements](https://support.google.com/googleplay/android-developer/answer/14151465)
- Complete updated Apple age-rating questionnaire and applicable EU trader disclosures. Check country-specific business/privacy obligations with the business owner.
- TestFlight and Play internal/closed testing: cold start, login/reset/logout, denied access, offline/reconnect, branch switching, orders and checkout, duplicate payment prevention, receipt sharing/printing, scanner, photo picker, push, text scaling, screen readers, small phones and Android back gestures. Check no real credentials or PII appear in logs/screenshots.

## Implemented in this review

- Refined shared headers, cream cards, serif display type, café mark, dashboard grouping, selected navigation tabs and responsive login width.
- Login accessibility labels/autofill, safe-area spacing, shared form keyboard behavior, branch error handling and empty state; removed doubled branch safe area.
- Explicit dark appearance to match the implemented UI; matching adaptive-icon background.
- Disabled microphone permission via camera/image-picker plugins and Android blocks; blocked broad media/storage permissions; removed the unnecessary photo-library permission prompt for selecting artwork.
- Android notification channel is created before requesting permission; web push registration is skipped.
- Configurable privacy/support links on login and Settings; local release-contact check and test/typecheck commands.

## Official policy references

[Apple review guidelines](https://developer.apple.com/app-store/review/guidelines/)
[Google review preparation](https://support.google.com/googleplay/android-developer/answer/9859455)
[Google user data policy](https://support.google.com/googleplay/android-developer/answer/10144311)
[Google account deletion](https://support.google.com/googleplay/android-developer/answer/13327111)
[Google developer policy center](https://play.google.com/about/developer-content-policy/)
[Expo camera configuration](https://docs.expo.dev/versions/v57.0.0/sdk/camera/)
[Expo image picker configuration](https://docs.expo.dev/versions/v57.0.0/sdk/imagepicker/)

Store approval also depends on runtime behavior, metadata, distribution and reviewer findings. Recheck the official requirements immediately before submission.

## Validation performed

- `npm run typecheck`: passed.
- Existing catalog-management suite: 9/9 passed.
- `npx expo config --type public`: passed.
- `npx expo export --platform all --output-dir /private/tmp/flore-store-export`: iOS, Android and web exports passed. This compiles JavaScript; it is not a signed native build or device UI test.
- `npm run check:store`: failed as expected because privacy URL and support email have not been supplied.
- Physical-device appearance, signed builds, live backend security, payment behavior and store-console declarations remain unverified.
