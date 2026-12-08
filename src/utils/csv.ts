import { CALL_STATUS_META } from '../data/defaults';
import type { Contact, ImportedContactDraft } from '../types';
import { generateId } from './storage';

const PHONE_LOOKALIKE_RE = /^(?:\+|00)?[\d\s\-/().]{6,24}$/;

function cleanCell(value: unknown): string {
  if (value === null || value === undefined) return '';
  return String(value).replace(/\s+/g, ' ').trim();
}

function detectDelimiter(text: string): string {
  const sampleLines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)
    .slice(0, 8);

  const candidates = [';', '\t', ','];
  let best = ';';
  let bestScore = -1;

  for (const delim of candidates) {
    const counts = sampleLines.map((line) => line.split(delim).length - 1);
    const nonZero = counts.filter((c) => c > 0);
    if (nonZero.length === 0) continue;
    const avg = nonZero.reduce((a, b) => a + b, 0) / sampleLines.length;
    const consistency = nonZero.length / sampleLines.length;
    const score = avg * consistency;
    if (score > bestScore) {
      bestScore = score;
      best = delim;
    }
  }
  return best;
}

export function parseCsvMatrix(rawText: string, forcedDelimiter?: string): string[][] {
  const text = rawText.replace(/^\uFEFF/, '');
  const delimiter = forcedDelimiter ?? detectDelimiter(text);
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    const next = text[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        cell += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cell += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === delimiter) {
      row.push(cell.trim());
      cell = '';
    } else if (ch === '\r' && next === '\n') {
      row.push(cell.trim());
      if (row.some((v) => v.length > 0)) rows.push(row);
      row = [];
      cell = '';
      i += 1;
    } else if (ch === '\n' || ch === '\r') {
      row.push(cell.trim());
      if (row.some((v) => v.length > 0)) rows.push(row);
      row = [];
      cell = '';
    } else {
      cell += ch;
    }
  }

  row.push(cell.trim());
  if (row.some((v) => v.length > 0)) rows.push(row);

  return rows;
}

interface ColumnMapping {
  betrieb: number;
  ansprechpartner: number;
  firstName: number;
  lastName: number;
  telefonnummer: number;
  notiz: number[];
  hasHeader: boolean;
}

