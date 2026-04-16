/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 *
 * Benchmark: shallowEqual — before vs after optimization
 *
 * Run with: node scripts/bench/benchmarks/shallowEqual.js
 *
 * Tests four representative call patterns covering the full range
 * of shallowEqual usage in a real React application.
 */

'use strict';

const ITERATIONS = 10_000_000;
const hasOwnProperty = Object.prototype.hasOwnProperty;

// Shared Object.is polyfill — matches React's ./objectIs exactly
function objectIs(x, y) {
  if (x === y) {
    return x !== 0 || 1 / x === 1 / y;
  }
  return x !== x && y !== y;
}

// ── BEFORE: current implementation ───────────────────────────────────────────
function shallowEqualBefore(objA, objB) {
  if (objectIs(objA, objB)) return true;
  if (
    typeof objA !== 'object' ||
    objA === null ||
    typeof objB !== 'object' ||
    objB === null
  )
    return false;

  const keysA = Object.keys(objA);
  const keysB = Object.keys(objB); // allocates array — only .length used

  if (keysA.length !== keysB.length) return false;

  for (let i = 0; i < keysA.length; i++) {
    const key = keysA[i];
    if (!hasOwnProperty.call(objB, key) || !objectIs(objA[key], objB[key])) {
      return false;
    }
  }
  return true;
}

// ── AFTER: optimised implementation ──────────────────────────────────────────
function shallowEqualAfter(objA, objB) {
  if (objectIs(objA, objB)) return true;
  if (
    typeof objA !== 'object' ||
    objA === null ||
    typeof objB !== 'object' ||
    objB === null
  )
    return false;

  const keysA = Object.keys(objA);
  const keysALen = keysA.length;

  let keysBCount = 0;
  for (const key in objB) {
    if (hasOwnProperty.call(objB, key)) {
      if (++keysBCount > keysALen) return false; // early exit
    }
  }
  if (keysBCount !== keysALen) return false;

  for (let i = 0; i < keysALen; i++) {
    const key = keysA[i];
    if (!hasOwnProperty.call(objB, key) || !objectIs(objA[key], objB[key])) {
      return false;
    }
  }
  return true;
}

// ── Test data ─────────────────────────────────────────────────────────────────
const a5 = {id: 1, name: 'Alice', age: 30, role: 'admin', active: true};
const b5 = {id: 1, name: 'Alice', age: 30, role: 'admin', active: true};
const aDiff = {id: 1, name: 'Alice', age: 30};
const bDiff = {id: 1, name: 'Alice', age: 30, role: 'admin', active: true};
const a1 = {value: 42};
const b1 = {value: 42};
const a20 = Object.fromEntries(
  Array.from({length: 20}, (_, i) => ['k' + i, i])
);
const b20 = Object.fromEntries(
  Array.from({length: 20}, (_, i) => ['k' + i, i])
);

// ── Runner ────────────────────────────────────────────────────────────────────
function run(label, fn, a, b) {
  // Warm up JIT before measuring
  for (let i = 0; i < 500_000; i++) fn(a, b);

  const start = performance.now();
  for (let i = 0; i < ITERATIONS; i++) fn(a, b);
  const ms = performance.now() - start;

  const ops = Math.round(ITERATIONS / (ms / 1000));
  console.log(
    label.padEnd(44),
    (ms.toFixed(1) + ' ms').padStart(10),
    (ops.toLocaleString() + ' ops/s').padStart(22)
  );
  return ms;
}

// ── Run ───────────────────────────────────────────────────────────────────────
const scenarios = [
  ['Equal objects, 5 keys', a5, b5],
  ['Different key count (3 vs 5)', aDiff, bDiff],
  ['Single-key objects', a1, b1],
  ['Equal objects, 20 keys', a20, b20],
];

console.log('');
console.log(
  'shallowEqual benchmark — ' + ITERATIONS.toLocaleString() + ' iterations'
);
console.log('Node: ' + process.version);
console.log('');
console.log(
  'Scenario'.padEnd(44),
  'Time'.padStart(10),
  'Throughput'.padStart(22)
);
console.log('─'.repeat(78));

console.log('BEFORE (current implementation):');
const before = scenarios.map(([l, a, b]) =>
  run('  ' + l, shallowEqualBefore, a, b)
);

console.log('AFTER (optimised implementation):');
const after = scenarios.map(([l, a, b], i) => {
  const t = run('  ' + l, shallowEqualAfter, a, b);
  return {t, pct: (((before[i] - t) / before[i]) * 100).toFixed(1)};
});

console.log('Improvement:');
scenarios.forEach(([l], i) =>
  console.log(' ', l.padEnd(42), ('+' + after[i].pct + '%').padStart(8))
);
console.log('');
