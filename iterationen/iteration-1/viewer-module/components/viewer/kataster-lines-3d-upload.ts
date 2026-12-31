/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

import { runGpuUpload } from './gpu-upload-guard.js';

/** The slice of `Renderer` the Grenzabstand Kataster 3D upload effect needs. */
export interface KatasterLines3DUploadTarget {
  uploadKatasterLines3D(ownVertices: Float32Array, neighborVertices: Float32Array): void;
  clearKatasterLines3D(): void;
}

/**
 * Upload the Grenzabstand check's parcel-boundary line buffers (own parcel +
 * neighbor parcels), guarding any `createBuffer`/`writeBuffer` throw from
 * device loss or GPU memory pressure via `runGpuUpload` — same guard as
 * `uploadDxfLines3DGuarded`, which this mirrors.
 *
 * Both halves upload together in one call (matching `Renderer.uploadKatasterLines3D`'s
 * signature): the renderer already clears whichever half is an empty array on
 * its own, so this guard only needs the "both empty" fast path plus the
 * failure fallback. A failed upload clears both — drawing from a
 * half-written buffer would be worse than showing no Kataster overlay for
 * that frame.
 */
export function uploadKatasterLines3DGuarded(
  renderer: KatasterLines3DUploadTarget,
  ownVertices: Float32Array,
  neighborVertices: Float32Array,
): void {
  if (ownVertices.length === 0 && neighborVertices.length === 0) {
    renderer.clearKatasterLines3D();
    return;
  }
  const uploaded = runGpuUpload('uploadKatasterLines3D', () => {
    renderer.uploadKatasterLines3D(ownVertices, neighborVertices);
    return true;
  });
  if (!uploaded) {
    renderer.clearKatasterLines3D();
  }
}
