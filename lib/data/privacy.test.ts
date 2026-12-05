import test from 'node:test';
import assert from 'node:assert/strict';
import { receiptCode, parseReceiptCode, observerPseudonym } from './privacy';

test('receipt codes round-trip and reject garbage', () => {
  const code = receiptCode('a1b2c3d4e5f6');
  assert.equal(code, 'ETR-A1B2-C3D4');
  assert.equal(parseReceiptCode(code), 'a1b2c3d4');
  assert.equal(parseReceiptCode(' etr-a1b2-c3d4 '), 'a1b2c3d4');
  assert.equal(parseReceiptCode('A1B2C3D4'), 'a1b2c3d4');
  assert.equal(parseReceiptCode('hello'), null);
  assert.equal(parseReceiptCode('ETR-ZZZZ-1111'), null);
});

test('pseudonym is stable per user+election and hides the user id', async () => {
  const a = await observerPseudonym('user-1', 'el-1');
  assert.equal(a, await observerPseudonym('user-1', 'el-1'));
  assert.notEqual(a, await observerPseudonym('user-1', 'el-2'));
  assert.notEqual(a, await observerPseudonym('user-2', 'el-1'));
  assert.match(a, /^Observer-[0-9A-F]{6}$/);
});
