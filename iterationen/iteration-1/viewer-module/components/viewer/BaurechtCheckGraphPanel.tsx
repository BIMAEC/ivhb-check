/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

/**
 * Semantic graph view for the last Baurecht check: renders the real RDF
 * Soll/Ist graphs `useBaurechtCheck` builds (via
 * `lib/rdf/baurechtCompliance.ts`) — all checked properties
 * (ivhb:vollgeschossZahl, ivhb:Ausnuetzungsziffer, ivhb:gesamtHoehe,
 * ivhb:lichteHoehe per room, ivhb:gebaeudeLaenge/-Breite, ivhb:grenzAbstand
 * per neighbor parcel) in one pair of graphs, laid out from their actual
 * triples — plus compact stat cards for quick reading of the
 * Ausnützungsziffer/Gebäudehöhe/Raumhöhen/Länge/Breite/Grenzabstand numbers.
 * Raumhöhen (formerly the standalone "Höhenprüfung" button/panel) is now
 * part of this one check.
 */

import { X, Download, Pencil } from 'lucide-react';
import { useBaurechtCheckGraphStore } from '@/hooks/baurechtCheckGraphStore';
import { RdfGraphView } from './RdfGraphView';
import { suggestCanvasSize } from '@/lib/rdf/graphLayout';
import { SollGraphEditorDialog } from './SollGraphEditorDialog';
import { Button } from '@/components/ui/button';

const RED = '#ef4444';
const GREEN = '#22c55e';
const NEUTRAL = '#818cf8';

/** Compact ist/soll stat card for a whole-building aggregate metric — no
 *  single element to anchor a node-link diagram to, unlike Geschosszahl's
 *  excess-storeys or Höhenprüfung's per-room results. */
function StatCard({
  label,
  ist,
  soll,
  conforming,
  unit,
  fractionDigits = 2,
  note,
}: {
  label: string;
  ist: number;
  soll?: number;
  conforming?: boolean;
  unit: string;
  fractionDigits?: number;
  note?: string;
}) {
  const color = conforming === undefined ? NEUTRAL : conforming ? GREEN : RED;
  return (
    <div className="rounded-md border px-3 py-2" style={{ borderColor: `${color}55` }}>
      <div className="text-xs font-medium text-muted-foreground">{label}</div>
      <div className="mt-0.5 flex items-baseline gap-1.5">
        <span className="text-lg font-semibold" style={{ color }}>
          {ist.toFixed(fractionDigits)} {unit}
        </span>
        {soll !== undefined && (
          <span className="text-xs text-muted-foreground">
            / {soll.toFixed(fractionDigits)} {unit} zulässig
          </span>
        )}
        {conforming !== undefined && (
          <span className="text-xs font-medium" style={{ color }}>
            {conforming ? '✓' : '✗'}
          </span>
        )}
      </div>
      {soll === undefined && <div className="mt-0.5 text-xs text-muted-foreground">Kein Soll-Wert im JSON-LD — nur Ist-Wert.</div>}
      {note && <div className="mt-0.5 text-xs text-muted-foreground">{note}</div>}
    </div>
  );
}

