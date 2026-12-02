// Gateway-owned tables (LLD > Database Schema). This is the only file drizzle-kit reads.
// `developerKey` is imported for foreign keys but deliberately not re-exported, so it never
// lands in a Gateway migration.
import { randomUUID } from 'node:crypto';
import { sql } from 'drizzle-orm';
import {
  date,
  foreignKey,
  index,
  integer,
  jsonb,
  numeric,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core';
import { developerKey } from './dashboard.js';

const id = () =>
  text('id')
    .primaryKey()
    .$defaultFn(() => randomUUID());
const ts = (name: string) => timestamp(name, { precision: 3 });
const createdAt = () => ts('createdAt').notNull().defaultNow();
const updatedAt = () =>
  ts('updatedAt')
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date());
const usd = (name: string) => numeric(name, { precision: 18, scale: 6 });

export const listingStatus = pgEnum('N8nListingStatus', [
  'DRAFT',
  'REGISTERING',
  'ACTIVE',
  'INACTIVE',
  'ERROR',
]);
export const taskDirection = pgEnum('N8nTaskDirection', ['INBOUND', 'OUTBOUND']);
export const taskStatus = pgEnum('N8nTaskStatus', [
  'PENDING',
  'PROCESSING',
  'COMPLETED',
  'FAILED',
  'TIMEOUT',
  'CANCELED', // G6: tasks/cancel
]);
// G8: STOPPED is a deliberate stop(), distinct from FAILED.
export const heartbeatStatus = pgEnum('N8nHeartbeatStatus', [
  'CONNECTING',
  'ACTIVE',
  'RECONNECTING',
  'FAILED',
  'STOPPED',
]);

