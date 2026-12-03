/**
 * REPOSOUL — OAuth Cryptographic Keys & Token Encryption
 *
 * Manages:
 *   1. RS256 JWK keypair for signing & verifying MCP OAuth JWTs (via `jose`).
 *      - Production: reads `OAUTH_SIGNING_PRIVATE_KEY` (JWK JSON or PEM)
 *        or `OAUTH_SIGNING_KEY_REFERENCE` env var.
 *      - Local dev: generates a persistent 2048-bit RSA keypair once and stores
 *        it at `~/.reposoul/oauth-jwk.json` (mode 0600) so tokens survive
 *        server restarts.
 *   2. AES-256-GCM symmetric encryption for storing per-user GitHub OAuth
 *      tokens in `profiles.github_token_encrypted` (never plaintext in DB).
 */

import crypto from 'crypto';
import type * as FsModule from 'fs';
import type * as OsModule from 'os';
import path from 'path';
import {
  exportJWK,
  generateKeyPair,
  importJWK,
  importPKCS8,
  type JWK,
} from 'jose';

declare const __non_webpack_require__: NodeRequire | undefined;

function getRuntimeFs(): typeof FsModule {
  const builtin = (process as unknown as { getBuiltinModule?: (id: string) => unknown }).getBuiltinModule;
  if (typeof builtin === 'function') {
    return builtin('fs') as typeof FsModule;
  }
  return __non_webpack_require__!('fs') as typeof FsModule;
}

function getRuntimeHomeDir(): string {
  const builtin = (process as unknown as { getBuiltinModule?: (id: string) => unknown }).getBuiltinModule;
  const osMod = (typeof builtin === 'function' ? builtin('os') : __non_webpack_require__!('os')) as typeof OsModule;
  return osMod.homedir();
}

export interface SigningKeyBundle {
  privateKey: CryptoKey;
  publicKey:  CryptoKey;
  publicJwk:  JWK;
  kid:        string;
}

let cachedBundle: SigningKeyBundle | null = null;
let pendingLoad:  Promise<SigningKeyBundle> | null = null;

function getLocalJwkPath(): string {
  const baseDir = process.env.REPOSOUL_DATA_DIR || path.resolve(getRuntimeHomeDir(), '.reposoul');
  return path.resolve(baseDir, 'oauth-jwk.json');
}

async function computeKid(publicJwk: JWK): Promise<string> {
  const thumbInput = JSON.stringify({
    e:   publicJwk.e,
    kty: publicJwk.kty,
    n:   publicJwk.n,
  });
  return crypto.createHash('sha256').update(thumbInput).digest('base64url').slice(0, 16);
}

async function loadFromEnv(): Promise<SigningKeyBundle | null> {
  const raw = process.env.OAUTH_SIGNING_PRIVATE_KEY || process.env.OAUTH_SIGNING_KEY_REFERENCE;
  if (!raw) return null;

  const trimmed = raw.trim();
  if (trimmed.startsWith('{')) {
    const jwk = JSON.parse(trimmed) as JWK;
    const privateKey = (await importJWK(jwk, 'RS256')) as CryptoKey;
    const publicJwk: JWK = {
      kty: jwk.kty,
      n:   jwk.n,
      e:   jwk.e,
      alg: 'RS256',
      use: 'sig',
    };
    const kid = jwk.kid || (await computeKid(publicJwk));
    publicJwk.kid = kid;
    const publicKey = (await importJWK(publicJwk, 'RS256')) as CryptoKey;
    return { privateKey, publicKey, publicJwk, kid };
  }

  if (trimmed.includes('BEGIN PRIVATE KEY')) {
    const privateKey = (await importPKCS8(trimmed, 'RS256', { extractable: true })) as CryptoKey;
    const fullJwk = await exportJWK(privateKey);
    const publicJwk: JWK = {
      kty: fullJwk.kty,
      n:   fullJwk.n,
      e:   fullJwk.e,
      alg: 'RS256',
      use: 'sig',
    };
    const kid = await computeKid(publicJwk);
    publicJwk.kid = kid;
    const publicKey = (await importJWK(publicJwk, 'RS256')) as CryptoKey;
    return { privateKey, publicKey, publicJwk, kid };
  }

  return null;
}

async function loadOrCreateLocalKeypair(): Promise<SigningKeyBundle> {
  const fs       = getRuntimeFs();
  const filePath = getLocalJwkPath();
  if (fs.existsSync(filePath)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8')) as {
        privateJwk: JWK;
        publicJwk:  JWK;
        kid:        string;
      };
      const privateKey = (await importJWK(parsed.privateJwk, 'RS256')) as CryptoKey;
      const publicKey  = (await importJWK(parsed.publicJwk, 'RS256')) as CryptoKey;
      return {
        privateKey,
        publicKey,
        publicJwk: parsed.publicJwk,
        kid:       parsed.kid,
      };
    } catch {
      // Fall through and regenerate if local file was corrupted
    }
  }

  const { privateKey, publicKey } = await generateKeyPair('RS256', {
    modulusLength: 2048,
    extractable:   true,
  });
  const privateJwk = await exportJWK(privateKey);
  const publicJwk  = await exportJWK(publicKey);
  const kid        = await computeKid(publicJwk);

  privateJwk.alg = 'RS256';
  privateJwk.use = 'sig';
  privateJwk.kid = kid;
  publicJwk.alg  = 'RS256';
  publicJwk.use  = 'sig';
  publicJwk.kid  = kid;

  try {
    const dir = path.dirname(filePath);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
    fs.writeFileSync(
      filePath,
      JSON.stringify({ privateJwk, publicJwk, kid }, null, 2),
      { mode: 0o600 },
    );
  } catch {
    // Non-fatal in read-only environments (e.g. serverless without env key)
  }

  return { privateKey, publicKey, publicJwk, kid };
}

export async function getSigningKey(): Promise<SigningKeyBundle> {
  if (cachedBundle) return cachedBundle;
  if (!pendingLoad) {
    pendingLoad = (async () => {
      const fromEnv = await loadFromEnv();
      cachedBundle = fromEnv ?? (await loadOrCreateLocalKeypair());
      return cachedBundle;
    })();
  }
  return pendingLoad;
}

export async function getPublicJwks(): Promise<{ keys: JWK[] }> {
  const { publicJwk } = await getSigningKey();
  return { keys: [publicJwk] };
}

// ─── AES-256-GCM encryption re-exports ────────────────────────────────────────
export { encryptSecret, decryptSecret } from './crypto';

/** Test helper: clears cached keypair in unit tests. */
export function _resetSigningKeyCache(): void {
  cachedBundle = null;
  pendingLoad  = null;
}
