# Store release checklist

The `production` EAS profile creates an iOS store archive and an Android App Bundle, and EAS manages the build number. Use it only after the items below are complete.

## Before the first production build

- Set up the Apple Developer and Google Play developer accounts under Flore D'Amore’s legal owner.
- Register `com.floredamore.staff` in App Store Connect and Google Play Console.
- Configure Apple Push Notification service credentials and Android FCM v1 credentials in the Expo project. Push-token registration is included in the app; without these credentials devices cannot receive remote pushes.
- Complete Firebase Authentication email/password settings, reset-password email template, support email, and authorized domains.
- Host a public privacy policy and support page. Add their URLs to both store listings.
- Add a report-message action, user blocking, moderation workflow, and contact details before publishing the branch chat. Apple treats staff chat as user-generated content and requires moderation controls.
- Test a release build on a real iPhone and Android device: sign in, camera scanning, flyer photo selection, branch switch, attendance, chat, and notification permission.

## Store listing and review material

- Provide real device screenshots, app description, category, age rating, support URL, privacy-policy URL, data-safety/privacy answers, and review notes.
- Give Apple App Review a working owner test account and explain that the app is an employee-only café operations tool.
- Ensure Firebase production rules, indexes, and backend services are live during review.

## Build and submit

```sh
eas build --platform all --profile production
eas submit --platform ios --latest
eas submit --platform android --latest
```

After store approval, JavaScript-only fixes can use EAS Update on the `production` channel. Any native change—permissions, Expo plugins, SDK upgrade, notification configuration, app icon, or splash image—requires a new store build.
