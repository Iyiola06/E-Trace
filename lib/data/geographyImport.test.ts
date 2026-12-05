import test from 'node:test';
import assert from 'node:assert/strict';
import { parseGeographyCsv } from './geographyImport';

test('parses a valid csv with quotes and optional columns', () => {
  const r = parseGeographyCsv('LGA,Ward,PU_Name,PU_Code,Registered_Voters\nIkeja,"Ward A, North","Town Hall",01/01/01/001,"1,200"\nIkeja,Ward A,School,01/01/01/002,900');
  assert.equal(r.errors.length, 0);
  assert.equal(r.rows.length, 2);
  assert.equal(r.rows[0].ward, 'Ward A, North');
  assert.equal(r.rows[0].registeredVoters, 1200);
});

test('rejects missing headers, bad rows and duplicate codes', () => {
  assert.ok(parseGeographyCsv('a,b\n1,2').errors.length > 0);
  const r = parseGeographyCsv('lga,ward,pu_name,pu_code\nX,Y,Z,1\nX,Y,,2\nX,Y,W,1');
  assert.equal(r.rows.length, 1);
  assert.equal(r.errors.length, 2);
});
