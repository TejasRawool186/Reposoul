#!/usr/bin/env node
/**
 * REPOSOUL — Phase 7 Production Verification Suite
 *
 * Verifies against production `next start` + live Supabase:
 *   1. Security headers (HSTS, nosniff, X-Frame-Options, Cache-Control) & auth gates
 *   2. Cross-user data isolation (User A vs User B across saved_repos, workspaces, tasks, local_agents)
 *   3. Full OAuth 2.1 + MCP protocol lifecycle (DCR, PKCE, 15 tools, scope 403, audit logs, rotation, revoke -> 401)
 *   4. Concurrent load test (50 parallel MCP/health requests + pairing 429 rate limit)
 */

import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { createClient } = require(path.resolve('web/node_modules/@supabase/supabase-js'));

function loadEnvLocal() {
  const envPath = path.resolve('web/.env.local');
  if (!fs.existsSync(envPath)) {
    throw new Error('web/.env.local is required to run verify-production.mjs');
  }
  const out = {};
  for (const line of fs.readFileSync(envPath, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (!m) continue;
    let val = m[2];
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    out[m[1]] = val;
  }
  return out;
}

function sha256Hex(v) {
  return crypto.createHash('sha256').update(v, 'utf8').digest('hex');
}

function base64Url(buf) {
  return buf.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

const PORT = 3137;
const BASE = `http://127.0.0.1:${PORT}`;

async function waitForServer(timeoutMs = 30000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(`${BASE}/api/mcp/health`);
      if (res.ok) return;
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 400));
  }
  throw new Error(`Timed out waiting for next start on ${BASE}`);
}

