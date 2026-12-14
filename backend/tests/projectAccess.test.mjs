import test from 'node:test';
import assert from 'node:assert/strict';
import { hashProjectPassword, verifyProjectPassword, createProjectAccessToken, hasPublicAccess, serializePublicProject, serializeOwnerProject, escapeHtml } from '../src/security/projectAccess.ts';
const secret = 'synthetic-test-secret-not-for-deployment-123';
const password = 'test password only';
const hash = hashProjectPassword(password);
const project = { id: 'fixture-1', name: 'Fixture', slug: 'fixture', createdAt: '2026-01-01', isDeployed: true, isAuthEnabled: true, password: hash, guestId: 'synthetic-guest', userId: 'synthetic-user', customDomainToken: 'synthetic-dns-token', description: 'private text', documentation: [{ title: 'private', content: 'private text' }], headerLinks: [{ label: 'private', url: 'https://example.com' }] };
const now = 1_800_000_000_000;
test('salted password hashing and verification', () => {
  assert.notEqual(hash, password);
  assert.notEqual(hashProjectPassword(password), hash);
  assert.equal(verifyProjectPassword(hash, password), true);
  assert.equal(verifyProjectPassword(hash, 'incorrect'), false);
  assert.equal(verifyProjectPassword(password, password), false);
  assert.throws(() => hashProjectPassword('short'));
});
test('unpublished projects and missing token fail closed', () => {
  assert.equal(hasPublicAccess({...project, isDeployed:false, isAuthEnabled:false}, '', secret, now), false);
  assert.equal(hasPublicAccess(project, '', secret, now), false);
  assert.equal(hasPublicAccess({...project,isAuthEnabled:false}, '', secret, now), true);
  assert.throws(() => createProjectAccessToken(project, 'short'));
});
test('tokens expire, bind to project and rotate with password and secret', () => {
  const token=createProjectAccessToken(project,secret,now);
  assert.equal(hasPublicAccess(project,token,secret,now),true);
  assert.equal(hasPublicAccess(project,token,secret,now+3_600_000),false);
  assert.equal(hasPublicAccess({...project,id:'fixture-2'},token,secret,now),false);
  assert.equal(hasPublicAccess({...project,password:hashProjectPassword('new fixture password')},token,secret,now),false);
  assert.equal(hasPublicAccess(project,token,secret+'other',now),false);
  assert.equal(hasPublicAccess(project,token.slice(0,-1)+'z',secret,now),false);
});
test('unauthenticated metadata excludes secrets and content', () => {
  const locked=serializePublicProject(project,false);
  assert.equal(locked.description,'');
  assert.deepEqual(locked.documentation,[]);
  assert.deepEqual(locked.headerLinks,[]);
  for(const key of ['password','guestId','userId','customDomainToken']) assert.equal(Object.hasOwn(locked,key),false);
  const owner=serializeOwnerProject(project);
  assert.equal(owner.hasPassword,true);
  assert.equal(Object.hasOwn(owner,'password'),false);
  assert.equal(Object.hasOwn(owner,'guestId'),false);
});
test('escape untrusted HTML', () => assert.equal(escapeHtml('<a title="x">&\'</a>'), '&lt;a title=&quot;x&quot;&gt;&amp;&#39;&lt;/a&gt;'));
