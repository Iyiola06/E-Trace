import test from 'node:test';
import assert from 'node:assert/strict';
import { PHRASES } from './appPhrases';
import { dictionaryFor, translateText } from './appTranslate';

test('translates known phrases and keeps surrounding whitespace', () => {
  const d = dictionaryFor('ha');
  assert.equal(translateText('  Overview \n', d), '  Taƙaitaccen bayani \n');
});

test('leaves unknown text, names and numbers unchanged', () => {
  const d = dictionaryFor('yo');
  assert.equal(translateText('Aisha Abdullahi', d), 'Aisha Abdullahi');
  assert.equal(translateText('1,234', d), '1,234');
});

test('every phrase has all four translations and no duplicates', () => {
  const seen = new Set<string>();
  for (const row of PHRASES) {
    assert.equal(row.length, 5, row[0]);
    row.forEach((c) => assert.ok(c.trim().length > 0, row[0]));
    assert.ok(!seen.has(row[0]), `duplicate ${row[0]}`);
    seen.add(row[0]);
  }
});
