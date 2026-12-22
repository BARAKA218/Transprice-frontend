import test from 'node:test';
import assert from 'node:assert/strict';

test('case conversion helpers', async () => {
  const { toCamel, toSnake } = await import('../src/utils/caseConvert.js');
  assert.equal(toCamel('transport_type'), 'transportType');
  assert.equal(toSnake('transportType'), 'transport_type');
});

test('id generator returns string', async () => {
  const { generateId } = await import('../src/utils/id.js');
  assert.equal(typeof generateId(), 'string');
});