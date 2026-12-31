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

import { useState, type ReactNode } from 'react';
import { X, Download, Pencil, ChevronDown, ChevronRight } from 'lucide-react';
import { useBaurechtCheckGraphStore } from '@/hooks/baurechtCheckGraphStore';
import { RdfGraphView } from './RdfGraphView';
import { GrenzabstandPlan } from './GrenzabstandPlan';
import { HoehenSchema } from './HoehenSchema';
import { suggestCanvasSize } from '@/lib/rdf/graphLayout';
import { SollGraphEditorDialog } from './SollGraphEditorDialog';
import { Button } from '@/components/ui/button';
import { useVerschiebbar } from './useVerschiebbar';
import { BaurechtKlartext, KlartextAktionen } from './BaurechtKlartext';
import { giebelGrenzeText } from '@/lib/geo/giebelfassade';

const RED = '#ef4444';
const GREEN = '#22c55e';
const NEUTRAL = '#818cf8';
const AMBER = '#f59e0b';

/** A title that folds its content away (the graphs take much room). `extra` stays visible next to the title. */
function Einklappbar({
  titel,
  offen = true,
  extra,
  children,
}: {
  titel: string;
  offen?: boolean;
  extra?: ReactNode;
  children: ReactNode;
}) {
  const [auf, setAuf] = useState(offen);
  const Pfeil = auf ? ChevronDown : ChevronRight;
  return (
    <div>
      <div className="mb-1 flex items-center justify-between gap-2">
        <button
          type="button"
          className="flex items-center gap-1 text-left text-xs font-medium text-muted-foreground hover:text-foreground"
          aria-expanded={auf}
          onClick={() => setAuf(!auf)}
        >
          <Pfeil className="h-3 w-3 shrink-0" />
          {titel}
        </button>
        {extra}
      </div>
      {auf && children}
    </div>
  );
}

/** Compact ist/soll stat card for a whole-building aggregate metric — no
 *  single element to anchor a node-link diagram to, unlike Geschosszahl's
 *  excess-storeys or Höhenprüfung's per-room results.
 *  `knapp`: the value lies within its measurement uncertainty of the limit, so the verdict
 *  cannot be decided; the card says so instead of showing a clear pass or fail. */
