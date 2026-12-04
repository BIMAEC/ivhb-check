/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */
// EXT.1: Vorspann für Bündel in der QuickJS-Sandbox von ifc-lite. Dort fehlen self, setTimeout, queueMicrotask, TextEncoder/Decoder,
// AbortController, performance, URL und Intl (gemessen, docs/ext1-probe.md). Nur so viel, wie n3/shacl-engine/Comunica beim Laden
// brauchen; Zeitgeber ohne echte Verzögerung (Mikrotask), Text nur UTF-8.
var self = globalThis;
if (typeof globalThis.queueMicrotask === 'undefined') globalThis.queueMicrotask = function (f) { Promise.resolve().then(f); };
if (typeof globalThis.setTimeout === 'undefined') {
  globalThis.setTimeout = function (f) { var a = Array.prototype.slice.call(arguments, 2); Promise.resolve().then(function () { f.apply(null, a); }); return 0; };
  globalThis.clearTimeout = function () {};
  globalThis.setImmediate = globalThis.setTimeout;
  globalThis.clearImmediate = function () {};
  globalThis.setInterval = function () { return 0; };
  globalThis.clearInterval = function () {};
}
if (typeof globalThis.performance === 'undefined') globalThis.performance = { now: function () { return Date.now(); } };
if (typeof globalThis.TextEncoder === 'undefined') {
  globalThis.TextEncoder = function () {};
  globalThis.TextEncoder.prototype.encode = function (s) {
    var u = unescape(encodeURIComponent(String(s === undefined ? '' : s))), b = new Uint8Array(u.length);
    for (var i = 0; i < u.length; i++) b[i] = u.charCodeAt(i);
    return b;
  };
  globalThis.TextDecoder = function () {};
  globalThis.TextDecoder.prototype.decode = function (b) {
    if (!b) return '';
    var a = b instanceof Uint8Array ? b : new Uint8Array(b.buffer || b), s = '';
    for (var i = 0; i < a.length; i += 8192) s += String.fromCharCode.apply(null, a.subarray(i, i + 8192));
    return decodeURIComponent(escape(s));
  };
}
if (typeof globalThis.AbortController === 'undefined') {
  globalThis.AbortSignal = function () { this.aborted = false; this.reason = undefined; };
  globalThis.AbortSignal.prototype.addEventListener = function () {};
  globalThis.AbortSignal.prototype.removeEventListener = function () {};
  globalThis.AbortController = function () { this.signal = new globalThis.AbortSignal(); };
  globalThis.AbortController.prototype.abort = function (r) { this.signal.aborted = true; this.signal.reason = r; };
}
// rdf-ext bringt @rdfjs/fetch-lite mit (window.Headers beim Laden); ein Netz gibt es in der Sandbox nicht
var window = globalThis;
if (typeof globalThis.Headers === 'undefined') globalThis.Headers = function () {};
