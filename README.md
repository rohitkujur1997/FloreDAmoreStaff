# Welcome to your Expo app 👋

This is an [Expo](https://expo.dev) project created with [`create-expo-app`](https://www.npmjs.com/package/create-expo-app).

## Get started

1. Install dependencies

   ```bash
   npm install
   ```

2. Start the app

   ```bash
   npx expo start
   ```

In the output, you'll find options to open the app in a

- [development build](https://docs.expo.dev/develop/development-builds/introduction/)
- [Android emulator](https://docs.expo.dev/workflow/android-studio-emulator/)
- [iOS simulator](https://docs.expo.dev/workflow/ios-simulator/)
- [Expo Go](https://expo.dev/go), a limited sandbox for trying out app development with Expo

You can start developing by editing the files inside the **app** directory. This project uses [file-based routing](https://docs.expo.dev/router/introduction).

## Get a fresh project

When you're ready, run:

```bash
npm run reset-project
```

This command will move the starter code to the **app-example** directory and create a blank **app** directory where you can start developing.

### Other setup steps

- To set up ESLint for linting, run `npx expo lint`, or follow our guide on ["Using ESLint and Prettier"](https://docs.expo.dev/guides/using-eslint/)
- If you'd like to set up unit testing, follow our guide on ["Unit Testing with Jest"](https://docs.expo.dev/develop/unit-testing/)
- Learn more about the TypeScript setup in this template in our guide on ["Using TypeScript"](https://docs.expo.dev/guides/typescript/)

## Learn more

To learn more about developing your project with Expo, look at the following resources:

- [Expo documentation](https://docs.expo.dev/): Learn fundamentals, or go into advanced topics with our [guides](https://docs.expo.dev/guides).
- [Learn Expo tutorial](https://docs.expo.dev/tutorial/introduction/): Follow a step-by-step tutorial where you'll create a project that runs on Android, iOS, and the web.

## Join the community

Join our community of developers creating universal apps.

- [Expo on GitHub](https://github.com/expo/expo): View our open source platform and contribute.
- [Discord community](https://chat.expo.dev): Chat with Expo users and ask questions.




nvm use 22
for building new build 
eas build --platform android --profile production
ios
eas build --platform ios --profile production
increase this each time
"versionCode": 1
"version": "1.5.0"
after build suceed
android
eas submit --platform android --profile production
ios
eas submit --platform ios --profile production

for ota not need to increase versions
for ota

first check 
eas build:list --platform android
eas build:list --platform ios
eas fingerprint:compare --build-id f32afabb-2e42-4673-80dc-9f5c1b3ff508 --environment production
eas fingerprint:compare --build-id f3cbc169-a449-4af4-a5a1-d7e23ed82623 --environment production
if output is like
"✅ Fingerprint ae3b2a246987830c6943542dac0ac2180f78ef70 from ANDROID build matches fingerprint ae3b2a246987830c6943542dac0ac2180f78ef70 from local directory"
we good to do OTA
npm run update:production -- --message "Branch switching and caching"
or
eas update \
  --channel production \
  --environment production \
  --message "read write optimised, Test Branch switching and caching"
## Offline register

Sign in and open the branch online once so the register can save the menu, photos,
tables, and recent orders. During an outage, staff can build orders with the
saved menu, record payments they have received, and print bills with their usual
printer. First-time sign-in, coupon verification, and staff administration
require internet access.

The **Working offline** banner shows orders saved on the device. The app syncs
them when it reconnects in the foreground, including bills for linked customers.
Offline orders have their own receipt number range and keep the original sale
time. If another register changed the same order or table, open **Sync details**
to find the affected bill. The local copy stays available for manager review
while other orders continue to sync.

Build a new native binary for the Expo Network module and deploy the updated
Firestore rules before rolling out offline checkout. The rules allow the
original sale time on a replayed bill while retaining the server timestamp for
the order update.
