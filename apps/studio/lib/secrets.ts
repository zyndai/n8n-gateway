// Secrets Studio must read back, sealed with a key of their own (docs/DEVELOPER_PORTAL_PLAN.md, P1.2). Today that is
// one thing: the password of a developer's n8n account, which the portal shows them. AES-256-GCM, a fresh IV per
// seal, and a purpose label mixed into the key, so a value sealed for one use cannot be opened as another.
import { createCipheriv, createDecipheriv, hkdfSync, randomBytes } from 'node:crypto';

const KEY_HEX = /^[0-9a-fA-F]{64}$/;

export class SecretsError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SecretsError';
  }
}

/** True when `STUDIO_SECRETS_KEY` is a usable key (64 hex characters). */
export function validSecretsKey(key: string | undefined): key is string {
  return typeof key === 'string' && KEY_HEX.test(key.trim());
}

function derive(keyHex: string, purpose: string): Buffer {
  if (!validSecretsKey(keyHex)) throw new SecretsError('STUDIO_SECRETS_KEY must be 64 hex characters');
  return Buffer.from(hkdfSync('sha256', Buffer.from(keyHex.trim(), 'hex'), Buffer.alloc(0), `zynd-studio-secret-v1:${purpose}`, 32));
}

/** `iv.tag.ciphertext`, base64url. `purpose` and `aad` (for example the owner's id) must be the same to open it again. */
export function sealSecret(plaintext: string, keyHex: string, purpose: string, aad = ''): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', derive(keyHex, purpose), iv);
  cipher.setAAD(Buffer.from(aad));
  const body = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  return [iv, cipher.getAuthTag(), body].map((b) => b.toString('base64url')).join('.');
}

/** The plaintext, or null when the value was tampered with, sealed for another purpose or owner, or with another key. */
export function openSecret(sealed: string, keyHex: string, purpose: string, aad = ''): string | null {
  const parts = sealed.split('.');
  if (parts.length !== 3) return null;
  try {
    const [iv, tag, body] = parts.map((p) => Buffer.from(p, 'base64url')) as [Buffer, Buffer, Buffer];
    if (iv.length !== 12 || tag.length !== 16) return null;
    const decipher = createDecipheriv('aes-256-gcm', derive(keyHex, purpose), iv);
    decipher.setAAD(Buffer.from(aad));
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(body), decipher.final()]).toString('utf8');
  } catch {
    return null;
  }
}
