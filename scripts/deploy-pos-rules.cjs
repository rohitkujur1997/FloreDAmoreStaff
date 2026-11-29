const fs = require("node:fs");

const firebaseTools = "/Users/rk/.nvm/versions/node/v24.11.0/lib/node_modules/firebase-tools/lib/";
const auth = require(`${firebaseTools}auth`);
const rules = require(`${firebaseTools}gcp/rules`);
const { requireAuth } = require(`${firebaseTools}requireAuth`);

const project = "flore-damore-offers";
const source = "/tmp/flore-live-firestore.rules";

async function deploy() {
  const account = auth.getGlobalDefaultAccount();

  if (!account) {
    throw new Error("Firebase login is required before rules can be deployed.");
  }

  const options = { project };
  auth.setActiveAccount(options, account);
  await requireAuth(options);

  const rulesetName = await rules.createRuleset(
    project,
    [{ name: "firestore.rules", content: fs.readFileSync(source, "utf8") }]
  );

  await rules.updateRelease(
    project,
    rulesetName,
    "cloud.firestore"
  );

  process.stdout.write(`Deployed ${rulesetName}\n`);
}

deploy().catch((error) => {
  process.stderr.write(`${error.message}\n`);
  process.exitCode = 1;
});
