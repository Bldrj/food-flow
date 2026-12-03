// Executes the route against mocks only. Never reads .env or calls a real reset RPC.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
function compile(path, dependencies, env = {}) {
  const compiledModule = { exports: {} };
  const { outputText } = ts.transpileModule(fs.readFileSync(path, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  });
  vm.runInNewContext(outputText, {
    module: compiledModule, exports: compiledModule.exports, process: { env },
    require(name) {
      if (Object.hasOwn(dependencies, name)) return dependencies[name];
      throw new Error(`Unexpected dependency: ${name}`);
    },
  }, { filename: path });
  return compiledModule.exports;
}
const auth = compile('src/lib/auth.ts', {});
const manager = { id: 'manager-id', name: 'Manager', email: 'manager@example.invalid', role: 'manager', station: null, is_active: true };
function fixture({ profile = manager, signedIn = true, profileError = null, configured = true, rpcError = null } = {}) {
  const calls = { admin: 0, rpc: [] };
  const client = {
    auth: { async getUser() { return { data: { user: signedIn ? { id: manager.id } : null } }; } },
    from() { return { select() { return { eq() { return { async maybeSingle() { return { data: profile, error: profileError }; } }; } }; } }; },
  };
  const route = compile('src/app/api/admin/reset/route.ts', {
    'next/server': require('next/server'),
    '@/lib/supabase/server': { async createClient() { return client; } },
    '@/lib/auth': auth,
    '@supabase/supabase-js': { createClient() {
      calls.admin++;
      return { async rpc(name, args) { calls.rpc.push({ name, args }); return { error: rpcError }; } };
    } },
  }, { NEXT_PUBLIC_SUPABASE_URL: 'https://test.invalid', ...(configured ? { SUPABASE_SERVICE_ROLE_KEY: 'test-only-key' } : {}) });
  return { route, calls };
}
function request(body = { kind: 'orders', confirmed: true }, origin = 'https://app.invalid', malformed = false) {
  return { nextUrl: { origin: 'https://app.invalid' }, headers: new Headers(origin ? { origin } : {}), async json() {
    if (malformed) throw new SyntaxError('Invalid JSON');
    return body;
  } };
}
for (const [name, options, input, status] of [
  ['anonymous', { signedIn: false }, request(), 401],
  ...auth.STATIONS.map(station => [`${station} employee`, { profile: { ...manager, role: 'station', station } }, request(), 403]),
  ['storekeeper', { profile: { ...manager, role: 'storekeeper' } }, request(), 403],
  ['disabled manager', { profile: { ...manager, is_active: false } }, request(), 403],
  ['missing profile', { profile: null }, request(), 403],
  ['profile lookup failure', { profileError: { message: 'test' } }, request(), 503],
  ['cross-origin', {}, request(undefined, 'https://other.invalid'), 403],
  ['missing origin', {}, request(undefined, null), 403],
  ['invalid JSON', {}, request(undefined, undefined, true), 400],
  ['missing confirmation', {}, request({ kind: 'all' }), 400],
  ['declined confirmation', {}, request({ kind: 'all', confirmed: false }), 400],
  ['non-boolean confirmation', {}, request({ kind: 'all', confirmed: 'true' }), 400],
  ['unknown scope', {}, request({ kind: 'dev_reset_all', confirmed: true }), 400],
  ['null body', {}, request(null), 400],
  ['missing server configuration', { configured: false }, request(), 503],
]) {
  const f = fixture(options);
  assert.equal((await f.route.POST(input)).status, status, name);
  assert.equal(f.calls.admin, 0, name);
  assert.equal(f.calls.rpc.length, 0, name);
  console.log(`PASS: ${name} cannot invoke reset`);
}
for (const [kind, expected] of [['orders', 'dev_reset_orders'], ['all', 'dev_reset_all']]) {
  const f = fixture();
  const response = await f.route.POST(request({ kind, confirmed: true }));
  assert.equal(response.status, 200);
  assert.deepEqual(JSON.parse(JSON.stringify(f.calls.rpc)), [{ name: expected, args: { p_confirm: 'RESET' } }]);
  assert.equal(response.headers.get('Cache-Control'), 'private, no-store');
  console.log(`PASS: confirmed active manager invokes only ${expected} once (mock)`);
}
{
  const f = fixture({ rpcError: { message: 'sensitive database details' } });
  const response = await f.route.POST(request());
  assert.equal(response.status, 502);
  assert.equal(f.calls.rpc.length, 1);
  assert.ok(!(await response.text()).includes('sensitive database details'));
  console.log('PASS: RPC failure reported without automatic retry or internal details');
}
