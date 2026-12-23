import assert from 'node:assert/strict';
import { isSnapshotEqual, snapshotJson } from './form-snapshot';

assert.equal(snapshotJson({ a: 1 }), '{"a":1}');
assert.ok(isSnapshotEqual(snapshotJson({ x: [1] }), snapshotJson({ x: [1] })));
assert.ok(!isSnapshotEqual(snapshotJson({ a: 1 }), snapshotJson({ a: 2 })));
console.log('form-snapshot self-check ok');