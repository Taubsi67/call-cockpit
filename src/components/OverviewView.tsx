import {
  ArrowUpRight,
  CalendarCheck,
  Clock,
  Download,
  MapPin,
  Phone,
  Search,
  Trash2,
  User,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { CALL_STATUS_META } from '../data/defaults';
import type { CallStatus, Contact } from '../types';
import { exportContactsToCsv } from '../utils/csv';
import { downloadAppointmentIcs, formatAppointmentDateTime } from '../utils/ics';

interface OverviewViewProps {
  contacts: Contact[];
  onJumpToContact: (contactId: string) => void;
  onDeleteContact: (contactId: string) => void;
  onNotify: (text: string, tone?: 'neutral' | 'success' | 'warning' | 'error') => void;
}

type OverviewTab = 'appointments' | 'calls';

const STATUS_FILTERS: Array<{ value: CallStatus | 'alle' | 'bearbeitet'; label: string }> = [
  { value: 'bearbeitet', label: 'Bearbeitet' },
  { value: 'alle', label: 'Alle' },
  { value: 'termin', label: 'Termine' },
  { value: 'rueckruf', label: 'Rückruf' },
  { value: 'nicht_erreicht', label: 'Nicht erreicht' },
  { value: 'kein_interesse', label: 'Kein Interesse' },
  { value: 'uebersprungen', label: 'Übersprungen' },
  { value: 'offen', label: 'Offen' },
];

export function OverviewView({
  contacts,
  onJumpToContact,
  onDeleteContact,
  onNotify,
}: OverviewViewProps) {
  const [tab, setTab] = useState<OverviewTab>('appointments');
  const [statusFilter, setStatusFilter] = useState<CallStatus | 'alle' | 'bearbeitet'>('bearbeitet');
  const [search, setSearch] = useState('');

  const stats = useMemo(() => {
    const total = contacts.length;
    const termin = contacts.filter((c) => c.status === 'termin').length;
    const rueckruf = contacts.filter((c) => c.status === 'rueckruf').length;
    const nichtErreicht = contacts.filter((c) => c.status === 'nicht_erreicht').length;
    const keinInteresse = contacts.filter((c) => c.status === 'kein_interesse').length;
    const offen = contacts.filter((c) => c.status === 'offen').length;
    const bearbeitet = total - offen;
    return { total, bearbeitet, termin, rueckruf, nichtErreicht, keinInteresse, offen };
  }, [contacts]);

  const appointments = useMemo(() => {
    return contacts
      .filter((c) => c.status === 'termin')
      .sort((a, b) => {
        const keyA = `${a.appointment?.date ?? '9999-99-99'} ${a.appointment?.time ?? '99:99'}`;
        const keyB = `${b.appointment?.date ?? '9999-99-99'} ${b.appointment?.time ?? '99:99'}`;
        return keyA.localeCompare(keyB);
      });
  }, [contacts]);

  const filteredCalls = useMemo(() => {
    const q = search.trim().toLowerCase();
    return contacts.filter((c) => {
      if (statusFilter === 'bearbeitet' && c.status === 'offen') return false;
      if (statusFilter !== 'alle' && statusFilter !== 'bearbeitet' && c.status !== statusFilter) {
        return false;
      }
      if (!q) return true;
      return (
        c.betrieb.toLowerCase().includes(q) ||
        c.ansprechpartner.toLowerCase().includes(q) ||
        c.telefonnummer.toLowerCase().includes(q) ||
        c.callNote.toLowerCase().includes(q) ||
        (c.appointment?.notes ?? '').toLowerCase().includes(q)
      );
    });
  }, [contacts, statusFilter, search]);

  const handleExportAllCsv = () => {
    if (contacts.length === 0) {
      onNotify('Keine Kontakte zum Exportieren vorhanden.', 'warning');
      return;
    }
    exportContactsToCsv(contacts, 'call-cockpit-ergebnisse');
    onNotify(`${contacts.length} Einträge als CSV exportiert.`, 'success');
  };

  const handleExportAppointmentsCsv = () => {
    if (appointments.length === 0) {
      onNotify('Noch keine vereinbarten Termine vorhanden.', 'warning');
      return;
    }
    exportContactsToCsv(appointments, 'call-cockpit-termine');
    onNotify(`${appointments.length} Termine als CSV exportiert.`, 'success');
  };

  const handleDownloadIcs = (contact: Contact) => {
    const ok = downloadAppointmentIcs(contact);
    if (ok) {
      onNotify(`Kalenderdatei für ${contact.betrieb} heruntergeladen.`, 'success');
    } else {
      onNotify('Datum oder Uhrzeit fehlt für den .ics-Export.', 'warning');
    }
  };

  return (
    <div className="space-y-5">
      {/* Kopfzeile + Export-Buttons */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-stone-950 dark:text-zinc-50">
            Übersicht & Export
          </h1>
          <p className="mt-1 text-sm text-stone-500 dark:text-zinc-400">
            Alle bearbeiteten Anrufe und vereinbarten Termine auf einen Blick.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {appointments.length > 0 && (
            <button
              id="overview-export-appointments-csv-btn"
              type="button"
              onClick={handleExportAppointmentsCsv}
              className="flex items-center gap-1.5 rounded-xl border border-emerald-300 bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-900 transition-colors hover:bg-emerald-100 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-200 dark:hover:bg-emerald-950"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Termine als CSV ({appointments.length})</span>
            </button>
          )}
          <button
            id="overview-export-all-csv-btn"
            type="button"
            disabled={contacts.length === 0}
            onClick={handleExportAllCsv}
            className="flex items-center gap-1.5 rounded-xl bg-stone-900 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-stone-800 disabled:opacity-40 dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-white"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Ergebnisse als CSV</span>
          </button>
        </div>
      </div>

      {/* Ruhige Kennzahlen-Leiste */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {[
          { label: 'Gesamt', value: stats.total, accent: 'text-stone-950 dark:text-zinc-50' },
          { label: 'Bearbeitet', value: stats.bearbeitet, accent: 'text-stone-950 dark:text-zinc-50' },
          {
            label: 'Termine',
            value: stats.termin,
            accent: 'text-emerald-700 dark:text-emerald-400',
          },
          {
            label: 'Rückrufe',
            value: stats.rueckruf,
            accent: 'text-amber-700 dark:text-amber-400',
          },
          {
            label: 'Nicht erreicht',
            value: stats.nichtErreicht,
            accent: 'text-slate-700 dark:text-slate-300',
          },
          {
            label: 'Kein Interesse',
            value: stats.keinInteresse,
            accent: 'text-rose-700 dark:text-rose-400',
          },
        ].map((metric) => (
          <div key={metric.label} className="surface-card rounded-2xl px-4 py-3.5">
            <p className="text-xs font-medium text-stone-500 dark:text-zinc-400">
              {metric.label}
            </p>
            <p className={`mt-1 font-mono text-2xl font-semibold tabular-nums ${metric.accent}`}>
              {metric.value}
            </p>
          </div>
        ))}
      </div>

      {/* Sub-Tabs */}
      <div className="flex items-center gap-2 border-b border-stone-200 pb-3 dark:border-zinc-800">
        <button
          id="overview-tab-appointments"
          type="button"
          onClick={() => setTab('appointments')}
          className={`flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition-colors ${
            tab === 'appointments'
              ? 'bg-stone-900 text-white dark:bg-zinc-100 dark:text-zinc-950'
              : 'bg-white text-stone-600 hover:bg-stone-100 dark:bg-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800'
          }`}
        >
          <CalendarCheck className="h-4 w-4" />
          <span>Vereinbarte Termine</span>
          <span className="rounded-full bg-emerald-600/15 px-2 py-0.5 font-mono text-xs tabular-nums">
            {appointments.length}
          </span>
        </button>

        <button
          id="overview-tab-calls"
          type="button"
          onClick={() => setTab('calls')}
          className={`flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition-colors ${
            tab === 'calls'
              ? 'bg-stone-900 text-white dark:bg-zinc-100 dark:text-zinc-950'
              : 'bg-white text-stone-600 hover:bg-stone-100 dark:bg-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800'
          }`}
        >
          <Phone className="h-4 w-4" />
          <span>Alle Anrufe</span>
          <span className="rounded-full bg-stone-500/15 px-2 py-0.5 font-mono text-xs tabular-nums">
            {stats.bearbeitet}/{stats.total}
          </span>
        </button>
      </div>

      {/* TAB: Vereinbarte Termine */}
      {tab === 'appointments' && (
        <div>
          {appointments.length === 0 ? (
            <div className="surface-card rounded-2xl p-10 text-center">
              <CalendarCheck className="mx-auto h-8 w-8 text-stone-300 dark:text-zinc-600" />
              <p className="mt-3 text-base font-semibold text-stone-800 dark:text-zinc-200">
                Noch keine Termine eingetragen
              </p>
              <p className="mt-1 text-sm text-stone-500 dark:text-zinc-400">
                Sobald du im Cockpit bei einem Kontakt „Termin vereinbart“ wählst, erscheint er hier inklusive .ics-Export.
              </p>
            </div>
          ) : (
            <div className="grid gap-3.5 md:grid-cols-2">
              {appointments.map((contact) => {
                const appt = contact.appointment;
                return (
                  <article
                    key={contact.id}
                    className="surface-card flex flex-col justify-between gap-4 rounded-2xl p-5"
                  >
                    <div>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 font-mono text-xs font-semibold text-emerald-800 dark:border-emerald-800/70 dark:bg-emerald-950/50 dark:text-emerald-300">
                          <Clock className="h-3.5 w-3.5" />
                          <span>
                            {formatAppointmentDateTime(appt?.date ?? '', appt?.time ?? '')}
                          </span>
                        </span>
                        {appt?.durationMinutes && (
                          <span className="text-xs text-stone-500 dark:text-zinc-400">
                            {appt.durationMinutes} Min.
                          </span>
                        )}
                      </div>

                      <h3 className="mt-3 text-lg font-semibold tracking-tight text-stone-950 dark:text-zinc-50">
                        {contact.betrieb}
                      </h3>

                      <div className="mt-2 space-y-1 text-sm text-stone-600 dark:text-zinc-300">
                        {contact.ansprechpartner && (
                          <p className="flex items-center gap-2">
                            <User className="h-3.5 w-3.5 text-stone-400 dark:text-zinc-500" />
                            <span>{contact.ansprechpartner}</span>
                          </p>
                        )}
                        {contact.telefonnummer && (
                          <p className="flex items-center gap-2 font-mono text-xs tabular-nums">
                            <Phone className="h-3.5 w-3.5 text-stone-400 dark:text-zinc-500" />
                            <span>{contact.telefonnummer}</span>
                          </p>
                        )}
                        {appt?.location && (
                          <p className="flex items-center gap-2 text-xs text-stone-500 dark:text-zinc-400">
                            <MapPin className="h-3.5 w-3.5 text-stone-400 dark:text-zinc-500" />
                            <span>{appt.location}</span>
                          </p>
                        )}
                      </div>

                      {(appt?.notes || contact.callNote) && (
                        <p className="mt-3 rounded-xl bg-stone-100/80 px-3 py-2 text-xs leading-relaxed text-stone-600 dark:bg-zinc-800/70 dark:text-zinc-300">
                          {appt?.notes || contact.callNote}
                        </p>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-stone-100 pt-3 dark:border-zinc-800">
                      <button
                        type="button"
                        onClick={() => onJumpToContact(contact.id)}
                        className="flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-stone-600 transition-colors hover:bg-stone-100 hover:text-stone-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
                      >
                        <span>Im Cockpit öffnen</span>
                        <ArrowUpRight className="h-3.5 w-3.5" />
                      </button>

                      <button
                        type="button"
                        onClick={() => handleDownloadIcs(contact)}
                        className="flex items-center gap-1.5 rounded-xl bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-emerald-800 dark:bg-emerald-600 dark:hover:bg-emerald-500"
                      >
                        <Download className="h-3.5 w-3.5" />
                        <span>.ics laden</span>
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB: Alle Anrufe */}
      {tab === 'calls' && (
        <div className="space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative max-w-sm flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-stone-400 dark:text-zinc-500" />
              <input
                id="overview-search-input"
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Suchen nach Betrieb, Kontakt, Notiz…"
                className="w-full rounded-xl border border-stone-200 bg-white py-2 pr-3 pl-9 text-sm text-stone-900 placeholder:text-stone-400 focus:border-emerald-700 focus:outline-none dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500"
              />
            </div>

            <div className="flex flex-wrap gap-1.5">
              {STATUS_FILTERS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setStatusFilter(opt.value)}
                  className={`rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors ${
                    statusFilter === opt.value
                      ? 'bg-stone-900 text-white dark:bg-zinc-100 dark:text-zinc-950'
                      : 'border border-stone-200 bg-white text-stone-600 hover:bg-stone-50 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {filteredCalls.length === 0 ? (
            <div className="surface-card rounded-2xl p-10 text-center text-sm text-stone-500 dark:text-zinc-400">
              Keine Einträge für diesen Filter gefunden.
            </div>
          ) : (
            <div className="surface-card overflow-hidden rounded-2xl">
              <div className="divide-y divide-stone-100 dark:divide-zinc-800/80">
                {filteredCalls.map((contact) => {
                  const meta = CALL_STATUS_META[contact.status];
                  return (
                    <div
                      key={contact.id}
                      className="flex flex-col justify-between gap-3 px-4 py-3.5 transition-colors hover:bg-stone-50/70 sm:flex-row sm:items-center sm:px-5 dark:hover:bg-zinc-900/50"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="truncate text-sm font-semibold text-stone-950 dark:text-zinc-100">
                            {contact.betrieb}
                          </span>
                          <span
                            className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-medium ${meta.badgeClass}`}
                          >
                            {meta.label}
                          </span>
                        </div>

                        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-stone-500 dark:text-zinc-400">
                          {contact.ansprechpartner && <span>{contact.ansprechpartner}</span>}
                          {contact.telefonnummer && (
                            <span className="font-mono tabular-nums">{contact.telefonnummer}</span>
                          )}
                          {contact.status === 'termin' && contact.appointment?.date && (
                            <span className="font-medium text-emerald-700 dark:text-emerald-400">
                              Termin:{' '}
                              {formatAppointmentDateTime(
                                contact.appointment.date,
                                contact.appointment.time,
                              )}
                            </span>
                          )}
                        </div>

                        {(contact.callNote || contact.appointment?.notes) && (
                          <p className="mt-1.5 line-clamp-2 text-xs text-stone-600 dark:text-zinc-300">
                            {contact.appointment?.notes || contact.callNote}
                          </p>
                        )}
                      </div>

                      <div className="flex shrink-0 items-center gap-1.5">
                        {contact.status === 'termin' && contact.appointment?.date && (
                          <button
                            type="button"
                            onClick={() => handleDownloadIcs(contact)}
                            title="Als .ics herunterladen"
                            className="flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-xs font-medium text-emerald-800 hover:bg-emerald-100 dark:border-emerald-800/70 dark:bg-emerald-950/50 dark:text-emerald-300"
                          >
                            <Download className="h-3.5 w-3.5" />
                            <span>.ics</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onJumpToContact(contact.id)}
                          className="flex items-center gap-1 rounded-lg border border-stone-200 bg-white px-2.5 py-1.5 text-xs font-medium text-stone-700 hover:bg-stone-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800"
                        >
                          <span>Öffnen</span>
                          <ArrowUpRight className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteContact(contact.id)}
                          aria-label={`${contact.betrieb} löschen`}
                          className="flex h-8 w-8 items-center justify-center rounded-lg text-stone-400 transition-colors hover:bg-rose-50 hover:text-rose-700 dark:text-zinc-500 dark:hover:bg-rose-950/50 dark:hover:text-rose-400"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
