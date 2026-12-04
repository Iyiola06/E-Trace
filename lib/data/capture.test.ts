import test from 'node:test';
import assert from 'node:assert/strict';
import { buildCaptureInput, inferStageFromCategory } from './capture';
import { shouldCompress, targetSize, COMPRESS_THRESHOLD_BYTES, MAX_DIMENSION } from './imageCompress';

test('inferStageFromCategory maps collation levels', () => {
  assert.equal(inferStageFromCategory('Ward collation'), 'ward');
  assert.equal(inferStageFromCategory('LGA collation'), 'lga');
  assert.equal(inferStageFromCategory('Polling unit result sheet'), 'polling_unit');
});

test('buildCaptureInput records compression and defaults to restricted observer evidence', () => {
  const file = new File([new Uint8Array([1, 2, 3])], 'sheet.jpg', { type: 'image/jpeg' });
  const input = buildCaptureInput({
    electionId: 'e1',
    location: { label: 'PU 1', pollingUnitId: 'pu-1', wardId: 'w-1', lgaId: 'l-1' },
    category: 'Polling unit result sheet',
    file,
    sha256Hash: 'abc',
    collectorName: 'Ada',
    organization: 'Field capture',
    compressed: true,
  });
  assert.equal(input.sourceClassification, 'Observer submission');
  assert.equal(input.accessLevel, 'Restricted');
  assert.match(input.notes ?? '', /compressed/);
  assert.equal(input.sha256Hash, 'abc');
  assert.equal(input.stage, 'polling_unit');
});

test('shouldCompress only for large images', () => {
  assert.equal(shouldCompress({ size: COMPRESS_THRESHOLD_BYTES + 1, type: 'image/jpeg' } as File), true);
  assert.equal(shouldCompress({ size: 1000, type: 'image/jpeg' } as File), false);
  assert.equal(shouldCompress({ size: COMPRESS_THRESHOLD_BYTES + 1, type: 'application/pdf' } as File), false);
});

test('targetSize caps the longest edge and keeps aspect ratio', () => {
  const t = targetSize(4800, 3600);
  assert.equal(Math.max(t.width, t.height), MAX_DIMENSION);
  assert.equal(Math.round((t.width / t.height) * 100), Math.round((4800 / 3600) * 100));
  assert.deepEqual(targetSize(800, 600), { width: 800, height: 600 });
});
