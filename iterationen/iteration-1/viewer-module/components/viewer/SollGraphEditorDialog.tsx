/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

/**
 * Lets the user view the last Baurecht check's Soll-Graph (the SHACL
 * shapes `lib/rdf/baurechtCompliance.ts` built) as Turtle or JSON-LD, hand-
 * edit it, and re-validate the SAME Ist-graph against the edited shapes —
 * "Anwenden" calls the real `rdf-validate-shacl` validator again (via
 * `validateAgainstShapes`), it does not simulate anything. Updates the
 * conforming flags / colored graph views in `BaurechtCheckGraphPanel`; it
 * does not re-run georeferencing, re-fetch parcels, or re-color the 3D
 * model — those only happen on a fresh "Prüfen".
 */

import { useEffect, useRef, useState } from 'react';
import type { DatasetCore } from '@rdfjs/types';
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
import { toast } from '@/components/ui/toast';
import { useBaurechtCheckGraphStore } from '@/hooks/baurechtCheckGraphStore';
import { validateAgainstShapes } from '@/lib/rdf/baurechtCompliance';
import { shapesToTurtle, shapesFromTurtle, shapesToJsonLd, shapesFromJsonLd } from '@/lib/rdf/shaclSerialize';

type Format = 'turtle' | 'jsonld';

export function SollGraphEditorDialog({ trigger }: { trigger: React.ReactElement }) {
  const result = useBaurechtCheckGraphStore((s) => s.result);
  const applyRevalidation = useBaurechtCheckGraphStore((s) => s.applyRevalidation);
  const [open, setOpen] = useState(false);
  const [format, setFormat] = useState<Format>('turtle');
  const [text, setText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [applying, setApplying] = useState(false);

  const hasInitializedRef = useRef(false);
  useEffect(() => {
    if (open && !hasInitializedRef.current && result) {
      hasInitializedRef.current = true;
      setFormat('turtle');
      setError(null);
      void shapesToTurtle(result.rdf.shapes).then(setText).catch((err) => setError(String(err)));
    }
    if (!open) hasInitializedRef.current = false;
  }, [open, result]);

  async function parseCurrentText(): Promise<DatasetCore> {
    return format === 'turtle' ? shapesFromTurtle(text) : shapesFromJsonLd(text);
  }

  async function handleFormatToggle(next: Format) {
    if (next === format) return;
    try {
      const dataset = await parseCurrentText();
      const newText = next === 'turtle' ? await shapesToTurtle(dataset) : shapesToJsonLd(dataset);
      setText(newText);
      setFormat(next);
      setError(null);
    } catch (err) {
      setError(
        `Konnte nicht zu ${next === 'turtle' ? 'Turtle' : 'JSON-LD'} wechseln — der aktuelle Text ist kein gültiges ${
          format === 'turtle' ? 'Turtle' : 'JSON-LD'
        }: ${err instanceof Error ? err.message : String(err)}`,
      );
    }
  }

  async function handleApply() {
    if (!result) return;
    setApplying(true);
    setError(null);
    try {
      const shapes = await parseCurrentText();
      const compliance = await validateAgainstShapes(result.rdf.data, shapes);
      applyRevalidation(compliance);
      toast.success('Soll-Graph aktualisiert — Prüfung neu ausgewertet.');
      setOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setApplying(false);
    }
  }

  async function handleDiscard() {
    if (!result) return;
    setError(null);
    const newText = format === 'turtle' ? await shapesToTurtle(result.rdf.shapes) : shapesToJsonLd(result.rdf.shapes);
    setText(newText);
  }

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(text);
      toast.success('In Zwischenablage kopiert.');
    } catch {
      toast.error('Kopieren fehlgeschlagen.');
    }
  }

  if (!result) return null;

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Soll-Graph bearbeiten</DialogTitle>
          <DialogDescription>
            Die SHACL-Shapes hinter der letzten Prüfung, als Turtle oder JSON-LD. Werte, Nachrichten oder ganze Shapes
            anpassen und mit <span className="font-medium">Anwenden</span> gegen das geprüfte Gebäude/Grundstück neu
            validieren (echtes SHACL, keine Simulation) — das aktualisiert diese Ansicht, nicht die 3D-Einfärbung.
            Für JSON-LD wird nur genau dieses Shape-Muster unterstützt (targetClass + ein oder mehrere property mit
            path/minInclusive|maxInclusive/message), kein allgemeiner JSON-LD-Prozessor.
          </DialogDescription>
        </DialogHeader>

        <div className="flex items-center gap-1 rounded-md border p-0.5 w-fit">
          <button
            type="button"
            onClick={() => void handleFormatToggle('turtle')}
            className={`rounded px-2.5 py-1 text-xs font-medium ${
              format === 'turtle' ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-muted'
            }`}
          >
            Turtle
          </button>
          <button
            type="button"
            onClick={() => void handleFormatToggle('jsonld')}
            className={`rounded px-2.5 py-1 text-xs font-medium ${
              format === 'jsonld' ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-muted'
            }`}
          >
            JSON-LD
          </button>
        </div>

        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={16}
          spellCheck={false}
          className="w-full rounded-md border border-input bg-transparent px-3 py-2 font-mono text-xs shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
        />
        {error && <p className="whitespace-pre-wrap text-sm text-destructive">{error}</p>}

        <DialogFooter className="flex-wrap gap-2 sm:justify-between">
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={() => void handleCopy()}>
              Kopieren
            </Button>
            <Button variant="outline" size="sm" onClick={() => void handleDiscard()}>
              Änderungen verwerfen
            </Button>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => setOpen(false)}>
              Abbrechen
            </Button>
            <Button onClick={() => void handleApply()} disabled={applying}>
              {applying ? 'Wende an…' : 'Anwenden'}
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
