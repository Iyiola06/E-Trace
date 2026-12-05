import test from 'node:test';
import assert from 'node:assert/strict';
import { passwordProblem } from './passwordPolicy';
import { clientIp } from './net';

test('rejects short, common, repeated and email-derived passwords', () => {
  assert.ok(passwordProblem('short'));
  assert.ok(passwordProblem('Password123'));
  assert.ok(passwordProblem('aaaaaaaaaaaa'));
  assert.ok(passwordProblem('ngoziezeabc1', 'ngozieze@x.com'));
  assert.equal(passwordProblem('a-long-passphrase-1', 'x@y.com'), null);
});

test('clientIp prefers platform headers and uses the last forwarded hop', () => {
  assert.equal(clientIp(new Headers({ 'x-real-ip': '1.2.3.4', 'x-forwarded-for': '9.9.9.9, 5.6.7.8' })), '1.2.3.4');
  assert.equal(clientIp(new Headers({ 'x-forwarded-for': '9.9.9.9, 5.6.7.8' })), '5.6.7.8');
  assert.equal(clientIp(new Headers()), 'local');
});
