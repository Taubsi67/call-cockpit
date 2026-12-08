import type { ImportedContactDraft } from '../types';
import { matrixToDraftContacts, parseCsvMatrix } from './csv';
import { generateId } from './storage';

const PHONE_REGEX =
  /(?:(?:\+|00)\s?\d{1,3}[\s\-/().]*)?(?:0\d{1,5}|\(\d{2,5}\))[\s\-/().]*\d[\d\s\-/().]{3,16}\d/g;

function cleanFragment(text: string): string {
  return text
    .replace(/^[\s\-–—|:;,/•·*]+/, '')
    .replace(/[\s\-–—|:;,/•·*]+$/, '')
    .replace(/\b(?:Tel\.?|Telefon|Mobil|Handy|Fon|Phone)\s*:?\s*/gi, '')
    .trim();
}

function looksLikeStructuredTable(lines: string[]): string | null {
  if (lines.length === 0) return null;

  for (const delim of ['\t', ';', '|']) {
    const withDelim = lines.filter((l) => l.includes(delim));
    if (withDelim.length >= Math.max(1, Math.ceil(lines.length * 0.6))) {
      return delim;
    }
  }

  // Comma-delimited if multiple lines share >= 1 comma and look tabular
  const withComma = lines.filter((l) => l.includes(','));
  if (lines.length >= 2 && withComma.length >= Math.ceil(lines.length * 0.7)) {
    const firstCols = lines[0].split(',').length;
    if (firstCols >= 2 && firstCols <= 8) {
      return ',';
    }
  }

  return null;
}

/**
 * Lokaler, intelligenter Parser für Copy-Paste-Text (ohne API-Key).
 * Erkennt Tabellen (Excel/Sheets Copy-Paste, CSV, Semikolon, Pipe) sowie
 * zeilenweisen Freitext mit Telefonnummern.
 */
export function parsePastedTextToDrafts(rawText: string): ImportedContactDraft[] {
  const lines = rawText
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  if (lines.length === 0) return [];

  const structuredDelim = looksLikeStructuredTable(lines);
  if (structuredDelim) {
    const matrix = parseCsvMatrix(rawText, structuredDelim);
    const parsed = matrixToDraftContacts(matrix);
    if (parsed.length > 0) return parsed;
  }

  // Freitext-Parsing: Zeile für Zeile Telefonnummern und Felder erkennen
  const drafts: ImportedContactDraft[] = [];

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    const phoneMatches = [...line.matchAll(PHONE_REGEX)];

    if (phoneMatches.length > 0) {
      const match = phoneMatches[0];
      const telefonnummer = match[0].replace(/\s+/g, ' ').trim();
      const before = cleanFragment(line.slice(0, match.index ?? 0));
      const after = cleanFragment(line.slice((match.index ?? 0) + match[0].length));

      // Split "Betrieb - Ansprechpartner" oder "Betrieb (Ansprechpartner)"
      let betrieb = before;
      let ansprechpartner = '';
      let notiz = after;

      const parenMatch = before.match(/^(.+?)\s*\(([^)]+)\)\s*$/);
      if (parenMatch) {
        betrieb = cleanFragment(parenMatch[1]);
        ansprechpartner = cleanFragment(parenMatch[2]);
      } else {
        const parts = before
          .split(/\s+[-–—/]\s+|,\s+/)
          .map(cleanFragment)
          .filter(Boolean);
        if (parts.length >= 2) {
          betrieb = parts[0];
          ansprechpartner = parts[1];
          if (parts.length > 2) {
            notiz = [parts.slice(2).join(', '), notiz].filter(Boolean).join(' · ');
          }
        }
      }

      // Falls vor der Nummer nichts stand, schaue auf die vorherige Zeile (z. B. Adressblock)
      if (!betrieb && i > 0) {
        const prev = lines[i - 1];
        if (!prev.match(PHONE_REGEX)) {
          betrieb = cleanFragment(prev);
        }
      }

      // Falls Ansprechpartner nach der Nummer steht ("Herr/Frau ...")
      if (!ansprechpartner && /^(?:Herr|Frau|Hr\.|Fr\.|Dr\.)\s+/i.test(after)) {
        const afterParts = after.split(/\s+[-–—|]\s+|,\s+/);
        ansprechpartner = cleanFragment(afterParts[0]);
        notiz = cleanFragment(afterParts.slice(1).join(' · '));
      }

      drafts.push({
        id: generateId('draft'),
        betrieb: betrieb || 'Unbekannter Betrieb',
        ansprechpartner,
        telefonnummer,
        notiz,
      });
    } else if (lines.length <= 20) {
      // Prüfe ob nächste Zeile eine Telefonnummer enthält (2-Zeilen-Format: Zeile 1 = Betrieb, Zeile 2 = Tel)
      const nextLine = lines[i + 1];
      if (nextLine && nextLine.match(PHONE_REGEX)) {
        continue;
      }
      // Sonst als Eintrag ohne Telefonnummer übernehmen, damit nichts verloren geht
      const parts = line
        .split(/\s+[-–—|]\s+/)
        .map(cleanFragment)
        .filter(Boolean);
      drafts.push({
        id: generateId('draft'),
        betrieb: parts[0] || line,
        ansprechpartner: parts[1] ?? '',
        telefonnummer: '',
        notiz: parts.slice(2).join(' · '),
      });
    }
  }

  return drafts;
}
