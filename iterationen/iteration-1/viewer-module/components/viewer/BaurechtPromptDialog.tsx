/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

/**
 * Address -> ready-to-paste Baurechtsbot prompt. Pure text generation, no
 * network call: the user still runs this prompt through an external
 * Baurechtsbot themselves and pastes the answer into `BaurechtCheckDialog`
 * ("Klassisch (JSON)") or the Soll-Graph editor's Turtle/JSON-LD field
 * ("Direkt als Turtle/JSON-LD").
 *
 * The prompt texts themselves live in `lib/rdf/baurechtPrompts.ts` so tests
 * and evaluation harnesses can produce the exact same text.
 */

import { useState } from 'react';
import { Copy, Check } from 'lucide-react';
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
import { buildBaurechtPrompt, buildTriplesPrompt } from '@/lib/rdf/baurechtPrompts';

type PromptFormat = 'json' | 'turtle' | 'jsonld';

const FORMAT_LABELS: Record<PromptFormat, string> = {
  json: 'Klassisch (JSON)',
  turtle: 'Direkt als Turtle',
  jsonld: 'Direkt als JSON-LD',
};

export function BaurechtPromptDialog({ trigger }: { trigger: React.ReactElement }) {
  const [adresse, setAdresse] = useState('');
  const [format, setFormat] = useState<PromptFormat>('json');
  const [copied, setCopied] = useState(false);

  const prompt = adresse.trim()
    ? format === 'json'
      ? buildBaurechtPrompt(adresse.trim())
      : buildTriplesPrompt(adresse.trim(), format)
    : '';

  const handleCopy = async () => {
    if (!prompt) return;
    try {
      await navigator.clipboard.writeText(prompt);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // Clipboard permission denied or unavailable — the prompt is still
      // selectable in the textarea below, so this is non-fatal.
    }
  };

  return (
    <Dialog onOpenChange={(open) => !open && setCopied(false)}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle>Baurechtsbot-Prompt generieren</DialogTitle>
          <DialogDescription>
            Adresse eingeben, den generierten Prompt an euren Baurechtsbot schicken, und die Antwort einfügen —
            {format === 'json'
              ? ' die JSON-Antwort bei "Baurecht prüfen".'
              : ' die Antwort bei "Soll-Graph bearbeiten" (nach einer ersten Prüfung), zum Testen mit echten Bot-Triples.'}
          </DialogDescription>
        </DialogHeader>

        <div className="flex items-center gap-1 rounded-md border p-0.5 w-fit">
          {(Object.keys(FORMAT_LABELS) as PromptFormat[]).map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => setFormat(f)}
              className={`rounded px-2.5 py-1 text-xs font-medium ${
                format === f ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-muted'
              }`}
            >
              {FORMAT_LABELS[f]}
            </button>
          ))}
        </div>

        <Input
          value={adresse}
          onChange={(e) => setAdresse(e.target.value)}
          placeholder="z. B. Brauerstrasse 4, 8004 Zürich"
          autoFocus
        />

        <textarea
          value={prompt}
          readOnly
          placeholder="Prompt erscheint hier, sobald eine Adresse eingegeben ist…"
          rows={16}
          spellCheck={false}
          className="w-full rounded-md border border-input bg-transparent px-3 py-2 font-mono text-xs shadow-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
        />

        <DialogFooter>
          <Button onClick={handleCopy} disabled={!prompt}>
            {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
            {copied ? 'Kopiert' : 'In Zwischenablage kopieren'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
