/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 *
 * @emails react-core
 */

'use strict';

let shallowEqual;

describe('shallowEqual', () => {
  beforeEach(() => {
    jest.resetModules();
    shallowEqual = require('shared/shallowEqual').default;
  });

  // ── Reference / value equality (fast path) ─────────────────────────

  it('returns true for the same object reference', () => {
    const obj = {a: 1};
    expect(shallowEqual(obj, obj)).toBe(true);
  });

  it('returns true for two null values', () => {
    expect(shallowEqual(null, null)).toBe(true);
  });

  it('returns true for two identical primitive numbers', () => {
    expect(shallowEqual(1, 1)).toBe(true);
  });

  it('returns true for two identical strings', () => {
    expect(shallowEqual('hello', 'hello')).toBe(true);
  });

  it('handles NaN === NaN correctly via Object.is semantics', () => {
    expect(shallowEqual(NaN, NaN)).toBe(true);
  });

  it('handles +0 !== -0 correctly via Object.is semantics', () => {
    expect(shallowEqual(+0, -0)).toBe(false);
  });

  // ── Null / non-object early exits ──────────────────────────────────

  it('returns false when objA is null and objB is an object', () => {
    expect(shallowEqual(null, {a: 1})).toBe(false);
  });

  it('returns false when objB is null and objA is an object', () => {
    expect(shallowEqual({a: 1}, null)).toBe(false);
  });

  it('returns false when objA is a number and objB is an object', () => {
    expect(shallowEqual(1, {a: 1})).toBe(false);
  });

  it('returns false when objA is a string and objB is an object', () => {
    expect(shallowEqual('string', {a: 1})).toBe(false);
  });

  it('returns false when both are different primitives', () => {
    expect(shallowEqual(1, 2)).toBe(false);
  });

  // ── Empty objects ───────────────────────────────────────────────────

  it('returns true for two separate empty objects', () => {
    expect(shallowEqual({}, {})).toBe(true);
  });

  it('returns false for an empty object compared to a non-empty one', () => {
    expect(shallowEqual({}, {a: 1})).toBe(false);
  });

  it('returns false for a non-empty object compared to empty', () => {
    expect(shallowEqual({a: 1}, {})).toBe(false);
  });

  // ── Key count mismatch — exercises the early-exit path ─────────────

  it('returns false when objA has more keys than objB', () => {
    expect(shallowEqual({a: 1, b: 2, c: 3}, {a: 1, b: 2})).toBe(false);
  });

  it('returns false when objB has more keys than objA (tests early-exit)', () => {
    // This specifically exercises the new early-exit optimisation.
    // The for...in counter will exceed keysALen and return false before
    // enumerating all of objB's keys.
    expect(shallowEqual({a: 1, b: 2}, {a: 1, b: 2, c: 3})).toBe(false);
  });

  it('returns false when objB has many more keys than objA', () => {
    const bigObj = Object.fromEntries(
      Array.from({length: 20}, (_, i) => ['key' + i, i]),
    );
    expect(shallowEqual({a: 1}, bigObj)).toBe(false);
  });

  it('returns false when objA has many more keys than objB', () => {
    const bigObj = Object.fromEntries(
      Array.from({length: 20}, (_, i) => ['key' + i, i]),
    );
    expect(shallowEqual(bigObj, {a: 1})).toBe(false);
  });

  // ── Value comparison ────────────────────────────────────────────────

  it('returns true when all key-value pairs are strictly equal', () => {
    expect(
      shallowEqual({a: 1, b: 'hello', c: true}, {a: 1, b: 'hello', c: true}),
    ).toBe(true);
  });

  it('returns false when one value differs', () => {
    expect(shallowEqual({a: 1, b: 2}, {a: 1, b: 3})).toBe(false);
  });

  it('returns false when objB is missing a key that objA has', () => {
    expect(shallowEqual({a: 1, b: 2}, {a: 1, c: 2})).toBe(false);
  });

  it('returns false for undefined in one vs absent in other', () => {
    expect(shallowEqual({a: undefined}, {})).toBe(false);
  });

  it('does not perform deep equality — nested objects need same ref', () => {
    const inner = {x: 1};
    expect(shallowEqual({a: inner}, {a: inner})).toBe(true);
    expect(shallowEqual({a: {x: 1}}, {a: {x: 1}})).toBe(false);
  });

  // ── Prototype-chain safety ──────────────────────────────────────────

  it('does not count inherited enumerable properties of objB', () => {
    // for...in visits inherited props — hasOwnProperty must exclude them.
    const proto = {inherited: 99};
    const child = Object.create(proto);
    child.a = 1;
    // child has own key "a" and inherited key "inherited".
    // shallowEqual({a:1}, child) should be TRUE — only own keys compared.
    expect(shallowEqual({a: 1}, child)).toBe(true);
  });

  it('does not count inherited enumerable properties of objA', () => {
    const proto = {inherited: 99};
    const child = Object.create(proto);
    child.a = 1;
    expect(shallowEqual(child, {a: 1})).toBe(true);
  });

  it('handles Object.create(null) objects with no prototype', () => {
    // These have no .hasOwnProperty method — we must call
    // Object.prototype.hasOwnProperty.call(obj, key) to handle them.
    const noProtoA = Object.create(null);
    noProtoA.a = 1;
    const noProtoB = Object.create(null);
    noProtoB.a = 1;
    expect(shallowEqual(noProtoA, noProtoB)).toBe(true);
    expect(shallowEqual(noProtoA, {a: 1})).toBe(true);
    expect(shallowEqual({a: 1}, noProtoB)).toBe(true);
  });

  // ── Symbol keys ─────────────────────────────────────────────────────

  it('does not compare Symbol-keyed properties (matches Object.keys)', () => {
    // Neither Object.keys nor for...in enumerates Symbol keys.
    // Both implementations treat symbol props identically.
    const sym = Symbol('test');
    const a = {[sym]: 'secret', regular: 1};
    const b = {[sym]: 'different', regular: 1};
    // Symbol key difference is invisible — only 'regular' is compared
    expect(shallowEqual(a, b)).toBe(true);
  });

  // ── React-specific patterns ─────────────────────────────────────────

  it('returns true for React.memo props where callback is same ref', () => {
    const onClick = () => {};
    expect(
      shallowEqual({onClick, label: 'Save'}, {onClick, label: 'Save'}),
    ).toBe(true);
  });

  it('returns false for React.memo props where callback ref changed', () => {
    // Inline arrow functions create a new reference every render
    expect(shallowEqual({onClick: () => {}}, {onClick: () => {}})).toBe(false);
  });

  it('handles props with null and undefined values', () => {
    expect(shallowEqual({a: null, b: undefined}, {a: null, b: undefined})).toBe(
      true,
    );
    expect(shallowEqual({a: null}, {a: undefined})).toBe(false);
  });

  it('handles React children prop as array reference', () => {
    const children = [1, 2, 3];
    expect(shallowEqual({children}, {children})).toBe(true);
    // Two different array literals with same contents are different refs
    expect(shallowEqual({children: [1, 2, 3]}, {children: [1, 2, 3]})).toBe(
      false,
    );
  });
});
