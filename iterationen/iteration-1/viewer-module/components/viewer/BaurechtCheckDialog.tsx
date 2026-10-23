/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

/**
 * Paste-in entry point for the Baurecht check: the user pastes a
 * Baurechtsbot JSON-LD answer (Geschosszahl / Ausnützungsziffer /
 * Gebäudehöhe rules for one address) and the dialog parses it, then hands
 * it to `useBaurechtCheck` — which also checks every room's Raumhöhe
 * against the fixed 2.40 m IVHB threshold, and measures Gebäudelänge/-breite,
 * in the same run.
 */

import { useEffect, useRef, useState } from 'react';
import { Check, Copy } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { toast } from '@/components/ui/toast';
import { useViewerStore } from '@/store';
import { parseBaurechtJsonLd, useBaurechtCheck, type BaurechtInput } from '@/hooks/useBaurechtCheck';
import { parseParcelGeoJson } from '@/lib/geo/parcel-geojson';
import { fetchZonesForRing, type ParcelZones } from '@/lib/geo/nutzungsplanung';
import { selectAnchorGeoref } from '@/lib/geo/useAnchorGeoreference';
import { totalYupOffset } from '@/lib/geo/ifc-origin';
import { viewerPointToProjected } from '@/lib/geo/pick-to-geo';
import { reprojectPointToLv95 } from '@/lib/geo/reproject';
import { fetchParcelGeoJsonText } from '@/lib/geo/cadastral-fetch';
import { fetchAddressNearPoint } from '@/lib/geo/address-fetch';
import { parseShapesAutoDetect, extractAuxiliaryInputData } from '@/lib/rdf/shaclSerialize';
import { buildBaurechtPrompt, buildTriplesPrompt, type PromptParcelInfo } from '@/lib/rdf/baurechtPrompts';
import {
  AtlasIvhbError,
  describeSollGraph,
  fetchAtlasSollGraph,
  loadAtlasApiKey,
  saveAtlasApiKey,
} from '@/lib/atlas/ivhbApi';

const PLACEHOLDER = `{
  "@context": { "bot": "https://w3id.org/bot#", "baurecht": "http://example.org/baurecht#" },
  "@id": "baurecht:Beispiel",
  "@type": "bot:Building",
  "baurecht:adresse": "Musterstrasse 1, 8000 Zürich",
  "baurecht:zone": "...",
  "baurecht:zulaessigeVollgeschosse": 5,
  "baurecht:attikageschossZulaessig": true,
  "baurecht:untergeschossAngerechnet": true,
  "baurecht:grundstuecksflaeche": 450,
  "baurecht:zulaessigeAusnuetzungsziffer": 1.2,
  "baurecht:zulaessigeBaumassenziffer": null,
  "baurecht:maximaleGebaeudehoehe": 18.5,
  "baurecht:rechtsgrundlage": "..."
}`;
// "baurecht:massgebendesTerrainHoehe" (m ü. M.) und
// "baurecht:grenzabstandGross"/"baurecht:grenzabstandKlein" (m, Default 6/3)
// sind ebenfalls optional und aus Platzgründen nicht im Placeholder oben.

/** The model's georeferenced anchor origin in LV95 — shared by the parcel and
 *  the address lookup. Throws German, user-facing messages. */
async function resolveAnchorLv95(): Promise<{ e: number; n: number }> {
  const state = useViewerStore.getState();
  const anchor = selectAnchorGeoref({
    models: state.models,
    legacyDataStore: state.ifcDataStore,
    legacyCoordinateInfo: state.geometryResult?.coordinateInfo,
    anchorModelIdOverride: state.anchorModelIdOverride,
    georefMutations: state.georefMutations,
  });
  if (!anchor) throw new Error('Keine Georeferenzierung im Modell gefunden.');

  const off = totalYupOffset(anchor.coordinateInfo);
  const originViewer = { x: -off.x, y: -off.y, z: -off.z };
  const proj = viewerPointToProjected(originViewer, anchor.eff, originViewer);
  const lv95 = await reprojectPointToLv95(
    proj.eastings, proj.northings, anchor.eff.projectedCRS, anchor.eff.lengthUnitScale,
  );
  if (!lv95) throw new Error('Anker-Punkt konnte nicht nach LV95 (EPSG:2056) reprojiziert werden.');
  return lv95;
}

