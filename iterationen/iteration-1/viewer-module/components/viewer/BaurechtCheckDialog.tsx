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
import { reprojectModelCenterToLv95, reprojectPointToLv95 } from '@/lib/geo/reproject';
import { fetchParcelGeoJsonText } from '@/lib/geo/cadastral-fetch';
import { fetchAddressNearPoint } from '@/lib/geo/address-fetch';
import { parseShapesAutoDetect, extractAuxiliaryInputData, looksLikeSollGraph } from '@/lib/rdf/shaclSerialize';
import { buildBaurechtPrompt, buildTriplesPrompt, parzellenBezeichnung, type PromptParcelInfo } from '@/lib/rdf/baurechtPrompts';
import { fetchGemeindeAt } from '@/lib/geo/gemeinde-fetch';
import { fetchParcelByEgrid, parseEgrid, type EgridParcel } from '@/lib/geo/egrid-fetch';
import { fetchParcelGeoJsonTextForEgrid } from '@/lib/geo/cadastral-fetch';
import { isInSwitzerlandLv95 } from '@/lib/geo/swisstopo-height';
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

/** The anchor lies outside Switzerland (e.g. a map conversion of E 0 / N 0): no parcel, no address can be found there. */
class GeorefAusserhalbError extends Error {
  constructor(lv95: { e: number; n: number }) {
    super(
      `Das Modell ist nicht in der Schweiz georeferenziert (LV95 E ${Math.round(lv95.e)} / N ${Math.round(lv95.n)}). ` +
        'Parzelle und Adresse lassen sich daraus nicht ermitteln: bitte Adresse oder EGRID eingeben oder im Modell die Georeferenz (IfcMapConversion) setzen.',
    );
  }
}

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

  // The parcel is the one the BUILDING stands on: the geometry centre, not the IFC origin (which is often a survey
  // point or a project zero some metres or hundreds of metres away, on another parcel).
  const mitte = await reprojectModelCenterToLv95(
    anchor.eff.mapConversion,
    anchor.eff.projectedCRS,
    anchor.coordinateInfo,
    anchor.eff.lengthUnitScale,
  );
  if (mitte && isInSwitzerlandLv95(mitte)) return mitte;

  const off = totalYupOffset(anchor.coordinateInfo);
  const originViewer = { x: -off.x, y: -off.y, z: -off.z };
  const proj = viewerPointToProjected(originViewer, anchor.eff, originViewer);
  const lv95 = await reprojectPointToLv95(
    proj.eastings, proj.northings, anchor.eff.projectedCRS, anchor.eff.lengthUnitScale,
  );
  if (!lv95) throw new Error('Anker-Punkt konnte nicht nach LV95 (EPSG:2056) reprojiziert werden.');
  if (isInSwitzerlandLv95(lv95)) return lv95;
  throw new GeorefAusserhalbError(lv95);
}

