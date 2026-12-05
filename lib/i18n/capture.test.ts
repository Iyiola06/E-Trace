import test from 'node:test';
import assert from 'node:assert/strict';
import { STRINGS, LANGS } from './capture';

test('every language defines every string and document type', () => {
  const ref = STRINGS.en;
  for (const { code } of LANGS) {
    const s = STRINGS[code];
    for (const key of Object.keys(ref) as Array<keyof typeof ref>) {
      assert.ok(s[key] !== undefined, `${code} missing ${String(key)}`);
      if (typeof ref[key] === 'string') assert.ok((s[key] as string).length > 0, `${code}.${String(key)} empty`);
    }
    assert.deepEqual(Object.keys(s.stage).sort(), Object.keys(ref.stage).sort(), `${code} stage keys`);
    assert.deepEqual(Object.keys(s.docTypes).sort(), Object.keys(ref.docTypes).sort(), `${code} docTypes`);
  }
});

test('the anonymity explanation names the pseudonym format in every language', () => {
  for (const { code } of LANGS) assert.match(STRINGS[code].anonymousHelp, /Observer-XXXXXX/);
});