/** Parcel number (without canton) and EGRID of the target parcel, if any. */
function targetParcelOf(parcelGeoJson: string | null): { nummer?: string; egrid?: string } {
  if (!parcelGeoJson) return {};
  try {
    const fc = JSON.parse(parcelGeoJson) as {
      features?: { properties?: { is_target_parcel?: unknown; egrid?: unknown; label?: unknown } }[];
    };
    const target = fc.features?.find((f) => f.properties?.is_target_parcel === true)?.properties;
    const label = typeof target?.label === 'string' ? target.label.replace(/^[A-Z]{2}s+/, '') : undefined;
    return { nummer: label, egrid: typeof target?.egrid === 'string' ? target.egrid : undefined };
  } catch {
    return {};
  }
}

/** EGRID of the target parcel in a parcel FeatureCollection text, if any. */
function targetEgridOf(parcelGeoJson: string | null): string | undefined {
  if (!parcelGeoJson) return undefined;
  try {
    const fc = JSON.parse(parcelGeoJson) as {
      features?: { properties?: { is_target_parcel?: unknown; egrid?: unknown } }[];
    };
    const target = fc.features?.find((f) => f.properties?.is_target_parcel === true);
    return typeof target?.properties?.egrid === 'string' ? target.properties.egrid : undefined;
  } catch {
    return undefined;
  }
}

type PromptFormat = 'json' | 'turtle' | 'jsonld';

const PROMPT_FORMAT_LABELS: Record<PromptFormat, string> = {
  json: 'Klassisch (JSON)',
  turtle: 'Direkt als Turtle',
  jsonld: 'Direkt als JSON-LD',
};

/**
 * Two entry points share this dialog:
 *  - `variant="prompt"` ("Prompt & Prüfung"): generate the Baurechtsbot
 *    prompt for the address, paste the bot's answer, check.
 *  - `variant="api"` ("Atlas-API"): fetch the Soll-Graph straight from the
 *    Atlas API for the address (taken from the georeference), check.
 */
