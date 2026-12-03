// Node >=22: node --experimental-strip-types scripts/test-employee-permissions.mjs
import assert from 'node:assert/strict';
import { STATIONS, isProfile, homePath, toAppUser } from '../src/lib/auth.ts';
import { canAccessUser } from '../src/lib/permissions.ts';

for (const station of STATIONS) {
  const profile = { id: 'employee', name: 'Employee', email: 'test@example.invalid', role: 'station', station, is_active: true };
  assert.equal(isProfile(profile), true);
  const user = toAppUser(profile);
  assert.equal(homePath(user), `/stations/${station}`);
  assert.equal(canAccessUser(user, `/stations/${station}`), true);
  assert.equal(canAccessUser(user, `/stations/${station}/counts`), true);
  for (const other of STATIONS.filter(s => s !== station)) {
    assert.equal(canAccessUser(user, `/stations/${other}`), false);
    assert.equal(canAccessUser(user, `/stations/${other}/counts`), false);
  }
  for (const path of ['/users', '/api/users', '/api/admin/reset', '/orders', '/warehouse', '/production', '/unknown']) {
    assert.equal(canAccessUser(user, path), false);
  }
  assert.equal(canAccessUser(user, '/account'), true);
  assert.equal(canAccessUser(user, `/stations/${station}-other`), false);
  console.log(`PASS: ${station} home, own pages, cross-station and privileged route denial`);
}
assert.equal(isProfile({ id:'x',name:'x',email:'x',role:'station',station:null,is_active:true }), false);
assert.equal(isProfile({ id:'x',name:'x',email:'x',role:'manager',station:'prep',is_active:true }), false);
assert.equal(isProfile({ id:'x',name:'x',email:'x',role:'admin',station:null,is_active:true }), false);
assert.equal(canAccessUser({role:'station'}, '/stations/prep'), false);
assert.equal(canAccessUser({role:'storekeeper'}, '/warehouse/issues/123'), true);
assert.equal(canAccessUser({role:'storekeeper'}, '/users'), false);
assert.equal(canAccessUser({role:'manager'}, '/users'), true);
assert.equal(canAccessUser({role:'manager'}, '/api/users'), true);
assert.equal(canAccessUser({role:'manager'}, '/api/admin/reset'), true);
assert.equal(canAccessUser({role:'storekeeper'}, '/api/admin/reset'), false);
assert.equal(canAccessUser({role:'manager'}, '/stations/hot/counts'), true);
console.log('PASS: invalid profiles rejected; manager and warehouse routes preserved');
