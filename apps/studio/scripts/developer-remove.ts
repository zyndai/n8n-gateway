// `npm run developer:remove -w apps/studio -- --handle <username>` (or --email <email>)
// Takes a developer off n8n (docs/DEVELOPER_PORTAL_PLAN.md, P1.8): deletes their n8n account WITH its workflows and credentials,
// revokes the Gateway key behind their n8n credential, and forgets Studio's row, so the portal sets a fresh account up on their
// next visit. An n8n account Studio did not create is never deleted. Use `--dry-run` to see what would happen.
// Needs the same settings as Studio (N8N_API_URL, N8N_API_KEY, GATEWAY_URL, SESSION_JWT_SECRET, STUDIO_SERVICE_TOKEN, …).
import { parseArgs } from "node:util";
import { removeDeveloperN8n } from "../lib/developer-setup";
import { studioEnv } from "../lib/env";
import { createGatewayClient } from "../lib/gateway/client";
import { createN8nAccounts } from "../lib/n8n/accounts";
import { createStore } from "../lib/store";

const { values } = parseArgs({
  options: {
    handle: { type: "string" },
    email: { type: "string" },
    "dry-run": { type: "boolean" },
  },
});
if (!values.handle === !values.email) {
  console.error("Give exactly one of --handle <username> or --email <email>.");
  process.exit(1);
}
const file = process.env.STUDIO_DB_PATH?.trim() || "./data/studio.db";
async function main(): Promise<void> {
  const store = createStore(file, { log: { info: () => {} } });
  try {
    const row = values.handle
      ? (store.db
          .prepare(
            "SELECT a.user_id AS uid, a.developer_id AS did, a.handle AS handle, a.display_name AS name FROM account a WHERE a.handle = ?",
          )
          .get(values.handle) as
          | { uid: string; did: string; handle: string; name: string }
          | undefined)
      : (store.db
          .prepare(
            "SELECT a.user_id AS uid, a.developer_id AS did, a.handle AS handle, a.display_name AS name FROM account a JOIN developer_n8n d ON d.user_id = a.user_id WHERE d.email = ?",
          )
          .get((values.email as string).trim().toLowerCase()) as
          | { uid: string; did: string; handle: string; name: string }
          | undefined);
    if (!row) throw new Error("No such developer account.");
    const n8nRow = store.developerN8n.get(row.uid);
    if (!n8nRow)
      throw new Error(
        `@${row.handle} has no n8n account set up by Studio: nothing to remove.`,
      );
    console.log(
      `@${row.handle}: n8n state "${n8nRow.state}"${n8nRow.state === "linked_external" ? " (an account Studio did not create: it will not be deleted from n8n)" : ", its n8n account and everything in it will be deleted"}.`,
    );
    if (values["dry-run"]) {
      console.log("Dry run: nothing changed.");
    } else {
      const env = studioEnv();
      const gateway = createGatewayClient({
        baseUrl: env.gatewayUrl,
        sessionSecret: env.sessionJwtSecret,
        serviceToken: env.serviceToken,
      });
      await removeDeveloperN8n(
        {
          store,
          gateway,
          n8n: createN8nAccounts({
            baseUrl: env.n8nApiUrl,
            apiKey: env.n8nApiKey,
          }),
        },
        {
          uid: row.uid,
          did: row.did,
          handle: row.handle,
          name: row.name ?? row.handle,
          email: n8nRow.email,
        },
      );
      console.log(
        "Removed. They get a fresh n8n account the next time they open the portal.",
      );
    }
  } finally {
    store.close();
  }
}

main().catch((err: unknown) => {
  console.error((err as Error).message);
  process.exitCode = 1;
});
