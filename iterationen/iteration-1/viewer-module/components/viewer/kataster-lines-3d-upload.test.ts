/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { uploadKatasterLines3DGuarded, type KatasterLines3DUploadTarget } from './kataster-lines-3d-upload.js';
import { resetGpuUploadGuardForTests } from './gpu-upload-guard.js';

/** Renderer stub that counts calls and can be told to throw on upload. */
function makeRenderer(opts?: { throwOnUpload?: boolean }): KatasterLines3DUploadTarget & {
  uploadCount: number;
  clearCount: number;
} {
  const target = {
    uploadCount: 0,
    clearCount: 0,
    uploadKatasterLines3D(_own: Float32Array, _neighbors: Float32Array): void {
      target.uploadCount += 1;
      if (opts?.throwOnUpload) {
        throw new RangeError(
          "Failed to execute 'createBuffer' on 'GPUDevice': createBuffer failed",
        );
      }
    },
    clearKatasterLines3D(): void {
      target.clearCount += 1;
    },
  };
  return target;
}

let warnings: unknown[][] = [];
const realWarn = console.warn;

beforeEach(() => {
  resetGpuUploadGuardForTests();
  warnings = [];
  console.warn = (...args: unknown[]) => { warnings.push(args); };
});

afterEach(() => {
  console.warn = realWarn;
});

describe('uploadKatasterLines3DGuarded', () => {
  it('clears without uploading when both vertex buffers are empty', () => {
    const renderer = makeRenderer();
    uploadKatasterLines3DGuarded(renderer, new Float32Array(0), new Float32Array(0));
    assert.equal(renderer.uploadCount, 0);
    assert.equal(renderer.clearCount, 1);
  });

  it('uploads when only one half has vertices', () => {
    const renderer = makeRenderer();
    uploadKatasterLines3DGuarded(renderer, new Float32Array([0, 0, 0, 1, 0, 0]), new Float32Array(0));
    assert.equal(renderer.uploadCount, 1);
    assert.equal(renderer.clearCount, 0);
  });

  it('uploads and does not clear on success', () => {
    const renderer = makeRenderer();
    uploadKatasterLines3DGuarded(
      renderer,
      new Float32Array([0, 0, 0, 1, 0, 0]),
      new Float32Array([2, 0, 0, 3, 0, 0]),
    );
    assert.equal(renderer.uploadCount, 1);
    assert.equal(renderer.clearCount, 0);
    assert.equal(warnings.length, 0);
  });

  it('drops the overlay (clears) instead of propagating when the upload throws', () => {
    const renderer = makeRenderer({ throwOnUpload: true });
    assert.doesNotThrow(() => {
      uploadKatasterLines3DGuarded(renderer, new Float32Array([0, 0, 0, 1, 0, 0]), new Float32Array(0));
    });
    assert.equal(renderer.clearCount, 1);
  });

  it('warns once per call site, not once per re-run (render-effect re-execution)', () => {
    const renderer = makeRenderer({ throwOnUpload: true });
    for (let i = 0; i < 25; i++) {
      uploadKatasterLines3DGuarded(renderer, new Float32Array([0, 0, 0, 1, 0, 0]), new Float32Array(0));
    }
    assert.equal(renderer.uploadCount, 25);
    assert.equal(renderer.clearCount, 25);
    assert.equal(warnings.length, 1);
  });
});
