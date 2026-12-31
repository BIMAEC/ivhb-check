/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */

/**
 * The Baurecht check in plain language (`lib/rdf/klartext.ts`): tables to read next to the model and the plans, with a button
 * to copy the same content as text.
 */

import { useMemo } from 'react';
import { ClipboardCopy, FileDown } from 'lucide-react';
import type { BaurechtCheckResult } from '@/hooks/baurechtCheckGraphStore';
import { baueKlartext, klartextAlsText, type KlartextTabelle, type Urteil } from '@/lib/rdf/klartext';
import { downloadBlob, buildExportFilename } from '@/lib/export/download';
import { toast } from '@/components/ui/toast';

const FARBE: Record<Urteil, string> = { ok: '#16a34a', verletzt: '#dc2626', knapp: '#d97706', offen: '#6b7280' };

function Tabelle({ t }: { t: KlartextTabelle }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse text-[11px]">
        <thead>
          <tr className="text-left text-muted-foreground">
            {t.kopf.map((k) => (
              <th key={k} className="whitespace-nowrap border-b px-1.5 py-1 font-medium">
                {k}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {t.zeilen.map((zeile, i) => (
            <tr key={i} className="align-top odd:bg-muted/30">
              {zeile.map((zelle, j) => {
                const urteil = t.urteilsSpalte === j ? t.urteile?.[i] : undefined;
                return (
                  <td
                    key={j}
                    className={`border-b px-1.5 py-1 ${j === 0 ? 'font-medium' : ''} ${/^[A-Z0-9]{22}$|^[0-9A-Za-z_$]{22}$/.test(zelle) ? 'font-mono text-[10px] select-all' : ''}`}
                    style={urteil ? { color: FARBE[urteil], whiteSpace: 'nowrap' } : undefined}
                  >
                    {zelle}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Buttons for the title line: copy the overview as text, or save it as a file. */
export function KlartextAktionen({ result }: { result: BaurechtCheckResult }) {
  const text = useMemo(() => klartextAlsText(baueKlartext(result), { adresse: result.adresse, zone: result.zone }), [result]);
  const kopieren = async () => {
    try {
      await navigator.clipboard.writeText(text);
      toast.success('Klartext in die Zwischenablage kopiert.');
    } catch {
      toast.error('Kopieren nicht möglich (Zwischenablage gesperrt). Bitte als Datei speichern.');
    }
  };
  const speichern = () => {
    downloadBlob(new Blob([text], { type: 'text/markdown;charset=utf-8' }), buildExportFilename('baurecht-pruefung-klartext', 'md'));
  };
  return (
    <span className="flex items-center gap-1">
      <button type="button" onClick={kopieren} className="flex items-center gap-1 rounded border px-1.5 py-0.5 text-[11px] hover:bg-muted" title="Als Text kopieren">
        <ClipboardCopy className="h-3 w-3" />
        Kopieren
      </button>
      <button type="button" onClick={speichern} className="flex items-center gap-1 rounded border px-1.5 py-0.5 text-[11px] hover:bg-muted" title="Als Markdown-Datei speichern">
        <FileDown className="h-3 w-3" />
        .md
      </button>
    </span>
  );
}

export function BaurechtKlartext({ result }: { result: BaurechtCheckResult }) {
  const abschnitte = useMemo(() => baueKlartext(result), [result]);
  return (
    <div className="space-y-3">
      {abschnitte.map((a) => (
        <section key={a.titel}>
          <h3 className="mb-0.5 text-xs font-semibold">{a.titel}</h3>
          {a.einleitung && <p className="mb-1 text-[11px] text-muted-foreground">{a.einleitung}</p>}
          {a.punkte && (
            <ul className="list-disc space-y-0.5 pl-4 text-[11px]">
              {a.punkte.map((p) => (
                <li key={p}>{p}</li>
              ))}
            </ul>
          )}
          {a.tabelle && <Tabelle t={a.tabelle} />}
        </section>
      ))}
    </div>
  );
}
