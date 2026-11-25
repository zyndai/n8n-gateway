// `npm run metrics -w apps/studio`: prints the guided funnel from Studio's own database, read-only.
import { DatabaseSync } from 'node:sqlite';
import { existsSync } from 'node:fs';
import { computeFunnel, formatFunnel } from '../lib/store/metrics';

const file = process.env.STUDIO_DB_PATH?.trim() || './data/studio.db';
if (!existsSync(file)) {
  console.error(`No Studio database at ${file}. Set STUDIO_DB_PATH, or run Studio first.`);
  process.exit(1);
}
const db = new DatabaseSync(file, { readOnly: true });
console.log(formatFunnel(computeFunnel(db)));
db.close();
