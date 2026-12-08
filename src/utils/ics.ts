import type { Contact } from '../types';

function pad(value: number): string {
  return String(value).padStart(2, '0');
}

function toIcsUtcDate(date: Date): string {
  return (
    `${date.getUTCFullYear()}` +
    `${pad(date.getUTCMonth() + 1)}` +
    `${pad(date.getUTCDate())}T` +
    `${pad(date.getUTCHours())}` +
    `${pad(date.getUTCMinutes())}` +
    `${pad(date.getUTCSeconds())}Z`
  );
}

function escapeIcsText(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .replace(/\n/g, '\\n')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,');
}

/**
 * RFC 5545 Zeilenumbruch (Folding) bei max. 75 Zeichen.
 */
function foldIcsLine(line: string): string {
  if (line.length <= 73) return line;
  const parts: string[] = [];
  let cursor = 0;
  while (cursor < line.length) {
    const chunkLen = cursor === 0 ? 73 : 72;
    const chunk = line.slice(cursor, cursor + chunkLen);
    parts.push(cursor === 0 ? chunk : ` ${chunk}`);
    cursor += chunkLen;
  }
  return parts.join('\r\n');
}

function slugifyFilename(value: string): string {
  return value
    .toLowerCase()
    .replace(/ä/g, 'ae')
    .replace(/ö/g, 'oe')
    .replace(/ü/g, 'ue')
    .replace(/ß/g, 'ss')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
}

export function buildAppointmentIcs(contact: Contact): string | null {
  const appt = contact.appointment;
  if (!appt || !appt.date || !appt.time) return null;

  const [year, month, day] = appt.date.split('-').map(Number);
  const [hour, minute] = appt.time.split(':').map(Number);
  if (!year || !month || !day || Number.isNaN(hour) || Number.isNaN(minute)) {
    return null;
  }

  const start = new Date(year, month - 1, day, hour, minute, 0);
  if (Number.isNaN(start.getTime())) return null;

  const durationMinutes = appt.durationMinutes > 0 ? appt.durationMinutes : 30;
  const end = new Date(start.getTime() + durationMinutes * 60_000);
  const now = new Date();

  const summary = `Termin: ${contact.betrieb || 'Akquise-Kontakt'}`;
  const descriptionParts: string[] = [
    `Betrieb: ${contact.betrieb || '–'}`,
    contact.ansprechpartner ? `Ansprechpartner: ${contact.ansprechpartner}` : '',
    contact.telefonnummer ? `Telefon: ${contact.telefonnummer}` : '',
    appt.notes ? `\nTermin-Notizen:\n${appt.notes}` : '',
    contact.callNote ? `\nGesprächsnotiz:\n${contact.callNote}` : '',
    contact.notiz ? `\nKontakt-Info:\n${contact.notiz}` : '',
  ].filter(Boolean);

  const uid = `${contact.id}-${appt.date}-${appt.time.replace(':', '')}@call-cockpit.local`;

  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Call-Cockpit//Telefonakquise Assistent//DE',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${uid}`,
    `DTSTAMP:${toIcsUtcDate(now)}`,
    `DTSTART:${toIcsUtcDate(start)}`,
    `DTEND:${toIcsUtcDate(end)}`,
    `SUMMARY:${escapeIcsText(summary)}`,
    `DESCRIPTION:${escapeIcsText(descriptionParts.join('\n'))}`,
    ...(appt.location ? [`LOCATION:${escapeIcsText(appt.location)}`] : []),
    'STATUS:CONFIRMED',
    'BEGIN:VALARM',
    'TRIGGER:-PT15M',
    'ACTION:DISPLAY',
    `DESCRIPTION:${escapeIcsText(`Erinnerung: ${summary}`)}`,
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
  ];

  return `${lines.map(foldIcsLine).join('\r\n')}\r\n`;
}

export function downloadAppointmentIcs(contact: Contact): boolean {
  const ics = buildAppointmentIcs(contact);
  if (!ics) return false;

  const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const slug = slugifyFilename(contact.betrieb || 'termin');
  const datePart = contact.appointment?.date || 'datum';
  link.href = url;
  link.download = `termin-${slug || 'kontakt'}-${datePart}.ics`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  return true;
}

export function formatAppointmentDateTime(date: string, time: string): string {
  if (!date) return 'Datum offen';
  const [y, m, d] = date.split('-').map(Number);
  if (!y || !m || !d) return `${date}${time ? ` · ${time} Uhr` : ''}`;
  const dt = new Date(y, m - 1, d);
  const formattedDate = new Intl.DateTimeFormat('de-DE', {
    weekday: 'short',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(dt);
  return time ? `${formattedDate}, ${time} Uhr` : formattedDate;
}

export function getSuggestedAppointmentDate(): string {
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  // Skip Sunday to Monday for B2B convenience
  if (tomorrow.getDay() === 0) {
    tomorrow.setDate(tomorrow.getDate() + 1);
  }
  return `${tomorrow.getFullYear()}-${pad(tomorrow.getMonth() + 1)}-${pad(tomorrow.getDate())}`;
}
