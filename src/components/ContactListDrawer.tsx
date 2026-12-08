import { Plus, Search, Trash2, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { CALL_STATUS_META } from '../data/defaults';
import type { CallStatus, Contact } from '../types';

interface ContactListDrawerProps {
  isOpen: boolean;
  contacts: Contact[];
  activeContactId: string | null;
  onClose: () => void;
  onSelectContact: (id: string) => void;
  onDeleteContact: (id: string) => void;
  onGoToImport: () => void;
}

const FILTER_OPTIONS: Array<{ value: CallStatus | 'alle'; label: string }> = [
  { value: 'alle', label: 'Alle' },
  { value: 'offen', label: 'Offen' },
  { value: 'termin', label: 'Termine' },
  { value: 'rueckruf', label: 'Rückruf' },
  { value: 'nicht_erreicht', label: 'Nicht erreicht' },
  { value: 'kein_interesse', label: 'Kein Interesse' },
  { value: 'uebersprungen', label: 'Übersprungen' },
];

export function ContactListDrawer({
  isOpen,
  contacts,
  activeContactId,
  onClose,
  onSelectContact,
  onDeleteContact,
  onGoToImport,
}: ContactListDrawerProps) {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<CallStatus | 'alle'>('alle');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return contacts
      .map((contact, index) => ({ contact, index }))
      .filter(({ contact }) => {
        if (filter !== 'alle' && contact.status !== filter) return false;
        if (!q) return true;
        return (
          contact.betrieb.toLowerCase().includes(q) ||
          contact.ansprechpartner.toLowerCase().includes(q) ||
          contact.telefonnummer.toLowerCase().includes(q) ||
          contact.notiz.toLowerCase().includes(q)
        );
      });
  }, [contacts, filter, query]);

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Gesamte Anrufliste"
      className="fixed inset-0 z-40 flex justify-end bg-stone-950/45 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="flex h-full w-full max-w-md flex-col border-l border-stone-200 bg-[#faf9f5] shadow-2xl dark:border-zinc-800 dark:bg-[#14161a]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-stone-200 px-5 py-4 dark:border-zinc-800">
          <div>
            <h2 className="text-base font-semibold text-stone-900 dark:text-zinc-100">
              Anrufliste ({contacts.length})
            </h2>
            <p className="text-xs text-stone-500 dark:text-zinc-400">
              Direkt zu jedem Betrieb springen
            </p>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              id="drawer-add-contacts-btn"
              type="button"
              onClick={() => {
                onClose();
                onGoToImport();
              }}
              className="flex items-center gap-1 rounded-lg border border-stone-200 bg-white px-2.5 py-1.5 text-xs font-medium text-stone-700 transition-colors hover:bg-stone-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Import</span>
            </button>
            <button
              id="drawer-close-btn"
              type="button"
              onClick={onClose}
              aria-label="Liste schließen"
              className="flex h-8 w-8 items-center justify-center rounded-lg text-stone-500 transition-colors hover:bg-stone-200/70 hover:text-stone-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Suche & Filter */}
        <div className="space-y-3 border-b border-stone-200/80 px-5 py-3.5 dark:border-zinc-800/80">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-stone-400 dark:text-zinc-500" />
            <input
              id="drawer-search-input"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Betrieb, Kontakt oder Nummer suchen…"
              className="w-full rounded-xl border border-stone-200 bg-white py-2 pr-3 pl-9 text-sm text-stone-900 placeholder:text-stone-400 focus:border-emerald-700 focus:outline-none dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500 dark:focus:border-emerald-500"
            />
          </div>

          <div className="flex flex-wrap gap-1.5">
            {FILTER_OPTIONS.map((opt) => {
              const active = filter === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setFilter(opt.value)}
                  className={`rounded-lg px-2.5 py-1 text-xs font-medium transition-colors ${
                    active
                      ? 'bg-stone-900 text-white dark:bg-zinc-100 dark:text-zinc-950'
                      : 'bg-stone-200/70 text-stone-600 hover:bg-stone-200 dark:bg-zinc-800 dark:text-zinc-400 dark:hover:bg-zinc-700'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Liste */}
        <div className="flex-1 overflow-y-auto px-3 py-3">
          {filtered.length === 0 ? (
            <div className="py-12 text-center text-sm text-stone-500 dark:text-zinc-400">
              Keine passenden Kontakte gefunden.
            </div>
          ) : (
            <ul className="space-y-1.5">
              {filtered.map(({ contact, index }) => {
                const isCurrent = contact.id === activeContactId;
                const statusMeta = CALL_STATUS_META[contact.status];

                return (
                  <li
                    key={contact.id}
                    className={`group flex items-start gap-2 rounded-xl border p-3 transition-colors ${
                      isCurrent
                        ? 'border-emerald-400 bg-emerald-50/70 dark:border-emerald-700 dark:bg-emerald-950/35'
                        : 'border-stone-200/80 bg-white hover:border-stone-300 dark:border-zinc-800 dark:bg-zinc-900/70 dark:hover:border-zinc-700'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        onSelectContact(contact.id);
                        onClose();
                      }}
                      className="min-w-0 flex-1 text-left"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-[11px] font-medium text-stone-400 tabular-nums dark:text-zinc-500">
                          #{index + 1}
                        </span>
                        <span
                          className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-medium ${statusMeta.badgeClass}`}
                        >
                          {statusMeta.shortLabel}
                        </span>
                      </div>
                      <p className="mt-1 truncate text-sm font-semibold text-stone-900 dark:text-zinc-100">
                        {contact.betrieb}
                      </p>
                      <div className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-stone-500 dark:text-zinc-400">
                        {contact.ansprechpartner && <span>{contact.ansprechpartner}</span>}
                        {contact.telefonnummer && (
                          <span className="font-mono tabular-nums">{contact.telefonnummer}</span>
                        )}
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => onDeleteContact(contact.id)}
                      aria-label={`${contact.betrieb} löschen`}
                      className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-stone-400 opacity-70 transition-colors hover:bg-rose-100 hover:text-rose-700 hover:opacity-100 dark:text-zinc-500 dark:hover:bg-rose-950/60 dark:hover:text-rose-400"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
