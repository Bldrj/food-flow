// Runs the actual route with isolated Auth/DB dependencies; never reads .env.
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
const manager = { id:'00000000-0000-0000-0000-000000000001', name:'Manager', email:'manager@example.invalid', role:'manager', station:null, is_active:true };
const employee = { ...manager, id:'00000000-0000-0000-0000-000000000002', name:'Employee', role:'station', station:'prep' };
function fixture({ profile = manager, signedIn = true, createError = null, listError = null, configured = true } = {}) {
  const calls = { admin:0, create:0, insert:0 };
  const query = {
    select() { return this; }, order() { return this; },
    then(resolve, reject) { return Promise.resolve({ data:[manager, employee], error:listError }).then(resolve, reject); },
    async insert() { calls.insert++; return { error:null }; },
  };
  const client = {
    auth: { async getUser() { return { data:{ user:signedIn ? { id:profile?.id ?? manager.id } : null } }; } },
    from() { return { select() { return { eq() { return { async maybeSingle() { return { data:profile,error:null }; } }; } }; } }; },
  };
  const admin = {
    from() { return query; },
    auth: { admin: { async createUser() { calls.create++; return { data:{ user:createError ? null : { id:employee.id,email:employee.email } }, error:createError }; } } },
  };
  const route = compile('src/app/api/users/route.ts', {
    'next/server': require('next/server'),
    '@supabase/supabase-js': { createClient() { calls.admin++; return admin; } },
    '@/lib/supabase/server': { async createClient() { return client; } },
    '@/lib/auth': auth,
  }, { NEXT_PUBLIC_SUPABASE_URL:'https://test.invalid', ...(configured ? { SUPABASE_SERVICE_ROLE_KEY:'test-only-key' } : {}) });
  return { route,calls };
}
const payload = { name:'Employee',email:'employee@example.invalid',password:'example-password',role:'station',station:'prep',is_active:true };
function request(origin = 'http://localhost:3000') {
  return { nextUrl:{ origin:'http://localhost:3000' },headers:new Headers({origin}),json:async () => payload };
}
for (const [name, options, status] of [
  ['anonymous',{signedIn:false},401],
  ['station employee',{profile:employee},403],
  ['disabled manager',{profile:{...manager,is_active:false}},403],
  ['missing profile',{profile:null},403],
  ['missing server key',{configured:false},503],
]) {
  const f=fixture(options);
  assert.equal((await f.route.GET()).status,status);
  assert.equal((await f.route.POST(request())).status,status);
  assert.equal(f.calls.admin,0);
  console.log(`PASS: ${name} cannot use privileged list/create`);
}
{
  const f=fixture(); const result=await f.route.GET();
  assert.equal(result.status,200);
  assert.equal(result.headers.get('Cache-Control'),'private, no-store');
  assert.equal((await result.json()).users.length,2);
  console.log('PASS: manager list includes employees outside their own profile');
}
{
  const f=fixture({listError:{code:'failed'}});
  assert.equal((await f.route.GET()).status,502);
  console.log('PASS: list failures are not reported as an empty successful list');
}
for (const [error,status,code] of [
  [{code:'email_exists'},409,'email_exists'],
  [{code:'user_already_exists'},409,'email_exists'],
  [{code:'weak_password'},400,'weak_password'],
  [{code:'email_address_invalid'},400,'email_address_invalid'],
  [{status:401},503,'admin_configuration'],
  [{status:500},502,'admin_unavailable'],
]) {
  const f=fixture({createError:error}); const result=await f.route.POST(request());
  assert.equal(result.status,status);
  assert.equal((await result.json()).code,code);
  assert.equal(f.calls.insert,0);
  console.log(`PASS: create failure ${error.code ?? error.status} is classified without profile mutation`);
}
{
  const f=fixture();
  assert.equal((await f.route.POST(request('https://other.invalid'))).status,403);
  assert.equal(f.calls.admin,0);
  console.log('PASS: cross-origin mutation blocked before privileged access');
}
{
  const f=fixture();
  assert.equal((await f.route.POST(request())).status,201);
  assert.equal(f.calls.insert,1);
  console.log('PASS: successful creation writes employee profile');
}
