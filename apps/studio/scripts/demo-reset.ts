// `npm run demo:reset -w apps/studio -- --priya <handle> --sam <handle>`
// Removes exactly the staged rows `demo:seed` wrote for those accounts. Real notes are never touched.
import { parseArgs } from 'node:util';
import { resetDemo } from '../lib/demo-seed';
import { createStore } from '../lib/store';

const { values } = parseArgs({ options: { priya: { type: 'string' }, sam: { type: 'string' } } });
const file = process.env.STUDIO_DB_PATH?.trim() || './data/studio.db';
if (!values.priya || !values.sam) {
  console.error('Give both accounts: --priya <handle> --sam <handle>');
  process.exit(1);
}
const store = createStore(file, { log: { info: () => {} } });
try {
  const user = (handle: string) => {
    const row = store.db.prepare('SELECT user_id FROM account WHERE handle = ?').get(handle) as { user_id: string } | undefined;
    if (!row) throw new Error(`No account with the username @${handle}`);
    return row.user_id;
  };
  const out = resetDemo(store, {
    priyaUserId: user(values.priya),
    samUserId: user(values.sam),
  });
  console.log(`Removed ${out.notes} staged notes.`);
} catch (err) {
  console.error((err as Error).message);
  process.exitCode = 1;
} finally {
  store.close();
}