export const n8nApiKey = pgTable(
  'n8n_api_key',
  {
    id: id(),
    developerId: text('developerId')
      .notNull()
      .references(() => developerKey.developerId),
    name: text('name').notNull(),
    keyHash: text('keyHash').notNull(), // SHA-256 of the plaintext key
    keyPrefix: text('keyPrefix').notNull(), // first 8 chars, for display
    permissions: text('permissions')
      .array()
      .notNull()
      .default(sql`ARRAY['search', 'call', 'complete']::text[]`),
    spendCapUsd: usd('spendCapUsd'),
    spentUsd: usd('spentUsd').notNull().default('0'),
    expiresAt: ts('expiresAt'),
    lastUsedAt: ts('lastUsedAt'),
    revokedAt: ts('revokedAt'),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [uniqueIndex('n8n_api_key_keyHash_key').on(t.keyHash), index('n8n_api_key_developerId_idx').on(t.developerId)],
);

export const n8nListing = pgTable(
  'n8n_listing',
  {
    id: id(),
    developerId: text('developerId')
      .notNull()
      .references(() => developerKey.developerId),
    name: text('name').notNull(),
    summary: text('summary').notNull(),
    category: text('category').notNull(),
    tags: text('tags').array().notNull(),
    entityId: text('entityId'), // AgentDNS entity id, set after registration
    // G13: allocated from n8nDerivationCounter; monotonic, never reused.
    derivedKeyIndex: integer('derivedKeyIndex').notNull(),
    webhookUrl: text('webhookUrl'),
    // G1: the Gateway replays the secret in plaintext, so it is stored encrypted (AES-256-GCM), not hashed.
    webhookSecretEnc: text('webhookSecretEnc'),
    workflowId: text('workflowId'),
    // G17: per-listing price of one inbound call. Null = use the Gateway default (X402_INBOUND_PRICE_USD); 0 = free.
    priceUsd: usd('priceUsd'),
    status: listingStatus('status').notNull().default('DRAFT'),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    uniqueIndex('n8n_listing_entityId_key').on(t.entityId),
    uniqueIndex('n8n_listing_developerId_derivedKeyIndex_key').on(t.developerId, t.derivedKeyIndex),
    index('n8n_listing_developerId_idx').on(t.developerId),
    index('n8n_listing_status_idx').on(t.status),
  ],
);

export const n8nTask = pgTable(
  'n8n_task',
  {
    id: id(),
    // G3: outbound tasks are signed with the developer's master key and may have no listing.
    developerId: text('developerId')
      .notNull()
      .references(() => developerKey.developerId),
    listingId: text('listingId').references(() => n8nListing.id, { onDelete: 'set null' }),
    apiKeyId: text('apiKeyId').references(() => n8nApiKey.id, { onDelete: 'set null' }), // outbound only
    callerId: text('callerId'), // entity id of the calling agent (inbound)
    direction: taskDirection('direction').notNull(),
    input: jsonb('input').notNull(),
    output: jsonb('output'),
    status: taskStatus('status').notNull().default('PENDING'),
    paymentTxn: text('paymentTxn'),
    paymentUsd: usd('paymentUsd'),
    // M2.20: the verified x402 proof (AES-256-GCM) while the payment is unsettled, so a crash between
    // COMPLETED and settle can be recovered. Cleared once settled or released. `paymentLeaseAt` marks
    // a settle in progress so exactly one process submits it.
    paymentProofEnc: text('paymentProofEnc'),
    paymentLeaseAt: ts('paymentLeaseAt'),
    error: text('error'),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index('n8n_task_developerId_createdAt_idx').on(t.developerId, t.createdAt),
    index('n8n_task_listingId_createdAt_idx').on(t.listingId, t.createdAt),
    index('n8n_task_status_idx').on(t.status),
  ],
);

export const n8nHeartbeat = pgTable(
  'n8n_heartbeat',
  {
    id: id(),
    listingId: text('listingId')
      .notNull()
      .references(() => n8nListing.id, { onDelete: 'cascade' }),
    status: heartbeatStatus('status').notNull().default('CONNECTING'),
    lastBeatAt: ts('lastBeatAt'),
    failCount: integer('failCount').notNull().default(0),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [uniqueIndex('n8n_heartbeat_listingId_key').on(t.listingId)],
);

// G13: per-developer allocator for derivedKeyIndex. Increment atomically
// (INSERT ... ON CONFLICT DO UPDATE SET nextIndex = nextIndex + 1 RETURNING) so concurrent
// creates never share an index, and deleting a listing never frees one.
export const n8nDerivationCounter = pgTable(
  'n8n_derivation_counter',
  {
    developerId: text('developerId').primaryKey(),
    nextIndex: integer('nextIndex').notNull().default(0),
    updatedAt: updatedAt(),
  },
  (t) => [
    // Explicit name: the generated one exceeds Postgres' 63-character identifier limit.
    foreignKey({
      name: 'n8n_derivation_counter_developerId_fk',
      columns: [t.developerId],
      foreignColumns: [developerKey.developerId],
    }),
  ],
);

// G5: replay-protection store for x-zynd-auth nonces. The primary key makes "seen before" an
// atomic insert; rows past expiresAt are purged periodically.
export const n8nNonce = pgTable(
  'n8n_nonce',
  {
    nonce: text('nonce').primaryKey(),
    expiresAt: ts('expiresAt').notNull(),
    createdAt: createdAt(),
  },
  (t) => [index('n8n_nonce_expiresAt_idx').on(t.expiresAt)],
);

// Agent wallets: one EVM wallet per listing, created with the listing. The Gateway owns the private
// key (AES-256-GCM under PKI_ENCRYPTION_KEY, the same vault as every other secret); `address` is a
// plain copy so the dashboard can read it straight from this table without the master key. The key
// is the one the payment path already derives from the listing seed, so payTo and the agent card
// keep the same address. ON DELETE SET NULL: deleting a listing never destroys a key that may still
// hold funds (G21).
export const n8nAgentWallet = pgTable(
  'n8n_agent_wallet',
  {
    id: id(),
    listingId: text('listingId').references(() => n8nListing.id, { onDelete: 'set null' }),
    developerId: text('developerId')
      .notNull()
      .references(() => developerKey.developerId),
    derivedKeyIndex: integer('derivedKeyIndex').notNull(),
    address: text('address').notNull(), // EIP-55
    privateKeyEnc: text('privateKeyEnc').notNull(), // base64(iv || tag || ciphertext) of the 0x-hex secp256k1 key
    createdAt: createdAt(),
  },
  (t) => [
    uniqueIndex('n8n_agent_wallet_listingId_key').on(t.listingId),
    uniqueIndex('n8n_agent_wallet_developerId_derivedKeyIndex_key').on(t.developerId, t.derivedKeyIndex),
    uniqueIndex('n8n_agent_wallet_address_key').on(t.address),
    index('n8n_agent_wallet_developerId_idx').on(t.developerId),
  ],
);

// Requests per API key per UTC day (the developer portal's Usage page). One row per key and day, counted in memory and
// written in batches (ApiKeyUsage), never one write per request. Deleting a key deletes its counts.
export const n8nApiKeyUsage = pgTable(
  'n8n_api_key_usage',
  {
    keyId: text('keyId')
      .notNull()
      .references(() => n8nApiKey.id, { onDelete: 'cascade' }),
    day: date('day', { mode: 'string' }).notNull(),
    requests: integer('requests').notNull().default(0),
    /** Answers with a 4xx or 5xx other than 429. */
    errors: integer('errors').notNull().default(0),
    /** Answers with 429 RATE_LIMITED. */
    rateLimited: integer('rateLimited').notNull().default(0),
  },
  (t) => [primaryKey({ columns: [t.keyId, t.day] })],
);
