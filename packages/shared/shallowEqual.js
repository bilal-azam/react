/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 *
 * @flow
 */

import is from './objectIs';

const hasOwnProperty = Object.prototype.hasOwnProperty;

/**
 * Performs equality by iterating through keys on an object and returning
 * false when any key has values which are not strictly equal between
 * the objects. Returns true when the values of all keys are strictly equal.
 *
 * Performance note: We avoid calling Object.keys(objB) to count its keys
 * because that allocates a full heap array used only to read its .length,
 * which then becomes garbage. Instead we count objB's own enumerable
 * properties inline using for...in + hasOwnProperty. This also enables
 * an early-exit: if objB has MORE keys than objA, we return false
 * immediately without finishing the count.
 *
 * Behaviour is identical to the previous implementation for all inputs.
 */
function shallowEqual(objA: mixed, objB: mixed): boolean {
  // ── Fast path: reference / value equality ──────────────────────────
  // Handles: same reference, same primitive, NaN===NaN, +0!==-0
  if (is(objA, objB)) {
    return true;
  }

  // ── Reject non-objects and null early ──────────────────────────────
  if (
    typeof objA !== 'object' ||
    objA === null ||
    typeof objB !== 'object' ||
    objB === null
  ) {
    return false;
  }

  // ── Build the key list for A ────────────────────────────────────────
  // We need this array for the value-comparison loop below.
  const keysA = Object.keys((objA: any));
  const keysALen = keysA.length;

  // ── Count B's own enumerable keys WITHOUT allocating an array ───────
  //
  // Why for...in + hasOwnProperty instead of Object.keys(objB).length?
  //   • Object.keys allocates a new Array on the heap (GC pressure).
  //   • for...in is a built-in VM-level iteration with no allocation.
  //   • We can bail out the moment the count exceeds keysALen, saving
  //     work in the "different sizes" mismatch case (most common reject).
  //
  // Note: for...in visits inherited enumerable properties but the
  // hasOwnProperty guard skips them — exactly matching Object.keys.
  //
  // We use Object.prototype.hasOwnProperty.call(objB, key) rather than
  // objB.hasOwnProperty(key) to support Object.create(null) objects
  // which have no prototype and therefore no .hasOwnProperty method.
  let keysBCount = 0;
  for (const key in (objB: any)) {
    if (hasOwnProperty.call(objB, key)) {
      keysBCount++;
      if (keysBCount > keysALen) {
        return false; // objB has more keys than objA — cannot be equal
      }
    }
  }

  // If objB has fewer own keys than objA, they cannot be equal
  if (keysBCount !== keysALen) {
    return false;
  }

  // ── Check that every key in A exists in B with the same value ───────
  for (let i = 0; i < keysALen; i++) {
    const currentKey = keysA[i];
    if (
      !hasOwnProperty.call(objB, currentKey) ||
      // $FlowFixMe[incompatible-use] objA and objB are checked above
      !is((objA: any)[currentKey], (objB: any)[currentKey])
    ) {
      return false;
    }
  }

  return true;
}

export default shallowEqual;
