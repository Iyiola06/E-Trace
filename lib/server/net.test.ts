import { test } from 'node:test';
import assert from 'node:assert/strict';
import { clientIp, stripPort } from './net';

const h = (init: Record<string, string>) => new Headers(init);

test('Azure App Service: x-forwarded-for "ip:port" is reduced to the ip', () => {
  assert.equal(clientIp(h({ 'x-forwarded-for': '203.0.113.5:51234' })), '203.0.113.5');
  assert.equal(clientIp(h({ 'x-forwarded-for': '203.0.113.5:60001' })), '203.0.113.5');
});

test('Azure App Service: x-client-ip is preferred over x-forwarded-for', () => {
  assert.equal(clientIp(h({ 'x-client-ip': '198.51.100.7', 'x-forwarded-for': '1.2.3.4:5' })), '198.51.100.7');
});

test('last x-forwarded-for hop is used (first hop is client-controlled)', () => {
  assert.equal(clientIp(h({ 'x-forwarded-for': '6.6.6.6, 203.0.113.5:443' })), '203.0.113.5');
});

test('IPv6 forms', () => {
  assert.equal(stripPort('[2001:db8::1]:8443'), '2001:db8::1');
  assert.equal(stripPort('[2001:db8::1]'), '2001:db8::1');
  assert.equal(stripPort('2001:db8::1'), '2001:db8::1');
});

test('Vercel headers still win', () => {
  assert.equal(clientIp(h({ 'x-vercel-forwarded-for': '192.0.2.1', 'x-client-ip': '1.1.1.1' })), '192.0.2.1');
});

test('no headers', () => {
  assert.equal(clientIp(h({})), 'local');
});