/** Parcel number (without canton) and EGRID of the target parcel, if any. */
function targetParcelOf(parcelGeoJson: string | null): { nummer?: string; egrid?: string } {
  if (!parcelGeoJson) return {};
  try {
    const fc = JSON.parse(parcelGeoJson) as {
      features?: { properties?: { is_target_parcel?: unknown; egrid?: unknown; label?: unknown } }[];
    };
    const target = fc.features?.find((f) => f.properties?.is_target_parcel === true)?.properties;
    const label = typeof target?.label === 'string' ? target.label.replace(/^[A-Z]{2}\s+/, '') : undefined;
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
  const [antwortText, setText] = useState('');
  // A pasted ivhb: answer (shapes + Eingabedaten) is a Soll-Graph, whichever field it was pasted into: it is checked
  // as one, and the classic field counts as empty.
  const textIstSollGraph = looksLikeSollGraph(antwortText);
  const text = textIstSollGraph ? '' : antwortText;
  const [error, setError] = useState<string | null>(null);
  const [parcelText, setParcelText] = useState('');
  const [parcelError, setParcelError] = useState<string | null>(null);
  const [fetchingParcels, setFetchingParcels] = useState(false);
  const [sollGraphText, setSollGraphText] = useState('');
  const sollGraphEffektiv = sollGraphText.trim() !== '' ? sollGraphText : textIstSollGraph ? antwortText : '';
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
  // Municipality from the official boundaries, used to name the parcel when there is no address.
  const [gemeindeAmtlich, setGemeindeAmtlich] = useState<string | null>(null);
  // The georeference of the model is unusable (outside Switzerland): said once, inline, instead of a toast per attempt.
  const [georefHinweis, setGeorefHinweis] = useState<string | null>(null);
  // An EGRID typed instead of an address: the parcel, its municipality and zones come from the cadastre.
  const [egridParcel, setEgridParcel] = useState<EgridParcel | null>(null);
  const [egridGemeinde, setEgridGemeinde] = useState<string | null>(null);
  const [egridZonen, setEgridZonen] = useState<ParcelZones | null>(null);
  const [egridStatus, setEgridStatus] = useState<{ art: 'sucht' | 'fehler'; text: string } | null>(null);
  const lastToastRef = useRef<string | null>(null);
  /** The same message at most once every 5 s (several lookups fail for the same reason at once). */
  const toastOnce = (message: string) => {
    if (lastToastRef.current === message) return;
    lastToastRef.current = message;
    toast.error(message);
    setTimeout(() => {
      lastToastRef.current = null;
    }, 5000);
  };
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
  const eingabeEgrid = parseEgrid(atlasAddress);
  useEffect(() => {
    setEgridParcel(null);
    setEgridGemeinde(null);
    setEgridZonen(null);
    if (!eingabeEgrid) {
      setEgridStatus(null);
      return;
    }
    let cancelled = false;
    setEgridStatus({ art: 'sucht', text: `EGRID ${eingabeEgrid} wird im Kataster gesucht…` });
    void (async () => {
      try {
        const parcel = await fetchParcelByEgrid(eingabeEgrid);
        if (cancelled) return;
        setEgridParcel(parcel);
        setEgridStatus(null);
        void fetchGemeindeAt(parcel.punkt)
          .then((g) => !cancelled && setEgridGemeinde(g.name))
          .catch(() => undefined);
        void fetchZonesForRing(parcel.ring)
          .then((z) => !cancelled && setEgridZonen(z))
          .catch(() => undefined);
        // The check uses exactly this parcel (and its neighbours), not the one under the model's location.
        void fetchParcelGeoJsonTextForEgrid(eingabeEgrid, parcel)
          .then((text) => {
            if (cancelled) return;
            setParcelText(text);
            setParcelError(null);
          })
          .catch((err) => {
            if (!cancelled) toastOnce(err instanceof Error ? err.message : 'Parzellen der EGRID konnten nicht geladen werden.');
          });
      } catch (err) {
        if (!cancelled) setEgridStatus({ art: 'fehler', text: err instanceof Error ? err.message : 'EGRID konnte nicht aufgelöst werden.' });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [eingabeEgrid]);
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
        // An EGRID in the field is THE target parcel; the model's position only decides whether the building stands on it.
        const egrid = parseEgrid(atlasAddressRef.current);
        if (egrid) {
          const egridText = await fetchParcelGeoJsonTextForEgrid(egrid);
          setParcelText(egridText);
          setParcelError(null);
          return egridText;
        }
        const lv95 = await resolveAnchorLv95();
        const fetchedText = await fetchParcelGeoJsonText({ e: lv95.e, n: lv95.n });
        setParcelText(fetchedText);
        setParcelError(null);
        return fetchedText;
      } catch (err) {
        if (err instanceof GeorefAusserhalbError) setGeorefHinweis(err.message);
        else toastOnce(err instanceof Error ? err.message : 'Unbekannter Fehler beim automatischen Laden.');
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
      setGeorefHinweis(null);
      // Prompt variant: the EGRID of the parcel under the building is the only thing that names the parcel (an
      // address can lead the bot to another one). The field is filled with it; the user can overwrite it.
      const egridAmModell = targetEgridOf(options.parcelGeoJson ?? parcelText);
      if (!isApi && egridAmModell) {
        const { nummer } = targetParcelOf(options.parcelGeoJson ?? parcelText);
        setAtlasAddress(egridAmModell);
        setAtlasError(null);
        setAtlasAddressNote(
          `EGRID der Parzelle${nummer ? ` ${nummer}` : ''} am Modellstandort (LV95 E ${Math.round(lv95.e)} / N ${Math.round(lv95.n)}). ` +
            'Stimmt sie nicht, die EGRID hier überschreiben.',
        );
        return;
      }
      // Not needed with an address; without one it names the municipality of the parcel.
      void fetchGemeindeAt(lv95)
        .then((g) => setGemeindeAmtlich(g.name))
        .catch(() => undefined);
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
      if (err instanceof GeorefAusserhalbError) setGeorefHinweis(err.message);
      else if (!options.auto) toastOnce(err instanceof Error ? err.message : 'Adresse konnte nicht ermittelt werden.');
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
    const effectiveSollGraphText = overrides?.sollGraphText ?? sollGraphEffektiv;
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
      } else if (eingabeEgrid && targetEgridOf(effectiveParcelText) !== eingabeEgrid) {
        // The parcels loaded belong to another parcel (the one under the model): load those of the EGRID.
        effectiveParcelText = (await handleFetchParcels()) ?? effectiveParcelText;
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
    if (eingabeEgrid) {
      setAtlasError('Die Atlas-API nimmt nur Adressen. Mit einer EGRID den Prompt für den Chat verwenden («Prompt & Prüfung»).');
      return;
    }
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

  // An EGRID in the field is no address: the parcel (from the cadastre) is the subject of the prompt.
  const effectiveAddress = eingabeEgrid ? '' : atlasAddress.trim() || addressFromClassicJsonLd();
  const promptParcel: PromptParcelInfo | undefined = (() => {
    if (eingabeEgrid) {
      if (egridParcel?.egrid !== eingabeEgrid) return undefined;
      return {
        nummer: egridParcel.nummer,
        egrid: egridParcel.egrid,
        lv95: { e: Math.round(egridParcel.punkt.e * 10) / 10, n: Math.round(egridParcel.punkt.n * 10) / 10 },
        gemeinde: egridGemeinde ?? undefined,
        zonen: egridZonen?.zonen.map((z) => ({ code: z.code, bezeichnung: z.bezeichnung, anteilProzent: z.anteil * 100 })),
      };
    }
    const p = targetParcelOf(parcelText);
    if (!p.nummer && !p.egrid && !anchorLv95 && !anchorGemeinde && !parcelZones) return undefined;
    return {
      nummer: p.nummer,
      egrid: p.egrid,
      lv95: anchorLv95 ?? undefined,
      gemeinde: anchorGemeinde ?? (effectiveAddress ? undefined : gemeindeAmtlich ?? undefined),
      zonen: parcelZones?.zonen.map((z) => ({ code: z.code, bezeichnung: z.bezeichnung, anteilProzent: z.anteil * 100 })),
    };
  })();
  // No address (vacant lot, new building): the prompt names the parcel instead (number, municipality, EGRID).
  const parcelOnlyLabel = effectiveAddress ? '' : parzellenBezeichnung(promptParcel);
  const generatedPrompt =
    effectiveAddress || parcelOnlyLabel
      ? promptFormat === 'json'
        ? buildBaurechtPrompt(effectiveAddress, promptParcel)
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
          placeholder={addressFromClassicJsonLd() || 'Adresse (z. B. Im Boden 3, 8353 Elgg) oder EGRID (CH…)'}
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
      {/^[A-Za-zÄÖÜäöü]{1,3}\s?\d{1,6}[A-Za-z]?$/.test(atlasAddress.trim()) && (
        <p className="text-xs text-amber-600">
          «{atlasAddress.trim()}» sieht nach einer Parzellennummer aus. Der Baurechtsbot findet Parzellen über die EGRID (CH…) oder die
          Adresse, nicht über die Nummer allein: das Feld leeren (die EGRID kommt dann aus der Georeferenz) oder die EGRID eingeben.
        </p>
      )}
      {egridStatus && (
        <p className={`text-xs ${egridStatus.art === 'fehler' ? 'text-destructive' : 'text-muted-foreground'}`}>{egridStatus.text}</p>
      )}
      {georefHinweis && !eingabeEgrid && atlasAddress.trim() === '' && <p className="text-xs text-amber-600">{georefHinweis}</p>}
      {parcelOnlyLabel && !atlasAddressLooking && !egridStatus && (
        <p className="text-xs text-muted-foreground">
          {eingabeEgrid ? 'EGRID erkannt' : 'Keine Adresse vorhanden oder gefunden'}: Der Prompt nennt stattdessen die Parzelle ({parcelOnlyLabel}) mit Koordinaten.
        </p>
      )}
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
                placeholder="Prompt erscheint hier, sobald eine Adresse oder Parzelle vorliegt…"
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
                value={antwortText}
                onChange={(e) => setText(e.target.value)}
                placeholder={PLACEHOLDER}
                rows={promptFormat === 'json' ? 10 : 4}
                spellCheck={false}
                className="w-full rounded-md border border-input bg-transparent px-3 py-2 font-mono text-xs shadow-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
              />
              {error && <p className="text-sm text-destructive">{error}</p>}
              {textIstSollGraph && (
                <p className="text-xs text-muted-foreground">
                  Das ist eine Antwort im neuen Format (Shapes mit <code>ivhb:</code>): Sie wird als Soll-Graph geprüft, das Feld oben muss nicht
                  zusätzlich ausgefüllt werden.
                </p>
              )}
              {text.trim() === '' && sollGraphEffektiv.trim() !== '' && !textIstSollGraph && (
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
            disabled={(text.trim() === '' && sollGraphEffektiv.trim() === '') || isRunning || submitting}
            title={fetchingParcels ? 'Parzellen werden noch geladen (geo.admin.ch)…' : undefined}
          >
            {submitting && fetchingParcels ? 'Parzellen laden…' : 'Prüfen'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
