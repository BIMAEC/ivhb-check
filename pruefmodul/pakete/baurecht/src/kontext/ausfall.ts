/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

/**
 * API.1 (David 17.12., «Hinweis, wenn eine der APIs failt»): Stand je Quelle des Kontexts live (ok, Fehler, Zeitüberschreitung) mit
 * Name, Dienst und Zeit. Eine Quelle ohne Antwort wird einmal wiederholt; bleibt sie aus, steht sie als Ausfall da, und die Prüfungen,
 * die davon abhängen, sind «nicht prüfbar» (pruefen/leer.ts), nie still «eingehalten». Nur Meldungen, keine Messlogik.
 */

export type QuellenArt = 'ok' | 'fehler' | 'zeitueberschreitung';

/** API.1 Nachtrag: Frist je Anfrage an einen Geodienst (WFS, STAC, swissALTI3D, identify); danach einmal wiederholt, dann Ausfall. Nie unbegrenzt. */
export const ANFRAGE_TIMEOUT_MS = 20_000;

export interface QuellenStatus {
  /** Name für die Anzeige, z. B. «Baulinien» */
  name: string;
  /** Host des Dienstes, z. B. «maps.zh.ch» */
  dienst: string;
  status: QuellenArt;
  /** Zeit der letzten Anfrage (ISO 8601, UTC) */
  zeit: string;
  /** Anzahl Anfragen (2: einmal wiederholt) */
  versuche: number;
  /** Fehlermeldung beim Ausfall */
  grund?: string;
}

/** Zeitüberschreitung (AbortSignal.timeout, AbortController nach Frist) oder anderer Fehler. */
export function artVon(e: unknown): Exclude<QuellenArt, 'ok'> {
  const t = e instanceof Error ? `${e.name} ${e.message}` : String(e);
  return /timeout|timed out|zeitüberschreitung|abort/i.test(t) ? 'zeitueberschreitung' : 'fehler';
}

/** HTTP 429: der Dienst begrenzt Anfragen */
const begrenzt = (s: QuellenStatus) => /HTTP 429\b/.test(s.grund ?? '');
/** Es kamen Daten, aber nicht die erwarteten (geotiff.js: «Invalid typed array length», «Offset is outside the bounds of the DataView») */
const unlesbar = (s: QuellenStatus) => /typed array|DataView|out of bounds|Invalid byte order|Invalid magic/i.test(s.grund ?? '');
const kurz = (s: QuellenStatus) => (s.status === 'zeitueberschreitung' ? 'Zeitüberschreitung'
  : begrenzt(s) ? 'Dienst begrenzt Anfragen – bitte in 1 Minute erneut versuchen' : unlesbar(s) ? 'Daten unlesbar' : (s.grund ?? 'Fehler').slice(0, 120));

/** Grund der R3 für die Prüfungen, die von der Quelle abhängen. */
export const grundAusfall = (s: QuellenStatus): string => `nicht prüfbar (Quelle ${s.name}, ${s.dienst}, nicht erreichbar: ${kurz(s)})`;

/** Wer den Dienst betreibt, für die Ursache. */
const betreiber = (dienst: string) => (/(^|\.)admin\.ch$/.test(dienst) ? 'swisstopo' : /(^|\.)zh\.ch$/.test(dienst) ? 'Kanton Zürich' : dienst);

/** Wo die Ursache liegt (Dienst, Verbindung oder Viewer), aus der Art des Fehlers (David 29.12.). Die Hinweise über dem Ergebnis gibt es
 *  nur, wenn Parzelle und Zone schon geladen sind: Internet und Viewer funktionieren dann. */
function ursache(s: QuellenStatus): string {
  const wer = betreiber(s.dienst), http = /HTTP (\d{3})\b/.exec(s.grund ?? '')?.[1];
  if (globalThis.navigator?.onLine === false) return 'Ursache: keine Internetverbindung.';
  if (http === '429') return `Ursache beim Dienst (${wer}): zu viele Anfragen in kurzer Zeit.`;
  if (http?.startsWith('5')) return `Das liegt am Dienst, nicht am Viewer: ${wer} meldet selbst eine Störung (HTTP ${http}). Bitte später erneut versuchen.`;
  if (http) return `Ursache möglicherweise beim Viewer: ${wer} lehnt die Anfrage ab (HTTP ${http}). Bitte melden.`;
  if (s.status === 'zeitueberschreitung') {
    return `Das liegt sehr wahrscheinlich am Dienst, nicht am Viewer: keine Antwort innert ${ANFRAGE_TIMEOUT_MS / 1000} Sekunden, andere Geodaten wurden geladen. Bitte später erneut versuchen.`;
  }
  if (/failed to fetch|fetch failed|networkerror|load failed/i.test(s.grund ?? '')) return `Ursache: keine Verbindung zum Dienst (${wer}), also Dienst, Firewall oder Internet.`;
  if (unlesbar(s)) return `Die Daten von ${wer} kamen fehlerhaft an (Dienst oder Übertragung). Bitte erneut versuchen.`;
  return 'Ursache möglicherweise beim Viewer: Die Daten liessen sich nicht lesen. Bitte melden.';
}

/** Der Dienst selbst antwortet nicht oder meldet eine Störung (nicht: offline, 4xx, unlesbare Daten). */
const dienstAus = (s: QuellenStatus) => globalThis.navigator?.onLine !== false && (s.status === 'zeitueberschreitung' || /HTTP 5\d\d\b/.test(s.grund ?? ''));

/** Hinweis über dem Ergebnis, zuerst «<Betreiber> ist gerade nicht erreichbar.» (David 29.12.), eine Zeile für alle ausgefallenen Quellen; leer ohne Ausfall. */
export function ausfallText(ausfaelle: readonly QuellenStatus[]): string {
  const a = ausfaelle.filter((s) => s.status !== 'ok');
  if (!a.length) return '';
  const aus = [...new Set(a.filter(dienstAus).map((s) => betreiber(s.dienst)))]
    .map((wer) => `${wer === 'Kanton Zürich' ? 'Der Geodienst des Kantons Zürich' : wer} ist gerade nicht erreichbar. `).join('');
  return `${aus}Geodaten teilweise nicht geladen: ${a.map((s) => `${s.name} (${s.dienst}) – ${kurz(s)}`).join('; ')}. `
    + `${[...new Set(a.map(ursache))].join(' ')} Betroffene Prüfungen sind als nicht prüfbar markiert.`;
}

/** Ruft `f` auf; bei einem Fehler einmal wiederholt. Gibt Wert und Stand zurück (ohne Wert nach zwei Fehlern). */
export async function mitWiederholung<T>(name: string, dienst: string, f: () => Promise<T>): Promise<{ wert?: T; status: QuellenStatus; fehler: unknown[] }> {
  const fehler: unknown[] = [];
  for (let versuch = 1; versuch <= 2; versuch++) {
    const zeit = new Date().toISOString();
    try { return { wert: await f(), status: { name, dienst, status: 'ok', zeit, versuche: versuch }, fehler }; }
    catch (e) {
      fehler.push(e);
      if (versuch === 2) return { status: { name, dienst, status: artVon(e), zeit, versuche: versuch, grund: e instanceof Error ? e.message : String(e) }, fehler };
    }
  }
  throw new Error('unerreichbar');
}