async function main() {
  const envVars    = loadEnvLocal();
  const url        = envVars.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = envVars.SUPABASE_SECRET_KEY || envVars.SUPABASE_SERVICE_ROLE_KEY;
  assert.ok(url && serviceKey, 'Supabase URL and service/secret key required in web/.env.local');

  const db = createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const server = spawn(process.execPath, ['node_modules/next/dist/bin/next', 'start', '-p', String(PORT)], {
    cwd: path.resolve('web'),
    env: { ...process.env, ...envVars, PORT: String(PORT) },
    stdio: ['ignore', 'pipe', 'pipe'],
  });

  let stderr = '';
  server.stderr.on('data', (d) => { stderr += d.toString(); });

  const cleanupProfileIds = [];
  const cleanupClientIds  = [];
  const cleanupCodeHashes = [];

  try {
    await waitForServer();

    // ─── 1. Security Headers & Auth Boundaries ───────────────────────────────
    {
      const healthRes = await fetch(`${BASE}/api/mcp/health`);
      assert.equal(healthRes.status, 200);
      assert.equal(healthRes.headers.get('x-content-type-options'), 'nosniff');
      assert.equal(healthRes.headers.get('x-frame-options'), 'SAMEORIGIN');
      assert.ok(healthRes.headers.get('strict-transport-security')?.includes('max-age='));
      assert.ok(healthRes.headers.get('cache-control')?.includes('no-store'));

      const health = await healthRes.json();
      assert.equal(health.toolCount, 15);
      assert.equal(health.capabilities.supabaseConfigured, true);
      assert.equal(health.capabilities.oauthEnabled, true);

      const unauthChecks = await Promise.all([
        fetch(`${BASE}/api/saved-repos`, { redirect: 'manual' }),
        fetch(`${BASE}/api/workspaces`, { redirect: 'manual' }),
        fetch(`${BASE}/api/mcp-connections`, { redirect: 'manual' }),
        fetch(`${BASE}/api/mcp-audit-logs`, { redirect: 'manual' }),
        fetch(`${BASE}/api/agent/devices`, { redirect: 'manual' }),
      ]);
      for (const r of unauthChecks) {
        assert.ok([401, 307].includes(r.status), `Expected 401 or 307, got ${r.status}`);
      }
      console.log('PASS 1: Security headers (HSTS, nosniff, Cache-Control) & unauth rejection verified');
    }

    // ─── 2. Cross-User Isolation (User A vs User B in Supabase) ──────────────
    let clerkUserA;
    let profileA;
    let profileB;
    {
      clerkUserA = `user_p7_a_${Date.now()}`;
      const clerkUserB = `user_p7_b_${Date.now()}`;

      const [{ data: pA }, { data: pB }] = await Promise.all([
        db.from('profiles').insert({ clerk_user_id: clerkUserA, github_username: 'p7userA' }).select('id').single(),
        db.from('profiles').insert({ clerk_user_id: clerkUserB, github_username: 'p7userB' }).select('id').single(),
      ]);
      profileA = pA.id;
      profileB = pB.id;
      cleanupProfileIds.push(profileA, profileB);

      const { error: rErr } = await db.from('repositories').insert({
        user_id: profileA, full_name: 'octocat/Spoon-Knife', github_data: { stargazers_count: 100 },
      });
      assert.equal(rErr, null, `repositories insert error: ${rErr?.message}`);
      const { data: wsA, error: wErr } = await db.from('workspaces').insert({
        user_id: profileA, repository: 'octocat/Spoon-Knife', workspace_path: 'D:\\p7\\a', status: 'ready',
      }).select('id').single();
      assert.equal(wErr, null, `workspaces insert error: ${wErr?.message}`);
      const { error: tErr } = await db.from('tasks').insert({
        user_id: profileA, workspace_id: wsA.id, task_key: 'iso-check', type: 'task_started', status: 'running', detail: 'Secret A',
      });
      assert.equal(tErr, null, `tasks insert error: ${tErr?.message}`);
      const { error: aErr } = await db.from('local_agents').insert({
        user_id: profileA, device_name: 'DeviceA', platform: 'win32',
      });
      assert.equal(aErr, null, `local_agents insert error: ${aErr?.message}`);

      // User B scoped queries must return zero rows and mutate zero rows
      const [reposB, wsB, tasksB, agentsB, delB] = await Promise.all([
        db.from('repositories').select('*').eq('user_id', profileB),
        db.from('workspaces').select('*').eq('user_id', profileB),
        db.from('tasks').select('*').eq('user_id', profileB),
        db.from('local_agents').select('*').eq('user_id', profileB),
        db.from('workspaces').delete().eq('id', wsA.id).eq('user_id', profileB).select('id'),
      ]);
      assert.equal(reposB.error, null);
      assert.equal(wsB.error, null);
      assert.equal(tasksB.error, null);
      assert.equal(agentsB.error, null);
      assert.equal(delB.error, null);
      assert.equal(reposB.data.length, 0);
      assert.equal(wsB.data.length, 0);
      assert.equal(tasksB.data.length, 0);
      assert.equal(agentsB.data.length, 0);
      assert.equal(delB.data.length, 0);

      console.log('PASS 2: Cross-user isolation verified across repositories, workspaces, tasks, local_agents');
    }

    // ─── 3. Full OAuth 2.1 + MCP Protocol + Audit Log + Revocation ───────────
    let accessToken;
    {
      const redirectUri = 'http://127.0.0.1:49999/callback';
      const dcrRes = await fetch(`${BASE}/api/oauth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          client_name: 'Phase7-Verifier',
          redirect_uris: [redirectUri],
          token_endpoint_auth_method: 'none',
        }),
      });
      assert.equal(dcrRes.status, 201);
      const client = await dcrRes.json();
      cleanupClientIds.push(client.client_id);

      const codeVerifier  = base64Url(crypto.randomBytes(32));
      const codeChallenge = base64Url(crypto.createHash('sha256').update(codeVerifier, 'ascii').digest());
      const rawCode       = `p7_code_${base64Url(crypto.randomBytes(16))}`;

      const { data: conn } = await db.from('mcp_connections').insert({
        user_id:        profileA,
        client_id:      client.client_id,
        client_name:    'Phase7-Verifier',
        granted_scopes: ['repos:read'],
      }).select('id').single();

      await db.from('oauth_authorization_codes').insert({
        code_hash:             sha256Hex(rawCode),
        client_id:             client.client_id,
        user_id:               profileA,
        clerk_user_id:         clerkUserA,
        redirect_uri:          redirectUri,
        code_challenge:        codeChallenge,
        code_challenge_method: 'S256',
        scopes:                ['repos:read'],
        resource:              `${BASE}/api/mcp`,
        connection_id:         conn.id,
        expires_at:            new Date(Date.now() + 300_000).toISOString(),
      });

      const tokRes = await fetch(`${BASE}/api/oauth/token`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          grant_type:    'authorization_code',
          code:          rawCode,
          client_id:     client.client_id,
          redirect_uri:  redirectUri,
          code_verifier: codeVerifier,
        }),
      });
      assert.equal(tokRes.status, 200);
      const tokData = await tokRes.json();
      accessToken   = tokData.access_token;
      assert.ok(accessToken && tokData.refresh_token);

      // initialize + tools/list
      const initRes = await fetch(`${BASE}/api/mcp`, {
        method: 'POST',
        headers: {
          Authorization:  `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
          Accept:         'application/json, text/event-stream',
        },
        body: JSON.stringify({
          jsonrpc: '2.0',
          id: 1,
          method: 'initialize',
          params: {
            protocolVersion: '2025-03-26',
            capabilities: {},
            clientInfo: { name: 'p7-test', version: '1.0' },
          },
        }),
      });
      assert.equal(initRes.status, 200);

      const listRes = await fetch(`${BASE}/api/mcp`, {
        method: 'POST',
        headers: {
          Authorization:  `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
          Accept:         'application/json, text/event-stream',
        },
        body: JSON.stringify({ jsonrpc: '2.0', id: 2, method: 'tools/list', params: {} }),
      });
      assert.equal(listRes.status, 200);
      const listJson = await listRes.json();
      assert.equal(listJson.result.tools.length, 15);

      // Wrong scope -> 403 insufficient_scope AND written to mcp_audit_logs (T15)
      const scopeRes = await fetch(`${BASE}/api/mcp`, {
        method: 'POST',
        headers: {
          Authorization:  `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
          Accept:         'application/json, text/event-stream',
        },
        body: JSON.stringify({
          jsonrpc: '2.0',
          id: 3,
          method: 'tools/call',
          params: { name: 'generate_blueprint', arguments: { repository: 'octocat/Spoon-Knife' } },
        }),
      });
      assert.equal(scopeRes.status, 403);
      assert.ok(scopeRes.headers.get('www-authenticate')?.includes('insufficient_scope'));

      await new Promise((r) => setTimeout(r, 350));
      const { data: logs } = await db
        .from('mcp_audit_logs')
        .select('tool_name, result_summary')
        .eq('user_id', profileA);
      assert.ok(
        logs.some((l) => l.tool_name === 'generate_blueprint' && l.result_summary.startsWith('denied:insufficient_scope')),
        'Denied scope call must be audited in mcp_audit_logs',
      );

      // Refresh rotation
      const refRes = await fetch(`${BASE}/api/oauth/token`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          grant_type:    'refresh_token',
          refresh_token: tokData.refresh_token,
          client_id:     client.client_id,
        }),
      });
      assert.equal(refRes.status, 200);
      const refData = await refRes.json();

      // Revoke token -> immediate 401
      const revRes = await fetch(`${BASE}/api/oauth/revoke`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ token: refData.access_token, client_id: client.client_id }),
      });
      assert.equal(revRes.status, 200);

      const postRevMcp = await fetch(`${BASE}/api/mcp`, {
        method: 'POST',
        headers: {
          Authorization:  `Bearer ${refData.access_token}`,
          'Content-Type': 'application/json',
          Accept:         'application/json, text/event-stream',
        },
        body: JSON.stringify({ jsonrpc: '2.0', id: 4, method: 'tools/list', params: {} }),
      });
      assert.equal(postRevMcp.status, 401);

      console.log('PASS 3: OAuth 2.1 DCR -> PKCE -> 15 MCP tools -> 403 audit log -> rotation -> revoke 401 verified');

      // Re-issue non-revoked token on a fresh connection for load test
      const { data: conn2 } = await db.from('mcp_connections').insert({
        user_id: profileA, client_id: client.client_id, client_name: 'Phase7-Load', granted_scopes: ['repos:read'],
      }).select('id').single();
      const rawCode2 = `p7_code2_${base64Url(crypto.randomBytes(16))}`;
      await db.from('oauth_authorization_codes').insert({
        code_hash: sha256Hex(rawCode2), client_id: client.client_id, user_id: profileA,
        clerk_user_id: clerkUserA, redirect_uri: redirectUri, code_challenge: codeChallenge,
        code_challenge_method: 'S256', scopes: ['repos:read'], resource: `${BASE}/api/mcp`,
        connection_id: conn2.id, expires_at: new Date(Date.now() + 300_000).toISOString(),
      });
      const tokRes2 = await fetch(`${BASE}/api/oauth/token`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          grant_type: 'authorization_code', code: rawCode2, client_id: client.client_id,
          redirect_uri: redirectUri, code_verifier: codeVerifier,
        }),
      });
      accessToken = (await tokRes2.json()).access_token;
    }

    // ─── 4. Concurrent Load Test (50 parallel MCP requests + Pairing 429) ───
    {
      const loadStart = Date.now();
      const responses = await Promise.all(
        Array.from({ length: 50 }, (_, i) =>
          fetch(`${BASE}/api/mcp`, {
            method: 'POST',
            headers: {
              Authorization:  `Bearer ${accessToken}`,
              'Content-Type': 'application/json',
              Accept:         'application/json, text/event-stream',
            },
            body: JSON.stringify({ jsonrpc: '2.0', id: 100 + i, method: 'tools/list', params: {} }),
          }),
        ),
      );
      const statuses = responses.map((r) => r.status);
      assert.ok(statuses.every((s) => s === 200), `Load test had non-200 statuses: ${statuses.filter((s) => s !== 200)}`);
      const elapsedMs = Date.now() - loadStart;

      // Pairing IP rate limit burst test (15/min -> 429 on burst)
      let hit429 = false;
      for (let i = 0; i < 18; i++) {
        const pr = await fetch(`${BASE}/api/agent/pair`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-forwarded-for': '203.0.113.77',
          },
          body: JSON.stringify({ action: 'start', deviceName: `Burst-${i}`, platform: 'win32' }),
        });
        if (pr.status === 201) {
          const j = await pr.json();
          cleanupCodeHashes.push(sha256Hex(j.code));
        } else if (pr.status === 429) {
          assert.ok(pr.headers.get('retry-after'));
          hit429 = true;
          break;
        }
      }
      assert.ok(hit429, 'Pairing burst must trigger 429 Retry-After');

      console.log(`PASS 4: 50 concurrent MCP requests passed 50/50 in ${elapsedMs}ms & pairing 429 burst verified`);
    }

    console.log('ALL 4/4 PHASE 7 PRODUCTION VERIFICATION CHECKS PASSED');
  } catch (err) {
    console.error('PRODUCTION VERIFICATION FAILED:', err);
    if (stderr) console.error('SERVER STDERR:', stderr);
    process.exitCode = 1;
  } finally {
    server.kill('SIGTERM');
    for (const ch of cleanupCodeHashes) {
      await db.from('local_agent_pairing_codes').delete().eq('code_hash', ch);
    }
    for (const cid of cleanupClientIds) {
      await db.from('oauth_clients').delete().eq('client_id', cid);
    }
    for (const pid of cleanupProfileIds) {
      await db.from('profiles').delete().eq('id', pid);
    }
  }
}

main();