function StatCard({
  label,
  ist,
  soll,
  conforming,
  knapp,
  unit,
  fractionDigits = 2,
  note,
  minimum = false,
}: {
  label: string;
  ist: number;
  soll?: number;
  conforming?: boolean;
  knapp?: boolean;
  unit: string;
  fractionDigits?: number;
  note?: string;
  /** The Soll is a minimum (Gebäudeabstand, Grünflächenziffer): «erforderlich» instead of «zulässig». */
  minimum?: boolean;
}) {
  const color = knapp ? AMBER : conforming === undefined ? NEUTRAL : conforming ? GREEN : RED;
  return (
    <div className="rounded-md border px-3 py-2" style={{ borderColor: `${color}55` }}>
      <div className="text-xs font-medium text-muted-foreground">{label}</div>
      <div className="mt-0.5 flex items-baseline gap-1.5">
        <span className="text-lg font-semibold" style={{ color }}>
          {ist.toFixed(fractionDigits)} {unit}
        </span>
        {soll !== undefined && (
          <span className="text-xs text-muted-foreground">
            / {soll.toFixed(fractionDigits)} {unit} {minimum ? 'erforderlich' : 'zulässig'}
          </span>
        )}
        {conforming !== undefined && (
          <span className="text-xs font-medium" style={{ color }}>
            {knapp ? '≈ knapp' : conforming ? '✓' : '✗'}
          </span>
        )}
      </div>
      {knapp && (
        <div className="mt-0.5 text-xs" style={{ color: AMBER }}>
          Nur wenige Dezimeter vom Grenzwert: innerhalb der Messunsicherheit, das Urteil ist nicht sicher.
        </div>
      )}
      {soll === undefined && (
        <div className="mt-0.5 text-xs text-muted-foreground">
          Kein Grenzwert in der Antwort des Baurechtsbots — nur Ist-Wert. Den Grund nennt der Prüfumfang weiter unten.
        </div>
      )}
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
  const { panelRef, panelStyle, griff } = useVerschiebbar('ifc-lite.baurechtPanelPosition');

  if (!visible || !result) return null;

  return (
    <div
      ref={panelRef}
      style={panelStyle}
      className="fixed bottom-4 left-4 z-40 flex max-h-[min(80vh,calc(100dvh-15rem))] w-[min(94vw,620px)] flex-col overflow-hidden rounded-lg border bg-popover text-popover-foreground shadow-xl"
    >
      <div className="flex items-center justify-between border-b px-3 py-2" {...griff}>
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
        {[
          { titel: 'Hinweise zum Soll-Graph (Plausibilität)', hinweise: result.sollHinweise },
          { titel: 'Hinweise zu den Messwerten (Plausibilität)', hinweise: result.istHinweise },
        ].map(
          ({ titel, hinweise }) =>
            hinweise &&
            hinweise.length > 0 && (
              <div
                key={titel}
                className="border-b bg-amber-50 px-3 py-2 text-xs text-amber-900 dark:bg-amber-950/30 dark:text-amber-200"
              >
                <div className="mb-1 font-medium">{titel}</div>
                <ul className="list-disc space-y-0.5 pl-4">
                  {hinweise.map((h) => (
                    <li key={h.message}>{h.message}</li>
                  ))}
                </ul>
              </div>
            ),
        )}
        <div className="border-b px-3 py-2">
          <Einklappbar
            titel="Klartext — alle Messwerte und Elemente zum Nachvergleichen"
            offen={false}
            extra={<KlartextAktionen result={result} />}
          >
            <BaurechtKlartext result={result} />
          </Einklappbar>
        </div>
        {result.rdf.rechtGraph.nodes.length > 0 && (
          <div className="border-b px-3 py-2">
            <Einklappbar titel="Recht — Zonen mit Grenzwerten und ihre Beziehung zur Parzelle (ziehbar)" offen={false}>
              <p className="mb-1 text-[11px] text-muted-foreground">
                Die Grenzwerte hängen an der Zone, nicht an der Regel. Der Grenzwert gilt für ein Gebäude über die Kette
                Gebäude → steht auf → Grundstück → massgebende Zone.
              </p>
              <div className="max-h-64 overflow-auto">
                <RdfGraphView graph={result.rdf.rechtGraph} {...suggestCanvasSize(result.rdf.rechtGraph)} />
              </div>
            </Einklappbar>
          </div>
        )}

        <div className="border-b px-3 py-2">
          <Einklappbar
            titel="Soll-Graph — Atlas-Format: SHACL-Shapes mit Zahlen (ziehbar)"
            offen={false}
            extra={
              <SollGraphEditorDialog
                trigger={
                  <Button type="button" variant="outline" size="sm" className="h-6 gap-1 px-2 text-xs">
                    <Pencil className="h-3 w-3" />
                    Bearbeiten
                  </Button>
                }
              />
            }
          >
            <div className="max-h-64 overflow-auto">
              <RdfGraphView graph={result.rdf.shapeGraph} {...suggestCanvasSize(result.rdf.shapeGraph)} />
            </div>
          </Einklappbar>
        </div>

        <div className="border-b px-3 py-2">
          <Einklappbar titel="Ist-Graph — geprüftes Gebäude/Grundstück (ziehbar)" offen={false}>
            <div className="max-h-64 overflow-auto">
              <RdfGraphView graph={result.rdf.dataGraph} {...suggestCanvasSize(result.rdf.dataGraph)} />
            </div>
          </Einklappbar>
        </div>

        <div className="grid grid-cols-1 gap-2 px-3 py-2 sm:grid-cols-2">
          {(() => {
            const gz = result.geschosszahl;
            const color = gz.conforming ? GREEN : RED;
            return (
              <div className="rounded-md border px-3 py-2 sm:col-span-2" style={{ borderColor: `${color}55` }}>
                <div className="text-xs font-medium text-muted-foreground">Vollgeschosse</div>
                <div className="mt-0.5 flex items-baseline gap-1.5">
                  <span className="text-lg font-semibold" style={{ color }}>
                    {gz.actualCount}
                  </span>
                  <span className="text-xs text-muted-foreground">/ {gz.zulaessigeVollgeschosse} zulässig</span>
                  <span className="text-xs font-medium" style={{ color }}>
                    {gz.conforming ? '✓' : `✗ (${gz.excessCount} zu viel)`}
                  </span>
                </div>
                {gz.geschosse && gz.geschosse.length > 0 && (
                  <ul className="mt-1 space-y-0.5 text-xs">
                    {gz.geschosse.map((g, i) => (
                      <li key={`${g.gebaeude ?? ''}${g.name}${i}`} className={g.zaehlt ? undefined : 'text-muted-foreground'}>
                        {g.gebaeude ? `${g.gebaeude}: ` : ''}«{g.name}» — {g.art}, {g.zaehlt ? 'zählt' : 'zählt nicht'}{' '}
                        <span className="text-muted-foreground">({g.grund})</span>
                      </li>
                    ))}
                  </ul>
                )}
                <div className="mt-1 text-[11px] text-muted-foreground">
                  Untergeschoss {gz.untergeschossAngerechnet ? 'angerechnet' : 'nicht angerechnet'}.
                </div>
                {result.geschossHinweise?.map((h) => (
                  <p key={h} className="mt-1 text-xs text-amber-700 dark:text-amber-400">
                    {h}
                  </p>
                ))}
              </div>
            );
          })()}
          {result.ausnuetzung ? (
            <StatCard
              label="Ausnützungsziffer"
              ist={result.ausnuetzung.ist}
              soll={result.ausnuetzung.soll}
              conforming={result.ausnuetzung.conforming}
              unit=""
              note={
                result.ausnuetzung.normalgeschossflaeche !== undefined
                  ? `Dach-, Attika- und Untergeschosse zählen nur oberhalb der Normalgeschossfläche (${result.ausnuetzung.normalgeschossflaeche.toFixed(1)} m² je Geschoss = Grundstücksfläche × AZ ÷ Vollgeschosse, § 255 Abs. 3 PBG)${
                      result.ausnuetzung.flaecheGekuerzt ? `; ${result.ausnuetzung.flaecheGekuerzt.toFixed(1)} m² zählen deshalb nicht` : ''
                    }.`
                  : undefined
              }
            />
          ) : result.dichteArt === 'BMZ' ? (
            <div className="rounded-md border border-dashed px-3 py-2 text-xs text-muted-foreground">
              Für diese Parzelle gilt laut Baurechtsbot die Baumassenziffer, nicht die Ausnützungsziffer.
            </div>
          ) : result.dichteArt === 'AZ' ? (
            <div className="rounded-md border border-dashed px-3 py-2 text-xs text-muted-foreground">
              Ausnützungsziffer nicht geprüft — Grundstücksfläche fehlt (<code>grundstuecksflaeche</code>).
            </div>
          ) : !result.baumassenziffer ? (
            <div className="rounded-md border border-dashed px-3 py-2 text-xs text-muted-foreground sm:col-span-2">
              Ausnützungs- und Baumassenziffer nicht geprüft — der Baurechtsbot nennt keine von beiden (der Nutzungsplan entscheidet das nicht).
            </div>
          ) : null}

          {result.baumassenziffer ? (
            <StatCard
              label="Baumassenziffer (§ 258 PBG)"
              ist={result.baumassenziffer.ist}
              soll={result.baumassenziffer.soll}
              conforming={result.baumassenziffer.conforming}
              unit="m³/m²"
              note={`Näherung: Hüllvolumen ${result.baumassenziffer.volumen.toFixed(0)} m³ über dem Gelände / ${result.baumassenziffer.grundstuecksflaeche.toFixed(0)} m² Grundstücksfläche. ${
                result.baumassenziffer.offeneTeile
                  ? `Offene Gebäudeteile (weniger als zur Hälfte umschlossen, § 258 Abs. 3 PBG) nicht angerechnet: ${result.baumassenziffer.offeneTeile.volumen.toFixed(0)} m³ auf ${result.baumassenziffer.offeneTeile.flaeche.toFixed(0)} m².`
                  : result.baumassenziffer.offeneTeileVerworfen
                    ? 'Offene Gebäudeteile nicht abgezogen: das Modell hat dafür zu wenige Wände (der abzuziehende Anteil wäre über 40 %).'
                    : 'Keine offenen Gebäudeteile erkannt.'
              }`}
            />
          ) : null}

          {result.ueberbauungsziffer ? (
            <StatCard
              label="Überbauungsziffer (§ 256 PBG)"
              ist={result.ueberbauungsziffer.ist}
              soll={result.ueberbauungsziffer.soll}
              conforming={result.ueberbauungsziffer.conforming}
              unit=""
              note={`Gebäudefläche ${result.ueberbauungsziffer.gebaeudeflaeche.toFixed(0)} m² (innerhalb der projizierten Fassadenlinie${
                result.ueberbauungsziffer.ausFassadenflucht ? '' : '; ohne Wände: konvexe Hülle, tendenziell zu gross'
              }) / ${result.ueberbauungsziffer.grundstuecksflaeche.toFixed(0)} m² Grundstücksfläche.`}
            />
          ) : null}

          {result.gruenflaechenziffer ? (
            <StatCard
              label="Grünflächenziffer (IVHB 8.5)"
              ist={result.gruenflaechenziffer.ist}
              soll={result.gruenflaechenziffer.soll}
              conforming={result.gruenflaechenziffer.conforming}
              minimum
              unit=""
              note={`Grünfläche ${result.gruenflaechenziffer.gruenflaeche.toFixed(0)} m² / ${result.gruenflaechenziffer.grundstuecksflaeche.toFixed(0)} m² Parzelle, ohne die vom Gebäude überdeckte Fläche. Näherung aus der heutigen Bodenbedeckung.`}
            />
          ) : null}

          {result.gebaeudeabstand ? (
            <StatCard
              label="Gebäudeabstand (IVHB 5.3)"
              ist={result.gebaeudeabstand.ist}
              soll={result.gebaeudeabstand.soll}
              conforming={result.gebaeudeabstand.conforming}
              minimum
              unit="m"
              note={`Zum nächsten Nachbargebäude «${result.gebaeudeabstand.nachbar}»${
                result.gebaeudeabstand.weitere > 0 ? ` (${result.gebaeudeabstand.weitere} weitere im Umkreis)` : ''
              }; Bestand der amtlichen Vermessung.`}
            />
          ) : null}

          {result.umgebungsHinweise?.map((h) => (
            <div key={h} className="rounded-md border border-dashed px-3 py-2 text-xs text-muted-foreground">
              {h}
            </div>
          ))}

          {result.gebaeudehoehe ? (
            <StatCard
              label="Gebäudehöhe"
              ist={result.gebaeudehoehe.ist}
              soll={result.gebaeudehoehe.soll}
              conforming={result.gebaeudehoehe.conforming}
              knapp={result.gebaeudehoehe.knapp}
              unit="m"
              note={
                result.gebaeudehoehe.approximate
                  ? `Näherung: kein Terrainbezug ermittelbar, Bounding-Box-Höhe verwendet.${result.terrainFehler ? ` ${result.terrainFehler}` : ''}`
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
              knapp={result.fassadenhoehe.knapp}
              unit="m"
              note={
                [
                  result.fassadenhoehe.approximate ? `Näherung: kein Terrainbezug ermittelbar.${result.terrainFehler ? ` ${result.terrainFehler}` : ''}` : null,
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

          {result.giebelfassade ? (
            <StatCard
              label="Fassadenhöhe giebelseitig (§ 280 Abs. 1 PBG)"
              ist={result.giebelfassade.ist}
              soll={result.giebelfassade.soll}
              conforming={result.giebelfassade.conforming}
              unit="m"
              note={`First der Giebelwand (${result.giebelfassade.breiteM.toFixed(1)} m breit) über dem Gelände darunter, gemessen in der Wandmitte. ${giebelGrenzeText(result.giebelfassade)}`}
            />
          ) : null}

          {result.kleinbauten?.map((k) => (
            <StatCard
              key={k.name}
              label={`Grenzabstand ${k.art === 'kleinbaute' ? 'Kleinbaute' : 'Anbaute'} «${k.name}»`}
              ist={k.ist}
              soll={k.soll}
              conforming={k.conforming}
              minimum
              unit="m"
              note={`Kleinster Abstand zur Grenze; ${k.flaeche.toFixed(0)} m² Grundfläche, gegen das Mass der BZO für Kleinbauten und Anbauten (§ 2a ABV). Gilt nur, wenn das Gebäude ausschliesslich Nebennutzflächen enthält; das ist aus dem Modell nicht prüfbar.`}
            />
          ))}

          {result.geschossgrenzen?.map((g) => (
            <StatCard
              key={g.label}
              label={g.label}
              ist={g.ist}
              soll={g.soll}
              conforming={g.conforming}
              knapp={g.knapp}
              unit={g.einheit}
              fractionDigits={g.stellen}
            />
          ))}

          {result.gebaeudeLaengeBreite ? (
            <>
              <StatCard
                label="Gebäudelänge"
                ist={result.gebaeudeLaengeBreite.laenge}
                soll={result.gebaeudeLaengeBreite.laengeSoll}
                conforming={result.gebaeudeLaengeBreite.laengeConforming}
                unit="m"
              />
              <StatCard
                label="Gebäudebreite"
                ist={result.gebaeudeLaengeBreite.breite}
                soll={result.gebaeudeLaengeBreite.breiteSoll}
                conforming={result.gebaeudeLaengeBreite.breiteConforming}
                unit="m"
              />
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
                      <span className="font-semibold" style={{ color: grenzabstand.hauptwohnseite.knapp ? AMBER : GREEN }}>
                        {grenzabstand.hauptwohnseite.distance.toFixed(2)} m
                      </span>{' '}
                      (≥ {grenzabstand.grossSoll.toFixed(2)} m){grenzabstand.hauptwohnseite.knapp ? ' ≈ knapp (innerhalb der Messunsicherheit)' : ''}
                    </span>
                  ) : (
                    <span className="font-medium" style={{ color: RED }}>
                      Kein Nachbar erfüllt den grossen Grenzabstand ({grenzabstand.grossSoll.toFixed(2)} m).
                    </span>
                  )}
                </div>
                {grenzabstand.plan && (
                  <div className="mt-2">
                    <Einklappbar titel="Lageplan Grenzabstand">
                      <GrenzabstandPlan daten={grenzabstand.plan} />
                      <div className="mt-0.5 text-[11px] text-muted-foreground">
                        Norden oben: Zielparzelle gestrichelt, Gebäude blau, Nachbarparzellen grau; grün = Grenzabstand eingehalten, rot = zu klein
                        {grenzabstand.plan.baulinien && grenzabstand.plan.baulinien.length > 0 ? '; Baulinien orange, Waldabstand violett, Gewässer türkis strichpunktiert (rot = überschritten)' : ''}.
                      </div>
                    </Einklappbar>
                  </div>
                )}
                <div className="mt-1 text-[11px] text-muted-foreground">
                  {result.fassadenflucht
                    ? result.fassadenflucht.streng
                      ? 'Gemessen am ganzen Baukörper (strenge Lesart): Dach, Dachvorsprünge, Balkone und Vorbauten zählen voll mit.'
                      : `Gemessen an der Fassadenflucht (§ 6 ABV) aus Wänden, Dach und übrigen Bauteilen: ${[
                          result.fassadenflucht.dachvorspruenge > 0 ? 'Dachvorsprünge bis 2 m' : '',
                          result.fassadenflucht.teileAusgenommen > 0 ? `${result.fassadenflucht.teileAusgenommen} Vorbau/Balkon (bis 2 m, höchstens halbe Fassade)` : '',
                          result.fassadenflucht.vorspruenge > 0 ? `${result.fassadenflucht.vorspruenge} vorspringende Gebäudeteile` : '',
                          result.fassadenflucht.ruecksprunge > 0 ? `${result.fassadenflucht.ruecksprunge} unbedeutende Rücksprünge` : '',
                        ]
                          .filter(Boolean)
                          .join(', ') || 'nichts'} nicht berücksichtigt (§§ 6c, 6d ABV)${
                          result.fassadenflucht.bauteileEingerechnet > 0
                            ? `; ${result.fassadenflucht.bauteileEingerechnet} Dach-/Bauteil(e) ragen weiter hinaus und zählen mit`
                            : ''
                        }.`
                    : 'Fassadenflucht nicht bestimmbar (keine Wände): konvexe Hülle aller Bauteile, Balkone und Dachvorsprünge zählen mit.'}
                </div>
                {grenzabstand.andereSeiten.length > 0 && (
                  <ul className="mt-1 space-y-0.5 text-xs">
                    {grenzabstand.andereSeiten.map((nb) => (
                      <li key={nb.label} style={{ color: nb.knapp ? AMBER : nb.conforming ? undefined : RED }}>
                        {nb.label}: {nb.distance.toFixed(2)} m{' '}
                        {nb.knapp ? '≈ knapp (innerhalb der Messunsicherheit)' : nb.conforming ? '✓' : `✗ (< ${grenzabstand.kleinSoll.toFixed(2)} m)`}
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

          {result.baulinien ? (() => {
            const bl = result.baulinien;
            return (
              <div
                className="rounded-md border px-3 py-2 sm:col-span-2"
                style={{ borderColor: `${bl.verletzt ? RED : GREEN}55` }}
              >
                <div className="text-xs font-medium text-muted-foreground">Baulinien und Abstandslinien (Wald, Gewässer)</div>
                <div className="mt-0.5 text-xs">
                  {bl.linien.length === 0 ? (
                    <span>Keine Baulinie, Waldabstands- oder Gewässerlinie im Umkreis von 25 m um das Gebäude ({bl.quelle}).</span>
                  ) : bl.verletzt ? (
                    <span className="font-medium" style={{ color: RED }}>
                      Das Gebäude ragt über eine Linie auf die Seite mit Bauverbot oder in den Gewässerraum.
                    </span>
                  ) : (
                    <span className="font-medium" style={{ color: GREEN }}>
                      Keine Linie überschritten — nächste in {Math.min(...bl.linien.map((l) => l.abstand)).toFixed(2)} m.
                    </span>
                  )}
                </div>
                {bl.linien.length > 0 && (
                  <ul className="mt-1 space-y-0.5 text-xs">
                    {bl.linien.slice(0, 6).map((l, i) => (
                      <li key={`${l.art}${i}`} style={{ color: l.verletzt ? RED : undefined }}>
                        {l.art}
                        {l.gemeinde ? ` (${l.gemeinde})` : ''}: {l.abstand.toFixed(2)} m{' '}
                        {l.verletzt ? `✗ (Gebäude ${l.eindringtiefe > 0 ? `${l.eindringtiefe.toFixed(2)} m ` : ''}${l.kategorie === 'gewaesserraum' ? 'im Gewässerraum' : 'über der Linie'})` : '✓'}
                        {l.dokument && (
                          <>
                            {' '}
                            <a href={l.dokument} target="_blank" rel="noreferrer" className="underline">
                              Plan
                            </a>
                          </>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
                {!result.grenzabstand?.plan && bl.plan.gebaeude.length >= 3 && (
                  <div className="mt-2">
                    <Einklappbar titel="Lageplan Baulinien">
                      <GrenzabstandPlan
                        daten={{ gebaeude: bl.plan.gebaeude, eigene: bl.plan.eigene, nachbarn: [], linien: [], baulinien: bl.plan.linien }}
                      />
                      <div className="mt-0.5 text-[11px] text-muted-foreground">
                        Norden oben: Gebäude blau, Zielparzelle gestrichelt; strichpunktiert: Baulinien orange, Waldabstand violett, Gewässer türkis (rot = überschritten).
                      </div>
                    </Einklappbar>
                  </div>
                )}
                <div className="mt-1 text-[11px] text-muted-foreground">
                  Geometrie gegen die Linien und den Gewässerraum ({bl.quelle}); Ausnahmen (Näherbaurecht, Baubereich, Ausnahmen im Gewässerraum) sind nicht berücksichtigt.
                </div>
              </div>
            );
          })() : (
            <div className="rounded-md border border-dashed px-3 py-2 text-xs text-muted-foreground sm:col-span-2">
              Baulinien, Waldabstand und Gewässerlinien nicht geprüft — nur im Kanton Zürich verfügbar und nur mit Georeferenzierung des Modells.
            </div>
          )}
        </div>

        {result.bauart && (
          <div className="px-3 pb-2 text-xs">
            <div className="rounded-md border px-3 py-2" style={{ borderColor: `${AMBER}66` }}>
              <span className="font-medium">{result.bauart.art}:</span> {result.bauart.grund}. Für solche Bauten gelten andere Regeln (Abstände,
              Zahl der Geschosse, Höhen); die Prüfung rechnet das Gebäude hier trotzdem wie ein gewöhnliches.
            </div>
          </div>
        )}

        {result.hoehenschema && (result.hoehenschema.gesamt || result.hoehenschema.fassade) && (
          <div className="px-3 pb-2">
            <Einklappbar titel="Höhenschema — Gesamt-, Fassaden- und Kniestockhöhe">
              <HoehenSchema daten={result.hoehenschema} />
              <div className="mt-0.5 text-[11px] text-muted-foreground">
                Seitenansicht: Mass über dem {result.hoehenschema.bezug === 'terrain' ? 'massgebenden Terrain' : 'Modell-Nullpunkt ±0.00'};
                durchgezogen = gemessen, gestrichelt = zulässig; grün = eingehalten, rot = überschritten.
                {result.dachaufbautenAusgenommen
                  ? ` ${result.dachaufbautenAusgenommen} technisch bedingte(r) Dachaufbau(ten) (Kamin, Solar, Lüftung) nicht mitgemessen (IVHB 5.1).`
                  : ''}
              </div>
            </Einklappbar>
          </div>
        )}

        {result.gebaeude && result.gebaeude.length > 1 && (
          <div className="px-3 pb-2 text-xs">
            <div className="mb-1 font-medium text-muted-foreground">
              Gebäude auf der Parzelle ({result.gebaeude.length}) — jedes für sich geprüft; die Kacheln oben zeigen den ungünstigsten Fall,
              Ausnützung und Baumassenziffer die Summe.
            </div>
            <table className="w-full border-collapse">
              <thead>
                <tr className="text-left text-muted-foreground">
                  <th className="pr-2 font-medium">Gebäude</th>
                  <th className="pr-2 font-medium">Vollgeschosse</th>
                  <th className="pr-2 font-medium">Gesamthöhe</th>
                  <th className="pr-2 font-medium">Fassadenhöhe</th>
                  <th className="pr-2 font-medium">Länge × Breite</th>
                  <th className="pr-2 font-medium">Kleinster Grenzabstand</th>
                </tr>
              </thead>
              <tbody>
                {result.gebaeude.map((g) => {
                  const wert = (v: { ist: number; conforming?: boolean } | undefined, einheit: string) =>
                    v ? (
                      <span style={{ color: v.conforming === false ? RED : undefined }}>
                        {v.ist.toFixed(2)} {einheit} {v.conforming === false ? '✗' : v.conforming ? '✓' : ''}
                      </span>
                    ) : (
                      '–'
                    );
                  return (
                    <tr key={g.id} className="border-t">
                      <td className="pr-2 py-0.5 font-medium">{g.name || g.id}</td>
                      <td className="pr-2" style={{ color: g.vollgeschosse.conforming ? undefined : RED }}>
                        {g.vollgeschosse.ist} {g.vollgeschosse.conforming ? '' : '✗'}
                      </td>
                      <td className="pr-2">{wert(g.gesamthoehe, 'm')}</td>
                      <td className="pr-2">{wert(g.fassadenhoehe, 'm')}</td>
                      <td className="pr-2">
                        {g.laenge !== undefined && g.breite !== undefined ? `${g.laenge.toFixed(1)} × ${g.breite.toFixed(1)} m` : '–'}
                      </td>
                      <td className="pr-2">{wert(g.kleinsterGrenzabstand, 'm')}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {result.gebaeudeOhneGeschosse && result.gebaeudeOhneGeschosse.length > 0 && (
          <p className="px-3 pb-2 text-xs text-muted-foreground">
            Nicht geprüft (ohne Geschosse): {result.gebaeudeOhneGeschosse.join(', ')}.
          </p>
        )}

        {result.ausgeschlosseneGebaeude && result.ausgeschlosseneGebaeude.length > 0 && (
          <p className="px-3 pb-2 text-xs text-muted-foreground">
            Geprüft werden nur die Gebäude auf der Zielparzelle. Nicht geprüft ({result.ausgeschlosseneGebaeude.length}, stehen auf
            anderen Parzellen): {result.ausgeschlosseneGebaeude.join(', ')}.
          </p>
        )}

        {result.flaechenHinweis && <p className="px-3 pb-2 text-xs text-muted-foreground">{result.flaechenHinweis}</p>}
        {result.hoehenbezugHinweis && <p className="px-3 pb-2 text-xs text-muted-foreground">{result.hoehenbezugHinweis}</p>}

        {result.umfang && result.umfang.length > 0 && (
          <details className="px-3 pb-2 text-xs" open>
            <summary className="cursor-pointer font-medium text-muted-foreground">
              Prüfumfang — {result.umfang.filter((e) => e.status === 'geprueft').length} von {result.umfang.length} Grössen geprüft
            </summary>
            <ul className="mt-1 space-y-0.5">
              {result.umfang.map((e) => (
                <li key={e.key} className="flex gap-1.5">
                  <span
                    className={
                      e.status === 'geprueft'
                        ? 'text-green-700 dark:text-green-400'
                        : e.status === 'nicht-messbar' || e.atlasArt === 'nicht-gefunden' || e.atlasArt === 'anderer-begriff'
                          ? 'text-amber-600'
                          : 'text-muted-foreground'
                    }
                    title={
                      e.status === 'geprueft'
                        ? 'geprüft'
                        : e.status === 'nicht-messbar'
                          ? 'Grenzwert da, aber nicht messbar'
                          : e.status === 'nicht-anwendbar'
                            ? 'hier nicht anwendbar'
                            : 'kein Grenzwert'
                    }
                  >
                    {e.status === 'geprueft'
                      ? '✓'
                      : e.status === 'nicht-messbar' || e.atlasArt === 'nicht-gefunden' || e.atlasArt === 'anderer-begriff'
                        ? '!'
                        : '–'}
                  </span>
                  <span>
                    <span className="font-medium text-foreground">{e.label}:</span>{' '}
                    <span className="text-muted-foreground">{e.erklaerung}</span>
                  </span>
                </li>
              ))}
            </ul>
            {result.ohneGrenzwert && (
              <p className="mt-1 text-muted-foreground">
                <span className="font-medium text-foreground">Baurechtsbot zu den fehlenden Grenzwerten:</span> {result.ohneGrenzwert}
              </p>
            )}
          </details>
        )}

        {result.begruendungen && result.begruendungen.length > 0 && (
          <div className="px-3 pb-2 text-xs">
            <div className="mb-1 font-medium text-muted-foreground">Begründung — woher der Grenzwert kommt</div>
            {[
              { key: 'verletzt', titel: null as string | null, eintraege: result.begruendungen.filter((b) => b.verletzt) },
              // Within the measurement uncertainty of the limit: not decidable, shown before the clear passes.
              { key: 'knapp', titel: null as string | null, eintraege: result.begruendungen.filter((b) => !b.verletzt && b.knapp) },
              { key: 'ok', titel: 'Eingehalten', eintraege: result.begruendungen.filter((b) => !b.verletzt && !b.knapp) },
            ].map(
              ({ key, titel, eintraege }) =>
                eintraege.length > 0 &&
                (() => {
                  const liste = (
                    <ul className="space-y-1">
                      {eintraege.map((b) => {
                        const zahl = (v: number) => (Number.isInteger(v) ? String(v) : v.toFixed(2));
                        const einheit = b.einheit ? ` ${b.einheit}` : '';
                        const vergleich = b.verletzt
                          ? b.vergleich === 'max'
                            ? `${zahl(b.ist)}${einheit} > ${zahl(b.grenze)}${einheit} (höchstens)`
                            : `${zahl(b.ist)}${einheit} < ${zahl(b.grenze)}${einheit} (mindestens)`
                          : b.vergleich === 'max'
                            ? `${zahl(b.ist)}${einheit} ≤ ${zahl(b.grenze)}${einheit}`
                            : `${zahl(b.ist)}${einheit} ≥ ${zahl(b.grenze)}${einheit}`;
                        return (
                          <li key={b.label} className="rounded border px-2 py-1">
                            <div>
                              <span className={b.verletzt ? 'text-destructive' : b.knapp ? 'text-amber-600' : 'text-green-700 dark:text-green-400'}>
                                {b.verletzt ? '✗' : b.knapp ? '≈' : '✓'}
                              </span>{' '}
                              <span className="font-medium text-foreground">{b.label}:</span> {vergleich}
                              {b.knapp && b.unsicherheit !== undefined && (
                                <span className="text-amber-600">
                                  {' '}
                                  — knapp: innerhalb der Messunsicherheit (± {zahl(b.unsicherheit)}{einheit}), das Urteil ist nicht sicher
                                </span>
                              )}
                            </div>
                            <div className="text-muted-foreground">
                              {b.kette.map((k) => (k.beziehung ? `${k.beziehung} → ${k.ding}` : k.ding)).join(' → ')}
                            </div>
                            <div className="text-muted-foreground">
                              {b.quelle ? `Quelle: ${b.quelle}` : ''}
                              {b.ersatz ? ' (ersatzweise, weil der Baurechtsbot keinen Wert nennt)' : ''}
                              {b.normen.length > 0 ? ` · ${b.normen.join('; ')}` : ''}
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  );
                  return titel === null ? (
                    <div key={key} className="mb-1">{liste}</div>
                  ) : (
                    <details key={titel} className="mt-1">
                      <summary className="cursor-pointer text-muted-foreground">
                        {titel} ({eintraege.length})
                      </summary>
                      <div className="mt-1">{liste}</div>
                    </details>
                  );
                })(),
            )}
          </div>
        )}

        {result.gis && result.gis.zonen.length > 0 && (
          <div className="px-3 pb-2 text-xs text-muted-foreground">
            <div className="font-medium">Nutzungsplanung (GIS-ZH) — unabhängige Gegenprobe</div>
            <ul className="list-disc pl-4">
              {result.gis.zonen.map((z) => {
                const grenzen = [
                  z.limits.vollgeschosse !== undefined ? `Vollgeschosse ${z.limits.vollgeschosse}` : null,
                  z.limits.ausnuetzungsziffer !== undefined ? `AZ ${Math.round(z.limits.ausnuetzungsziffer * 100)} %` : null,
                  z.limits.fassadenHoeheTraufseitig !== undefined ? `Fassadenhöhe traufseitig ${z.limits.fassadenHoeheTraufseitig} m` : null,
                  z.limits.dachgeschosse !== undefined ? `Dachgeschosse ${z.limits.dachgeschosse}` : null,
                  z.limits.attikageschosse !== undefined ? `Attikageschosse ${z.limits.attikageschosse}` : null,
                  z.limits.untergeschosse !== undefined ? `Untergeschosse ${z.limits.untergeschosse}` : null,
                ].filter(Boolean);
                return (
                  <li key={z.code + z.bezeichnung}>
                    {z.bezeichnung || z.code} · {Math.round(z.anteil * 100)} % der Parzelle
                    {grenzen.length > 0 ? ` · ${grenzen.join(', ')}` : ' · keine Grenzwerte im Nutzungsplan erfasst'}
                  </li>
                );
              })}
            </ul>
            <div>Parzellenfläche laut Kataster: {Math.round(result.gis.parzellenFlaecheM2)} m².</div>
          </div>
        )}

        {result.terrain && (
          <p className="px-3 pb-2 text-xs text-muted-foreground">
            Terrain: {result.terrain.quelle}
            {result.terrain.punkte > 0 && `, ${result.terrain.punkte} ${result.terrain.punkte === 1 ? 'Punkt' : 'Punkte'}`}
            {result.terrain.hoeheMax - result.terrain.hoeheMin >= 0.05
              ? `, ${result.terrain.hoeheMin.toFixed(1)}–${result.terrain.hoeheMax.toFixed(1)} m ü. M. (Gefälle am Bauplatz ${(result.terrain.hoeheMax - result.terrain.hoeheMin).toFixed(1)} m)`
              : `, ${result.terrain.hoeheMin.toFixed(1)} m ü. M.`}
            . Höhen sind gegen das Terrain unter dem jeweiligen Gebäudeteil gemessen; das Höhenmodell zeigt das heutige Gelände, nicht zwingend den gewachsenen Boden.
            {result.terrain.modellNullUeberTerrainM !== undefined && Math.abs(result.terrain.modellNullUeberTerrainM) > 2.5 && (
              <>
                {' '}
                Der Modell-Nullpunkt liegt {Math.abs(result.terrain.modellNullUeberTerrainM).toFixed(1)} m{' '}
                {result.terrain.modellNullUeberTerrainM > 0 ? 'über' : 'unter'} dem Gelände. Wurde das Modell in der Kartenansicht auf die
                3D-Oberfläche (Gebäude, Bäume) gesetzt, stammt die Höhe der Georeferenzierung von dort. Für die Prüfung die Höhe der
                Georeferenzierung auf ca. {((result.terrain.hoeheMin + result.terrain.hoeheMax) / 2).toFixed(1)} m ü. M. setzen.
              </>
            )}
          </p>
        )}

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