function normalizeHeader(value: string): string {
  return value
    .toLowerCase()
    .replace(/ä/g, 'ae')
    .replace(/ö/g, 'oe')
    .replace(/ü/g, 'ue')
    .replace(/ß/g, 'ss')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function inferColumnMapping(matrix: string[][]): ColumnMapping {
  const firstRow = matrix[0] ?? [];
  const normalized = firstRow.map(normalizeHeader);

  let betrieb = -1;
  let ansprechpartner = -1;
  let firstName = -1;
  let lastName = -1;
  let telefonnummer = -1;
  const notiz: number[] = [];

  normalized.forEach((h, idx) => {
    if (!h) return;
    if (
      betrieb === -1 &&
      /(betrieb|firma|firmenname|unternehmen|company|geschaeft|organisation|organization|kunde|account|laden|praxis|studio)/.test(
        h,
      )
    ) {
      betrieb = idx;
      return;
    }
    if (
      telefonnummer === -1 &&
      /(telefon|telefonnummer|tel\b|phone|mobil|handy|rufnummer|nummer|fon|mobile|durchwahl|call)/.test(
        h,
      )
    ) {
      telefonnummer = idx;
      return;
    }
    if (
      ansprechpartner === -1 &&
      /(ansprechpartner|kontaktperson|kontakt|contact|inhaber|geschaeftsfuehrer|person|vertreter)/.test(
        h,
      )
    ) {
      ansprechpartner = idx;
      return;
    }
    if (firstName === -1 && /(vorname|first name|firstname)/.test(h)) {
      firstName = idx;
      return;
    }
    if (lastName === -1 && /(nachname|familienname|last name|lastname|surname)/.test(h)) {
      lastName = idx;
      return;
    }
    if (
      /(notiz|notizen|bemerkung|kommentar|note|notes|info|infos|hinweis|branche|ort|stadt|plz|adresse|website|email|e mail|mail)/.test(
        h,
      )
    ) {
      notiz.push(idx);
    }
  });

  // Fallback for generic "name" column
  if (betrieb === -1) {
    const nameIdx = normalized.findIndex((h) => h === 'name' || h === 'bezeichnung');
    if (nameIdx !== -1) betrieb = nameIdx;
  }

  const recognizedCount =
    (betrieb !== -1 ? 1 : 0) +
    (telefonnummer !== -1 ? 1 : 0) +
    (ansprechpartner !== -1 || firstName !== -1 || lastName !== -1 ? 1 : 0) +
    (notiz.length > 0 ? 1 : 0);

  const hasHeader = recognizedCount >= 2 || (recognizedCount >= 1 && matrix.length > 1 && !PHONE_LOOKALIKE_RE.test(firstRow[telefonnummer] ?? ''));

  const dataRows = hasHeader ? matrix.slice(1) : matrix;

  // Heuristic phone column detection if header wasn't recognized
  if (telefonnummer === -1 && dataRows.length > 0) {
    const colCount = Math.max(...dataRows.map((r) => r.length));
    let bestCol = -1;
    let bestHits = 0;
    for (let c = 0; c < colCount; c += 1) {
      let hits = 0;
      for (const row of dataRows.slice(0, 20)) {
        const val = (row[c] ?? '').trim();
        const digits = val.replace(/[^\d]/g, '');
        if (digits.length >= 6 && PHONE_LOOKALIKE_RE.test(val)) {
          hits += 1;
        }
      }
      if (hits > bestHits) {
        bestHits = hits;
        bestCol = c;
      }
    }
    if (bestCol !== -1) telefonnummer = bestCol;
  }

  // Fallback positional mapping if still missing
  const colCount = Math.max(...matrix.map((r) => r.length), 0);
  const used = new Set([betrieb, ansprechpartner, firstName, lastName, telefonnummer, ...notiz].filter((i) => i >= 0));
  const remaining = Array.from({ length: colCount }, (_, i) => i).filter((i) => !used.has(i));

  if (betrieb === -1 && remaining.length > 0) {
    betrieb = remaining.shift()!;
  }
  if (ansprechpartner === -1 && firstName === -1 && lastName === -1 && remaining.length > 0) {
    // Only map second non-phone column to ansprechpartner if we have at least 3 columns
    if (colCount >= 3) {
      ansprechpartner = remaining.shift()!;
    }
  }
  if (telefonnummer === -1 && remaining.length > 0) {
    telefonnummer = remaining.shift()!;
  }
  if (notiz.length === 0 && remaining.length > 0) {
    notiz.push(...remaining);
  }

  return {
    betrieb,
    ansprechpartner,
    firstName,
    lastName,
    telefonnummer,
    notiz,
    hasHeader,
  };
}

export function matrixToDraftContacts(matrix: string[][]): ImportedContactDraft[] {
  const cleaned = matrix
    .map((r) => r.map(cleanCell))
    .filter((r) => r.some((cell) => cell.length > 0));

  if (cleaned.length === 0) return [];

  const map = inferColumnMapping(cleaned);
  const headers = map.hasHeader ? cleaned[0] : [];
  const rows = map.hasHeader ? cleaned.slice(1) : cleaned;

  const drafts: ImportedContactDraft[] = [];

  for (const row of rows) {
    const betrieb = map.betrieb >= 0 ? row[map.betrieb] ?? '' : '';
    const telefonnummer = map.telefonnummer >= 0 ? row[map.telefonnummer] ?? '' : '';

    let ansprechpartner = map.ansprechpartner >= 0 ? row[map.ansprechpartner] ?? '' : '';
    if (!ansprechpartner && (map.firstName >= 0 || map.lastName >= 0)) {
      const fn = map.firstName >= 0 ? row[map.firstName] ?? '' : '';
      const ln = map.lastName >= 0 ? row[map.lastName] ?? '' : '';
      ansprechpartner = [fn, ln].filter(Boolean).join(' ').trim();
    }

    const notizParts = map.notiz
      .map((idx) => {
        const val = row[idx] ?? '';
        if (!val) return '';
        const h = headers[idx];
        if (map.notiz.length > 1 && h && !/notiz|bemerkung|note/i.test(h)) {
          return `${h}: ${val}`;
        }
        return val;
      })
      .filter(Boolean);

    const notiz = notizParts.join(' · ');

    if (!betrieb && !telefonnummer && !ansprechpartner) continue;

    drafts.push({
      id: generateId('draft'),
      betrieb: betrieb || ansprechpartner || 'Unbekannter Betrieb',
      ansprechpartner: betrieb ? ansprechpartner : '',
      telefonnummer,
      notiz,
    });
  }

  return drafts;
}

export async function parseSpreadsheetFile(file: File): Promise<ImportedContactDraft[]> {
  const lower = file.name.toLowerCase();

  if (lower.endsWith('.xlsx') || lower.endsWith('.xls')) {
    const XLSX = await import('xlsx');
    const buffer = await file.arrayBuffer();
    const workbook = XLSX.read(buffer, { type: 'array' });
    const firstSheetName = workbook.SheetNames[0];
    if (!firstSheetName) return [];
    const sheet = workbook.Sheets[firstSheetName];
    const matrix = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
      header: 1,
      defval: '',
      raw: false,
    });
    const stringMatrix = matrix.map((row) =>
      Array.isArray(row) ? row.map(cleanCell) : [cleanCell(row)],
    );
    return matrixToDraftContacts(stringMatrix);
  }

  // CSV / TSV / TXT with UTF-8 + Windows-1252 fallback for German umlauts
  const buffer = await file.arrayBuffer();
  let text = new TextDecoder('utf-8').decode(buffer);
  if (text.includes('\uFFFD')) {
    try {
      text = new TextDecoder('windows-1252').decode(buffer);
    } catch {
      // Keep utf-8 text
    }
  }
  const matrix = parseCsvMatrix(text);
  return matrixToDraftContacts(matrix);
}