export function BaurechtCheckGraphPanel() {
  const result = useBaurechtCheckGraphStore((s) => s.result);
  const visible = useBaurechtCheckGraphStore((s) => s.visible);
  const close = useBaurechtCheckGraphStore((s) => s.close);
  const bcfBlob = useBaurechtCheckGraphStore((s) => s.bcfBlob);
  const downloadBcf = useBaurechtCheckGraphStore((s) => s.downloadBcf);

  if (!visible || !result) return null;

  return (
    <div className="fixed bottom-4 left-4 z-40 flex max-h-[80vh] w-[min(94vw,620px)] flex-col overflow-hidden rounded-lg border bg-popover text-popover-foreground shadow-xl">
      <div className="flex items-center justify-between border-b px-3 py-2">
        <div className="min-w-0">
          <div className="text-sm font-medium">Baurecht-Prüfung</div>
          <div className="truncate text-xs text-muted-foreground">
            {result.adresse}
            {result.zone ? ` · ${result.zone}` : ''}
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          {bcfBlob && (
            <button
              type="button"
              onClick={downloadBcf}
              className="flex items-center gap-1.5 rounded-md bg-primary px-2.5 py-1.5 text-xs font-medium text-primary-foreground hover:opacity-90"
            >
              <Download className="h-3.5 w-3.5" />
              BCF (.bcfzip)
            </button>
          )}
          <button
            type="button"
            aria-label="Graph schliessen"
            onClick={close}
            className="rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto">
        {result.sollHinweise && result.sollHinweise.length > 0 && (
          <div className="border-b bg-amber-50 px-3 py-2 text-xs text-amber-900 dark:bg-amber-950/30 dark:text-amber-200">
            <div className="mb-1 font-medium">Hinweise zum Soll-Graph (Plausibilität)</div>
            <ul className="list-disc space-y-0.5 pl-4">
              {result.sollHinweise.map((h) => (
                <li key={h.message}>{h.message}</li>
              ))}
            </ul>
          </div>
        )}
        <div className="border-b px-3 py-2">
          <div className="mb-1 flex items-center justify-between gap-2">
            <div className="text-xs font-medium text-muted-foreground">Soll-Graph — SHACL-Shapes (ziehbar)</div>
            <SollGraphEditorDialog
              trigger={
                <Button type="button" variant="outline" size="sm" className="h-6 gap-1 px-2 text-xs">
                  <Pencil className="h-3 w-3" />
                  Bearbeiten
                </Button>
              }
            />
          </div>
          <div className="max-h-64 overflow-auto">
            <RdfGraphView graph={result.rdf.shapeGraph} {...suggestCanvasSize(result.rdf.shapeGraph)} />
          </div>
        </div>

        <div className="border-b px-3 py-2">
          <div className="mb-1 text-xs font-medium text-muted-foreground">
            Ist-Graph — geprüftes Gebäude/Grundstück (ziehbar)
          </div>
          <div className="max-h-64 overflow-auto">
            <RdfGraphView graph={result.rdf.dataGraph} {...suggestCanvasSize(result.rdf.dataGraph)} />
          </div>
          {!result.geschosszahl.conforming && (
            <p className="mt-1 text-xs text-destructive">
              {result.geschosszahl.excessCount} Geschoss{result.geschosszahl.excessCount === 1 ? '' : 'e'} zu viel.
            </p>
          )}
        </div>

        <div className="grid grid-cols-1 gap-2 px-3 py-2 sm:grid-cols-2">
          {result.ausnuetzung ? (
            <StatCard
              label="Ausnützungsziffer"
              ist={result.ausnuetzung.ist}
              soll={result.ausnuetzung.soll}
              conforming={result.ausnuetzung.conforming}
              unit=""
            />
          ) : (
            result.dichteArt === 'BMZ' ? (
              <div className="rounded-md border border-dashed px-3 py-2 text-xs text-muted-foreground">
                Für diese Parzelle gilt die Baumassenziffer, nicht die Ausnützungsziffer.
              </div>
            ) : (
              <div className="rounded-md border border-dashed px-3 py-2 text-xs text-muted-foreground">
                Ausnützungsziffer nicht geprüft — Grundstücksfläche fehlt (<code>grundstuecksflaeche</code>).
              </div>
            )
          )}

          {result.baumassenziffer ? (
            <StatCard
              label="Baumassenziffer (§ 258 PBG)"
              ist={result.baumassenziffer.ist}
              soll={result.baumassenziffer.soll}
              conforming={result.baumassenziffer.conforming}
              unit="m³/m²"
              note={`Näherung: Hüllvolumen ${result.baumassenziffer.volumen.toFixed(0)} m³ über Modell-Höhe ±0.00 / ${result.baumassenziffer.grundstuecksflaeche.toFixed(0)} m² Grundstücksfläche. Offene Gebäudeteile nicht abgezogen.`}
            />
          ) : null}

          {result.gebaeudehoehe ? (
            <StatCard
              label="Gebäudehöhe"
              ist={result.gebaeudehoehe.ist}
              soll={result.gebaeudehoehe.soll}
              conforming={result.gebaeudehoehe.conforming}
              unit="m"
              note={
                result.gebaeudehoehe.approximate
                  ? 'Näherung: kein Terrainbezug ermittelbar, Bounding-Box-Höhe verwendet.'
                  : undefined
              }
            />
          ) : (
            <div className="rounded-md border border-dashed px-3 py-2 text-xs text-muted-foreground">
              Gebäudehöhe nicht ermittelbar (keine Geometrie-Bounds).
            </div>
          )}

          {result.fassadenhoehe ? (
            <StatCard
              label="Fassadenhöhe (§ 278 PBG)"
              ist={result.fassadenhoehe.ist}
              soll={result.fassadenhoehe.soll}
              conforming={result.fassadenhoehe.conforming}
              unit="m"
              note={
                [
                  result.fassadenhoehe.approximate ? 'Näherung: kein Terrainbezug ermittelbar.' : null,
                  result.fassadenhoehe.parapetsApplied > 0
                    ? `Brüstung/Geländer (< 1 m zurückversetzt) eingerechnet: ${result.fassadenhoehe.parapetsApplied}.`
                    : null,
                  result.fassadenhoehe.attikaZuschlagMoeglich
                    ? 'Zulässig nur, wenn die Überschreitung ein fassadenbündiges Attikageschoss ist (+3.3 m, § 280 Abs. 2 PBG).'
                    : null,
                ]
                  .filter((n): n is string => n !== null)
                  .join(' ') || undefined
              }
            />
          ) : null}


          {result.gebaeudeLaengeBreite ? (
            <>
              <StatCard label="Gebäudelänge" ist={result.gebaeudeLaengeBreite.laenge} unit="m" />
              <StatCard label="Gebäudebreite" ist={result.gebaeudeLaengeBreite.breite} unit="m" />
            </>
          ) : (
            <div className="rounded-md border border-dashed px-3 py-2 text-xs text-muted-foreground sm:col-span-2">
              Gebäudelänge/-breite nicht ermittelbar (keine Gebäude-Geometrie gefunden).
            </div>
          )}

          {result.raumhoehen ? (
            <div
              className="rounded-md border px-3 py-2 sm:col-span-2"
              style={{ borderColor: `${result.raumhoehen.nonConformingCount === 0 ? GREEN : RED}55` }}
            >
              <div className="text-xs font-medium text-muted-foreground">
                Raumhöhen (IVHB, ≥ {result.raumhoehen.thresholdMeters.toFixed(2)} m)
              </div>
              <div className="mt-0.5 flex items-baseline gap-1.5">
                <span
                  className="text-lg font-semibold"
                  style={{ color: result.raumhoehen.nonConformingCount === 0 ? GREEN : RED }}
                >
                  {result.raumhoehen.totalCount - result.raumhoehen.nonConformingCount} / {result.raumhoehen.totalCount} Räume
                </span>
                <span className="text-xs font-medium" style={{ color: result.raumhoehen.nonConformingCount === 0 ? GREEN : RED }}>
                  {result.raumhoehen.nonConformingCount === 0 ? '✓' : '✗'}
                </span>
              </div>
              {result.raumhoehen.unresolvedCount > 0 && (
                <div className="mt-0.5 text-xs text-muted-foreground">
                  {result.raumhoehen.unresolvedCount} Raum/Räume ohne auswertbare Höhe übersprungen.
                </div>
              )}
            </div>
          ) : (
            <div className="rounded-md border border-dashed px-3 py-2 text-xs text-muted-foreground sm:col-span-2">
              Raumhöhen nicht geprüft — keine IfcSpace-Elemente mit auswertbarer Höhe gefunden.
            </div>
          )}

          {result.grenzabstand ? (() => {
            const grenzabstand = result.grenzabstand;
            return (
              <div
                className="rounded-md border px-3 py-2 sm:col-span-2"
                style={{ borderColor: `${grenzabstand.conforming ? GREEN : RED}55` }}
              >
                <div className="text-xs font-medium text-muted-foreground">Grenzabstand</div>
                {!grenzabstand.insideOwnParcel && (
                  <div className="mt-0.5 text-xs font-medium" style={{ color: RED }}>
                    Gebäude liegt ausserhalb der Zielparzelle.
                  </div>
                )}
                <div className="mt-0.5 text-xs">
                  {grenzabstand.hauptwohnseite ? (
                    <span>
                      Hauptwohnseite <span className="font-medium">{grenzabstand.hauptwohnseite.label}</span>:{' '}
                      <span className="font-semibold" style={{ color: GREEN }}>
                        {grenzabstand.hauptwohnseite.distance.toFixed(2)} m
                      </span>{' '}
                      (≥ {grenzabstand.grossSoll.toFixed(2)} m)
                    </span>
                  ) : (
                    <span className="font-medium" style={{ color: RED }}>
                      Kein Nachbar erfüllt den grossen Grenzabstand ({grenzabstand.grossSoll.toFixed(2)} m).
                    </span>
                  )}
                </div>
                {grenzabstand.andereSeiten.length > 0 && (
                  <ul className="mt-1 space-y-0.5 text-xs">
                    {grenzabstand.andereSeiten.map((nb) => (
                      <li key={nb.label} style={{ color: nb.conforming ? undefined : RED }}>
                        {nb.label}: {nb.distance.toFixed(2)} m {nb.conforming ? '✓' : `✗ (< ${grenzabstand.kleinSoll.toFixed(2)} m)`}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            );
          })() : (
            <div className="rounded-md border border-dashed px-3 py-2 text-xs text-muted-foreground sm:col-span-2">
              Grenzabstand nicht geprüft — das Modell hat keine Georeferenzierung oder die Parzellen konnten nicht aus geo.admin.ch geladen werden.
            </div>
          )}
        </div>

        {result.rechtsgrundlage && (
          <p className="px-3 pb-3 text-xs text-muted-foreground">Rechtsgrundlage: {result.rechtsgrundlage}</p>
        )}

        <details className="border-t px-3 py-2">
          <summary className="cursor-pointer text-xs font-medium text-muted-foreground">
            RDF-Triples anzeigen ({result.rdf.dataTriples.length + result.rdf.shapeTriples.length} Triples, N-Triples)
          </summary>
          <div className="mt-2 space-y-2">
            <div>
              <div className="mb-1 text-[10px] font-medium uppercase text-muted-foreground">Soll-Graph (SHACL-Shapes)</div>
              <pre className="max-h-32 overflow-auto rounded bg-muted p-2 text-[10px] leading-relaxed">
                {result.rdf.shapeTriples.join('\n')}
              </pre>
            </div>
            <div>
              <div className="mb-1 text-[10px] font-medium uppercase text-muted-foreground">Ist-Graph (geprüftes Gebäude/Grundstück)</div>
              <pre className="max-h-32 overflow-auto rounded bg-muted p-2 text-[10px] leading-relaxed">
                {result.rdf.dataTriples.join('\n')}
              </pre>
            </div>
          </div>
        </details>
      </div>
    </div>
  );
}