export function BaurechtCheckDialog({
  trigger,
  variant = 'prompt',
}: {
  trigger: React.ReactElement;
  variant?: 'prompt' | 'api';
}) {
  const isApi = variant === 'api';
  const { runBaurechtCheck, isRunning } = useBaurechtCheck();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [parcelText, setParcelText] = useState('');
  const [parcelError, setParcelError] = useState<string | null>(null);
  const [fetchingParcels, setFetchingParcels] = useState(false);
  const [sollGraphText, setSollGraphText] = useState('');
  const [sollGraphError, setSollGraphError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  // Atlas API variant: address in, Soll-Graph out (replaces the copy-paste
  // round trip through the Atlas chat).
  const [atlasAddress, setAtlasAddress] = useState('');
  const [atlasApiKey, setAtlasApiKey] = useState(() => loadAtlasApiKey());
  const [atlasFetching, setAtlasFetching] = useState(false);
  const [atlasError, setAtlasError] = useState<string | null>(null);
  const [atlasInfo, setAtlasInfo] = useState<{
    address: string;
    summary: string;
    promptVersion?: string;
    requestId?: string;
    seconds: number;
  } | null>(null);
  const [promptFormat, setPromptFormat] = useState<PromptFormat>('jsonld');
  const [promptCopied, setPromptCopied] = useState(false);
  const [anchorLv95, setAnchorLv95] = useState<{ e: number; n: number } | null>(null);
  const [anchorGemeinde, setAnchorGemeinde] = useState<string | null>(null);
  // Zones of the land-use plan for the loaded target parcel (for the prompt).
  const [parcelZones, setParcelZones] = useState<ParcelZones | null>(null);
  useEffect(() => {
    let cancelled = false;
    setParcelZones(null);
    if (parcelText.trim() === '') return;
    try {
      const ring = parseParcelGeoJson(parcelText).find((p) => p.isTargetParcel)?.ring;
      if (!ring) return;
      void fetchZonesForRing(ring).then((z) => {
        if (!cancelled) setParcelZones(z);
      });
    } catch {
      /* invalid parcel text: no zones */
    }
    return () => {
      cancelled = true;
    };
  }, [parcelText]);
  const [atlasAddressNote, setAtlasAddressNote] = useState<string | null>(null);
  const [atlasAddressLooking, setAtlasAddressLooking] = useState(false);
  const atlasAbortRef = useRef<AbortController | null>(null);
  // Holds the in-flight fetch so a second caller (the auto-fetch-on-open
  // effect AND a "Prüfen" click landing at the same time) awaits the SAME
  // request instead of firing a duplicate one or reading stale state.
  const fetchPromiseRef = useRef<Promise<string | null> | null>(null);

  const handleFetchParcels = (): Promise<string | null> => {
    if (fetchPromiseRef.current) return fetchPromiseRef.current;
    setFetchingParcels(true);
    const promise = (async (): Promise<string | null> => {
      try {
        const lv95 = await resolveAnchorLv95();
        const fetchedText = await fetchParcelGeoJsonText({ e: lv95.e, n: lv95.n });
        setParcelText(fetchedText);
        setParcelError(null);
        return fetchedText;
      } catch (err) {
        toast.error(err instanceof Error ? err.message : 'Unbekannter Fehler beim automatischen Laden.');
        return null;
      } finally {
        setFetchingParcels(false);
        fetchPromiseRef.current = null;
      }
    })();
    fetchPromiseRef.current = promise;
    return promise;
  };

  // Current Atlas address for async callbacks (the closure of the effect
  // below is from the render the dialog opened in).
  const atlasAddressRef = useRef('');
  atlasAddressRef.current = atlasAddress;

  /** Fills the Atlas address field from the model's georeference (GWR
   *  building nearest to the anchor point). `auto` never overwrites text the
   *  user typed or a classic JSON-LD address; the button always does. */
  const fillAddressFromGeoreference = async (options: { auto: boolean; parcelGeoJson?: string | null }) => {
    if (options.auto && (atlasAddressRef.current.trim() !== '' || addressFromClassicJsonLd() !== '')) return;
    setAtlasAddressLooking(true);
    try {
      const lv95 = await resolveAnchorLv95();
      setAnchorLv95(lv95);
      const found = await fetchAddressNearPoint(lv95, {
        targetEgrid: targetEgridOf(options.parcelGeoJson ?? parcelText),
      });
      // The user may have started typing while the lookup was running.
      if (options.auto && atlasAddressRef.current.trim() !== '') return;
      setAtlasAddress(found.address);
      setAnchorGemeinde(found.gemeinde ?? null);
      setAtlasError(null);
      const parts = [`aus der Georeferenz (GWR${found.egid ? `, EGID ${found.egid}` : ''}, ${Math.round(found.distanceM)} m vom Modellursprung)`];
      if (found.alternatives.length > 0) parts.push(`weitere Adressen in der Nähe: ${found.alternatives.join('; ')}`);
      setAtlasAddressNote(parts.join(' — '));
    } catch (err) {
      setAtlasAddressNote(null);
      if (!options.auto) toast.error(err instanceof Error ? err.message : 'Adresse konnte nicht ermittelt werden.');
    } finally {
      setAtlasAddressLooking(false);
    }
  };

  // Auto-fetch the parcel GeoJSON as soon as the dialog opens, so it's
  // already there by the time the user looks at the field. Only fires once
  // per open, and only when the field is still empty, so it never clobbers
  // text the user pasted or already fetched. This is a head start, not the
  // safety net — "Prüfen" below awaits the fetch itself regardless of
  // whether this ever ran, so clicking straight through can never skip it.
  // The Atlas address is derived from the same georeference right after
  // (it uses the target parcel's EGRID to pick the right building).
  const hasAutoFetchedRef = useRef(false);
  useEffect(() => {
    if (open && !hasAutoFetchedRef.current) {
      hasAutoFetchedRef.current = true;
      if (parcelText.trim() === '') {
        void handleFetchParcels().then((fetched) => fillAddressFromGeoreference({ auto: true, parcelGeoJson: fetched }));
      } else {
        void fillAddressFromGeoreference({ auto: true });
      }
    }
    if (!open) {
      hasAutoFetchedRef.current = false;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only fire on open/close, not on every parcelText edit
  }, [open]);

  const handleSubmit = async (overrides?: { sollGraphText?: string }) => {
    const effectiveSollGraphText = overrides?.sollGraphText ?? sollGraphText;
    let input: BaurechtInput;
    if (text.trim() === '') {
      // No classic JSON-LD pasted — only reachable together with a
      // non-empty Soll-Graph (see the "Prüfen" button's disabled
      // condition below, which requires at least one of the two).
      // `zulaessigeVollgeschosse` stays unset so `runBaurechtCheck`
      // defaults it to the model's own storey count, instead of forcing a
      // throwaway number here for a field the Soll-Graph test doesn't need.
      input = {
        adresse: '(kein JSON-LD angegeben — nur Soll-Graph geprüft)',
        untergeschossAngerechnet: true,
        grenzabstandGross: 6,
        grenzabstandKlein: 3,
      };
      setError(null);
    } else {
      try {
        input = parseBaurechtJsonLd(text);
        setError(null);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unbekannter Fehler beim Einlesen.');
        return;
      }
    }

    setSubmitting(true);
    try {
      // Make sure the parcel GeoJSON is actually loaded before checking:
      // wait for a fetch already in flight (from opening the dialog), or —
      // if the field is still empty — trigger and await one now. Using the
      // fetch's own return value (not the `parcelText` state closure, which
      // is a snapshot from render time) avoids reading a stale empty string
      // while the fetch that would have filled it is still resolving.
      let effectiveParcelText = parcelText;
      if (fetchPromiseRef.current) {
        effectiveParcelText = (await fetchPromiseRef.current) ?? parcelText;
      } else if (effectiveParcelText.trim() === '') {
        effectiveParcelText = (await handleFetchParcels()) ?? '';
      }

      // A typo (or a failed auto-fetch) in the (optional) parcel GeoJSON
      // must not block the other 5 criteria — surfaced as a toast (the
      // dialog is about to close) rather than a submit-blocking inline error.
      let parcels;
      if (effectiveParcelText.trim() !== '') {
        try {
          parcels = parseParcelGeoJson(effectiveParcelText);
          setParcelError(null);
        } catch (err) {
          const message = err instanceof Error ? err.message : 'Unbekannter Fehler beim Einlesen des Parzellen-GeoJSON.';
          setParcelError(message);
          toast.error(`Grenzabstand übersprungen: ${message}`);
        }
      } else {
        setParcelError(null);
      }

      // A typo in the (optional) custom Soll-Graph must not block the check
      // either — falls back to the auto-generated shapes (same pattern as
      // the parcel GeoJSON above), surfaced as a toast since the dialog is
      // about to close.
      let customShapes;
      if (effectiveSollGraphText.trim() !== '') {
        try {
          customShapes = parseShapesAutoDetect(effectiveSollGraphText);
          setSollGraphError(null);

          // The Soll-Graph may carry the handful of non-threshold values
          // ("Direkt als Turtle/JSON-LD" prompt's ivhb:Eingabedaten node —
          // grundstuecksflaeche, untergeschossAngerechnet, adresse) that a
          // SHACL shape can't express. Only fills in what the classic
          // JSON-LD field left unset — an explicit classic value always
          // wins, this is purely a fallback for the empty-classic-field
          // "test the bot's whole answer in one paste" flow.
          const aux = extractAuxiliaryInputData(customShapes);
          input = {
            ...input,
            adresse: text.trim() === '' && aux.adresse !== undefined ? aux.adresse : input.adresse,
            grundstuecksflaeche: input.grundstuecksflaeche ?? aux.grundstuecksflaeche,
            zone: input.zone ?? aux.zone,
            rechtsgrundlage: input.rechtsgrundlage ?? aux.rechtsgrundlage,
            ohneGrenzwert: input.ohneGrenzwert ?? aux.ohneGrenzwert,
            untergeschossAngerechnet:
              text.trim() === '' && aux.untergeschossAngerechnet !== undefined
                ? aux.untergeschossAngerechnet
                : input.untergeschossAngerechnet,
          };
        } catch (err) {
          const message = err instanceof Error ? err.message : 'Unbekannter Fehler beim Einlesen des Soll-Graphen.';
          setSollGraphError(message);
          toast.error(`Soll-Graph ungültig, automatisch generierte Shapes werden verwendet: ${message}`);
        }
      } else {
        setSollGraphError(null);
      }

      setOpen(false);
      void runBaurechtCheck(input, parcels, customShapes);
    } finally {
      setSubmitting(false);
    }
  };

  /** Address from the classic JSON-LD field, if one was pasted — a sensible default for the Atlas call. */
  const addressFromClassicJsonLd = (): string => {
    if (text.trim() === '') return '';
    try {
      const parsed = parseBaurechtJsonLd(text);
      return typeof parsed.adresse === 'string' ? parsed.adresse : '';
    } catch {
      return '';
    }
  };

  const handleFetchAtlas = async (thenCheck: boolean) => {
    const address = atlasAddress.trim() || addressFromClassicJsonLd();
    if (address === '') {
      setAtlasError('Bitte eine Adresse eingeben (z. B. «Im Boden 3, 8353 Elgg»).');
      return;
    }
    if (atlasFetching) return;
    const controller = new AbortController();
    atlasAbortRef.current = controller;
    setAtlasFetching(true);
    setAtlasError(null);
    setAtlasInfo(null);
    try {
      saveAtlasApiKey(atlasApiKey);
      const result = await fetchAtlasSollGraph(address, { apiKey: atlasApiKey, signal: controller.signal });
      setSollGraphText(result.jsonLd);
      setSollGraphError(null);
      setAtlasInfo({
        address: result.address,
        summary: describeSollGraph(result.jsonLd),
        promptVersion: result.promptVersion,
        requestId: result.requestId,
        seconds: Math.round(result.durationMs / 1000),
      });
      if (thenCheck) await handleSubmit({ sollGraphText: result.jsonLd });
    } catch (err) {
      if (err instanceof AtlasIvhbError && err.kind === 'cancelled') return;
      setAtlasError(err instanceof Error ? err.message : 'Unbekannter Fehler beim Abruf bei Atlas.');
    } finally {
      atlasAbortRef.current = null;
      setAtlasFetching(false);
    }
  };

  const handleOpenChange = (next: boolean) => {
    if (!next) atlasAbortRef.current?.abort();
    setOpen(next);
  };

  const effectiveAddress = atlasAddress.trim() || addressFromClassicJsonLd();
  const promptParcel: PromptParcelInfo | undefined = (() => {
    const p = targetParcelOf(parcelText);
    if (!p.nummer && !p.egrid && !anchorLv95 && !anchorGemeinde && !parcelZones) return undefined;
    return {
      nummer: p.nummer,
      egrid: p.egrid,
      lv95: anchorLv95 ?? undefined,
      gemeinde: anchorGemeinde ?? undefined,
      zonen: parcelZones?.zonen.map((z) => ({ code: z.code, bezeichnung: z.bezeichnung, anteilProzent: z.anteil * 100 })),
    };
  })();
  const generatedPrompt = effectiveAddress
    ? promptFormat === 'json'
      ? buildBaurechtPrompt(effectiveAddress)
      : buildTriplesPrompt(effectiveAddress, promptFormat, promptParcel)
    : '';
  const handleCopyPrompt = async () => {
    if (!generatedPrompt) return;
    try {
      await navigator.clipboard.writeText(generatedPrompt);
      setPromptCopied(true);
      setTimeout(() => setPromptCopied(false), 1500);
    } catch {
      // clipboard unavailable — the prompt stays selectable in the textarea
    }
  };

  const addressRow = (
    <>
      <div className="flex items-center gap-2">
        <Input
          value={atlasAddress}
          onChange={(e) => {
            setAtlasAddress(e.target.value);
            setAtlasAddressNote(null);
          }}
          placeholder={addressFromClassicJsonLd() || 'z. B. Im Boden 3, 8353 Elgg'}
          disabled={atlasFetching}
        />
        <Button
          type="button"
          size="sm"
          variant="outline"
          className="shrink-0"
          disabled={atlasFetching || atlasAddressLooking}
          onClick={() => void fillAddressFromGeoreference({ auto: false })}
          title="Adresse des Gebäudes am Modellursprung aus dem Gebäuderegister (GWR) ermitteln"
        >
          {atlasAddressLooking ? 'Sucht…' : 'Aus Georeferenz'}
        </Button>
      </div>
      {atlasAddressNote && atlasAddress.trim() !== '' && (
        <p className="text-xs text-muted-foreground">Adresse {atlasAddressNote}. Bitte kurz gegenprüfen.</p>
      )}
    </>
  );

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle>{isApi ? 'Baurecht prüfen · Atlas-API' : 'Baurecht prüfen · Prompt & Prüfung'}</DialogTitle>
          <DialogDescription>
            {isApi
              ? 'Die Adresse wird aus der Georeferenz des Modells ermittelt, der Soll-Graph direkt von Atlas abgerufen und gegen das Modell geprüft.'
              : '1. Adresse prüfen und Prompt kopieren, 2. Prompt an den Baurechtsbot schicken, 3. Antwort unten einfügen und prüfen.'}{' '}
            Geprüft werden Geschosszahl, Ausnützungs- und Baumassenziffer (nur mit Grundstücksfläche),
            Gebäude- und Fassadenhöhe, Raumhöhen (2.40 m), Gebäudelänge/-breite (reine Messwerte) sowie
            der Grenzabstand zu den Nachbarparzellen.
          </DialogDescription>
        </DialogHeader>

        <div className="max-h-[60vh] space-y-3 overflow-y-auto pr-1">
          {!isApi && (
            <div className="space-y-2 rounded-md border border-input p-3">
              <label className="text-xs font-medium">1. Prompt für den Baurechtsbot</label>
              {addressRow}
              <div className="flex items-center gap-1 rounded-md border p-0.5 w-fit">
                {(Object.keys(PROMPT_FORMAT_LABELS) as PromptFormat[]).map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setPromptFormat(f)}
                    className={`rounded px-2.5 py-1 text-xs font-medium ${
                      promptFormat === f ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-muted'
                    }`}
                  >
                    {PROMPT_FORMAT_LABELS[f]}
                  </button>
                ))}
              </div>
              <textarea
                value={generatedPrompt}
                readOnly
                placeholder="Prompt erscheint hier, sobald eine Adresse vorliegt…"
                rows={6}
                spellCheck={false}
                className="w-full rounded-md border border-input bg-transparent px-3 py-2 font-mono text-xs shadow-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
              />
              <Button type="button" size="sm" variant="outline" disabled={!generatedPrompt} onClick={() => void handleCopyPrompt()}>
                {promptCopied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                {promptCopied ? 'Kopiert' : 'Prompt kopieren'}
              </Button>
            </div>
          )}

          {!isApi && (
            <div className="space-y-1">
              <label className="text-xs font-medium">
                2. Antwort des Baurechtsbots einfügen{' '}
                <span className="font-normal text-muted-foreground">
                  ({promptFormat === 'json' ? 'JSON-LD hier' : 'Turtle/JSON-LD im Soll-Graph-Feld unten'})
                </span>
              </label>
              <textarea
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder={PLACEHOLDER}
                rows={promptFormat === 'json' ? 10 : 4}
                spellCheck={false}
                className="w-full rounded-md border border-input bg-transparent px-3 py-2 font-mono text-xs shadow-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
              />
              {error && <p className="text-sm text-destructive">{error}</p>}
              {text.trim() === '' && sollGraphText.trim() !== '' && (
                <p className="text-xs text-muted-foreground">
                  Kein JSON-LD angegeben — Adresse/Geschosszahl werden nicht geprüft, nur der eingefügte Soll-Graph.
                </p>
              )}
            </div>
          )}

          {isApi && (
          <div className="space-y-2 rounded-md border border-input p-3">
            <div className="flex items-center justify-between gap-2">
              <label className="text-xs font-medium">Atlas-API (Soll-Graph direkt abrufen)</label>
              <span className="text-[10px] text-muted-foreground">dauert ca. 40 s</span>
            </div>
            {addressRow}
            <details className="text-xs text-muted-foreground">
              <summary className="cursor-pointer">API-Key (nur nötig, wenn er nicht serverseitig hinterlegt ist)</summary>
              <Input
                type="password"
                autoComplete="off"
                value={atlasApiKey}
                onChange={(e) => setAtlasApiKey(e.target.value)}
                placeholder="X-API-Key"
                className="mt-1"
                disabled={atlasFetching}
              />
              <p className="mt-1">Wird nur in diesem Browser gespeichert und nur an die eigene Relay-Route gesendet.</p>
            </details>
            <div className="flex flex-wrap items-center gap-2">
              <Button type="button" size="sm" variant="outline" disabled={atlasFetching} onClick={() => void handleFetchAtlas(false)}>
                {atlasFetching ? 'Atlas wird abgefragt…' : 'Von Atlas abrufen'}
              </Button>
              <Button type="button" size="sm" disabled={atlasFetching || isRunning || submitting} onClick={() => void handleFetchAtlas(true)}>
                Abrufen &amp; prüfen
              </Button>
              {atlasFetching && (
                <Button type="button" size="sm" variant="ghost" onClick={() => atlasAbortRef.current?.abort()}>
                  Abbrechen
                </Button>
              )}
            </div>
            {atlasError && <p className="text-sm text-destructive">{atlasError}</p>}
            {atlasInfo && (
              <p className="text-xs text-muted-foreground">
                Atlas ({atlasInfo.seconds} s{atlasInfo.promptVersion ? `, Prompt ${atlasInfo.promptVersion}` : ''}
                {atlasInfo.requestId ? `, Request ${atlasInfo.requestId}` : ''}): {atlasInfo.summary || 'Soll-Graph geladen.'} — im
                Soll-Graph-Feld unten eingetragen.
              </p>
            )}
          </div>
          )}

          <div className="flex items-center justify-between gap-2 rounded-md border border-input px-3 py-2 text-xs text-muted-foreground">
            <span>
              {fetchingParcels
                ? 'Parzellen werden geladen (geo.admin.ch)…'
                : parcelError
                  ? `Parzellen: ${parcelError}`
                  : parcelText.trim() !== ''
                    ? 'Parzellen (eigene und Nachbarn) automatisch aus geo.admin.ch geladen — für den Grenzabstand.'
                    : 'Parzellen werden aus der Georeferenz des Modells geladen — für den Grenzabstand.'}
            </span>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-6 shrink-0 px-2 text-xs"
              disabled={fetchingParcels}
              onClick={() => void handleFetchParcels()}
            >
              Neu laden
            </Button>
          </div>

          <details open={!isApi} className="space-y-1">
            <summary className="cursor-pointer text-xs font-medium text-muted-foreground">
              {isApi ? 'Soll-Graph von Atlas (einsehbar und bearbeitbar)' : 'Soll-Graph (Turtle oder JSON-LD)'}
            </summary>
            <label className="text-xs font-medium text-muted-foreground">
              Soll-Graph (optional, Turtle oder JSON-LD) — ersetzt automatisch generierte SHACL-Shapes. Kann zusätzlich
              ein <code>ivhb:Eingabedaten</code>-Objekt mit <code>grundstuecksflaeche</code>/
              <code>untergeschossAngerechnet</code>/<code>adresse</code> enthalten, falls das JSON-LD-Feld oben leer
              bleibt.
            </label>
            <textarea
              value={sollGraphText}
              onChange={(e) => setSollGraphText(e.target.value)}
              placeholder={`@prefix sh: <http://www.w3.org/ns/shacl#>.\n@prefix ivhb: <http://example.org/ivhb#>.\n\nivhb:VollgeschosszahlShape a sh:NodeShape;\n    sh:targetClass ivhb:Gebaeude;\n    sh:property [ sh:path ivhb:vollgeschossZahl; sh:maxInclusive 6; sh:message "..." ].\n\nivhb:Eingabedaten a ivhb:Eingabedaten;\n    ivhb:adresse "Musterstrasse 1, 8000 Zürich";\n    ivhb:grundstuecksflaeche 450;\n    ivhb:untergeschossAngerechnet true.`}
              rows={7}
              spellCheck={false}
              className="w-full rounded-md border border-input bg-transparent px-3 py-2 font-mono text-xs shadow-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
            />
            {sollGraphError && <p className="text-sm text-destructive">{sollGraphError}</p>}
          </details>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => handleOpenChange(false)}>
            Abbrechen
          </Button>
          <Button
            onClick={() => void handleSubmit()}
            disabled={(text.trim() === '' && sollGraphText.trim() === '') || isRunning || submitting}
            title={fetchingParcels ? 'Parzellen werden noch geladen (geo.admin.ch)…' : undefined}
          >
            {submitting && fetchingParcels ? 'Parzellen laden…' : 'Prüfen'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
