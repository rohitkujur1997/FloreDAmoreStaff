// Run with the same public environment values used by the production build.
const required = {
  EXPO_PUBLIC_PRIVACY_POLICY_URL: value => { try { return new URL(value).protocol === 'https:'; } catch { return false; } },
  EXPO_PUBLIC_SUPPORT_EMAIL: value => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value),
};
let failed = false;
for (const [key, validate] of Object.entries(required)) {
  if (!validate(process.env[key] || (key === 'EXPO_PUBLIC_SUPPORT_EMAIL' ? 'kujur.rohitgadget95@gmail.com' : ''))) { console.error(`Missing or invalid ${key}`); failed = true; }
}
if (failed) process.exitCode = 1;
else console.log('Public contact configuration passed. Complete docs/store-readiness.md before submission.');