function escapeCsvCell(value: string): string {
  const str = value ?? '';
  if (/[;"\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function exportContactsToCsv(contacts: Contact[], filenamePrefix = 'call-cockpit-ergebnisse'): void {
  const headers = [
    'Betrieb',
    'Ansprechpartner',
    'Telefonnummer',
    'Status',
    'Termin Datum',
    'Termin Uhrzeit',
    'Termin Dauer (Min)',
    'Termin Ort',
    'Termin Notizen',
    'Anruf-Notiz',
    'Kontakt-Notiz',
    'Zuletzt bearbeitet',
  ];

  const rows = contacts.map((c) => [
    c.betrieb,
    c.ansprechpartner,
    c.telefonnummer,
    CALL_STATUS_META[c.status]?.label ?? c.status,
    c.appointment?.date ?? '',
    c.appointment?.time ?? '',
    c.appointment?.date ? String(c.appointment.durationMinutes || 30) : '',
    c.appointment?.location ?? '',
    c.appointment?.notes ?? '',
    c.callNote ?? '',
    c.notiz ?? '',
    c.calledAt
      ? new Intl.DateTimeFormat('de-DE', {
          dateStyle: 'short',
          timeStyle: 'short',
        }).format(new Date(c.calledAt))
      : '',
  ]);

  const csvBody = [headers, ...rows]
    .map((row) => row.map(escapeCsvCell).join(';'))
    .join('\r\n');

  // UTF-8 BOM sorgt dafür, dass deutsches Excel Umlaute sofort korrekt darstellt
  const blob = new Blob([`\uFEFF${csvBody}`], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const dateStamp = new Date().toISOString().slice(0, 10);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${filenamePrefix}-${dateStamp}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
