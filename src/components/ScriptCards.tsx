import {
  ArrowDown,
  ArrowUp,
  BookOpen,
  Check,
  Lightbulb,
  Pencil,
  Plus,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import { Fragment, useState } from 'react';
import { DEFAULT_SCRIPT_CARDS } from '../data/defaults';
import type { Contact, ScriptCard } from '../types';
import { generateId } from '../utils/storage';

interface ScriptCardsProps {
  cards: ScriptCard[];
  checkedIds: string[];
  activeContact: Contact | null;
  callerName: string;
  onToggleChecked: (cardId: string) => void;
  onResetChecked: () => void;
  onUpdateCards: (cards: ScriptCard[]) => void;
}

const PLACEHOLDER_RE = /(\[Betrieb\]|\[Ansprechpartner\]|\[Dein Name\])/gi;

function renderInterpolatedContent(
  text: string,
  contact: Contact | null,
  callerName: string,
) {
  const parts = text.split(PLACEHOLDER_RE);

  return parts.map((part, idx) => {
    const lower = part.toLowerCase();
    if (lower === '[betrieb]') {
      const value = contact?.betrieb?.trim() || 'dem Betrieb';
      return (
        <span
          key={idx}
          className="rounded-md bg-emerald-100/80 px-1.5 py-0.5 font-semibold text-emerald-950 dark:bg-emerald-950/80 dark:text-emerald-200"
        >
          {value}
        </span>
      );
    }
    if (lower === '[ansprechpartner]') {
      const value = contact?.ansprechpartner?.trim() || 'Damen und Herren';
      return (
        <span
          key={idx}
          className="rounded-md bg-amber-100/80 px-1.5 py-0.5 font-semibold text-amber-950 dark:bg-amber-950/70 dark:text-amber-200"
        >
          {value}
        </span>
      );
    }
    if (lower === '[dein name]') {
      const value = callerName.trim() || '[Dein Name]';
      return (
        <span
          key={idx}
          className="rounded-md bg-stone-200/80 px-1.5 py-0.5 font-semibold text-stone-900 dark:bg-zinc-800 dark:text-zinc-100"
        >
          {value}
        </span>
      );
    }
    return <Fragment key={idx}>{part}</Fragment>;
  });
}

export function ScriptCards({
  cards,
  checkedIds,
  activeContact,
  callerName,
  onToggleChecked,
  onResetChecked,
  onUpdateCards,
}: ScriptCardsProps) {
  const [editMode, setEditMode] = useState(false);
  const [confirmRestore, setConfirmRestore] = useState(false);

  const checkedSet = new Set(checkedIds);
  const completedCount = cards.filter((c) => checkedSet.has(c.id)).length;
  const progressPct = cards.length > 0 ? Math.round((completedCount / cards.length) * 100) : 0;

  const handleCardFieldChange = (
    cardId: string,
    field: keyof Omit<ScriptCard, 'id'>,
    value: string,
  ) => {
    onUpdateCards(
      cards.map((card) => (card.id === cardId ? { ...card, [field]: value } : card)),
    );
  };

  const handleMoveCard = (index: number, direction: -1 | 1) => {
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= cards.length) return;
    const next = [...cards];
    const [moved] = next.splice(index, 1);
    next.splice(targetIndex, 0, moved);
    onUpdateCards(next);
  };

  const handleDeleteCard = (cardId: string) => {
    onUpdateCards(cards.filter((c) => c.id !== cardId));
  };

  const handleAddCard = () => {
    const newCard: ScriptCard = {
      id: generateId('script'),
      phase: `Phase ${cards.length + 1}`,
      title: 'Neue Gesprächsphase',
      content: 'Dein Gesprächsleitfaden für [Betrieb]…',
      tip: '',
    };
    onUpdateCards([...cards, newCard]);
  };

  const handleRestoreDefaults = () => {
    if (!confirmRestore) {
      setConfirmRestore(true);
      window.setTimeout(() => setConfirmRestore(false), 4000);
      return;
    }
    onUpdateCards(DEFAULT_SCRIPT_CARDS.map((c) => ({ ...c })));
    onResetChecked();
    setConfirmRestore(false);
  };

  return (
    <section aria-label="Gesprächsleitfaden" className="space-y-3.5">
      {/* Kopfzeile & Fortschritt */}
      <div className="surface-card rounded-2xl p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <BookOpen className="h-4 w-4 text-emerald-700 dark:text-emerald-400" />
            <h2 className="text-sm font-semibold tracking-tight text-stone-900 dark:text-zinc-100">
              Skript-Karteikarten
            </h2>
            {!editMode && cards.length > 0 && (
              <span className="rounded-full bg-stone-100 px-2 py-0.5 font-mono text-xs font-medium text-stone-600 tabular-nums dark:bg-zinc-800 dark:text-zinc-300">
                {completedCount}/{cards.length}
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5">
            {!editMode && completedCount > 0 && (
              <button
                id="script-reset-checks-btn"
                type="button"
                onClick={onResetChecked}
                title="Alle Häkchen zurücksetzen"
                className="flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-stone-500 transition-colors hover:bg-stone-100 hover:text-stone-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Reset</span>
              </button>
            )}

            <button
              id="script-edit-mode-btn"
              type="button"
              onClick={() => {
                setEditMode((prev) => !prev);
                setConfirmRestore(false);
              }}
              className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                editMode
                  ? 'bg-stone-900 text-white dark:bg-zinc-100 dark:text-zinc-950'
                  : 'border border-stone-200 bg-white text-stone-700 hover:bg-stone-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800'
              }`}
            >
              {editMode ? (
                <>
                  <Check className="h-3.5 w-3.5" />
                  <span>Fertig</span>
                </>
              ) : (
                <>
                  <Pencil className="h-3.5 w-3.5" />
                  <span>Bearbeiten</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Gesprächs-Fortschrittsbalken */}
        {!editMode && cards.length > 0 && (
          <div className="mt-3">
            <div className="h-2 w-full overflow-hidden rounded-full bg-stone-200/80 dark:bg-zinc-800">
              <div
                className="h-full rounded-full bg-emerald-600 transition-all duration-300 ease-out dark:bg-emerald-500"
                style={{ width: `${progressPct}%` }}
              />
            </div>
            <div className="mt-1.5 flex items-center justify-between text-[11px] text-stone-500 dark:text-zinc-400">
              <span>
                {completedCount === cards.length
                  ? 'Alle Gesprächsphasen durchlaufen'
                  : 'Tippe auf eine Karte, um sie im Gespräch abzuhaken'}
              </span>
              <span className="font-mono tabular-nums">{progressPct}%</span>
            </div>
          </div>
        )}

        {editMode && (
          <p className="mt-2.5 text-xs leading-relaxed text-stone-500 dark:text-zinc-400">
            Tipp: Platzhalter wie{' '}
            <code className="rounded bg-stone-100 px-1 py-0.5 font-mono text-[11px] dark:bg-zinc-800">
              [Betrieb]
            </code>
            ,{' '}
            <code className="rounded bg-stone-100 px-1 py-0.5 font-mono text-[11px] dark:bg-zinc-800">
              [Ansprechpartner]
            </code>{' '}
            und{' '}
            <code className="rounded bg-stone-100 px-1 py-0.5 font-mono text-[11px] dark:bg-zinc-800">
              [Dein Name]
            </code>{' '}
            werden im Anruf automatisch ausgefüllt.
          </p>
        )}
      </div>

      {/* Kartenliste */}
      {!editMode ? (
        cards.length === 0 ? (
          <div className="surface-card rounded-2xl p-6 text-center">
            <p className="text-sm text-stone-500 dark:text-zinc-400">
              Noch keine Skript-Karten vorhanden.
            </p>
            <button
              type="button"
              onClick={() => setEditMode(true)}
              className="mt-3 rounded-xl bg-stone-900 px-4 py-2 text-xs font-medium text-white hover:bg-stone-800 dark:bg-zinc-100 dark:text-zinc-950"
            >
              Erste Karte erstellen
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            {cards.map((card, idx) => {
              const checked = checkedSet.has(card.id);
              return (
                <button
                  key={card.id}
                  id={`script-card-${idx + 1}`}
                  type="button"
                  onClick={() => onToggleChecked(card.id)}
                  aria-pressed={checked}
                  className={`group w-full rounded-2xl border p-4 text-left transition-all duration-150 sm:p-5 ${
                    checked
                      ? 'border-emerald-200/90 bg-emerald-50/45 dark:border-emerald-900/60 dark:bg-emerald-950/20'
                      : 'surface-card hover:border-stone-300 dark:hover:border-zinc-700'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <span
                        className={`block text-[11px] font-semibold tracking-wider uppercase ${
                          checked
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-stone-400 dark:text-zinc-500'
                        }`}
                      >
                        {card.phase || `Schritt ${idx + 1}`}
                      </span>
                      <h3
                        className={`mt-0.5 text-[16px] font-semibold tracking-tight ${
                          checked
                            ? 'text-stone-500 line-through decoration-emerald-600/50 dark:text-zinc-400'
                            : 'text-stone-900 dark:text-zinc-50'
                        }`}
                      >
                        {card.title}
                      </h3>
                    </div>

                    <span
                      className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border transition-all ${
                        checked
                          ? 'border-emerald-600 bg-emerald-600 text-white dark:border-emerald-500 dark:bg-emerald-500'
                          : 'border-stone-300 bg-white text-transparent group-hover:border-emerald-600 dark:border-zinc-600 dark:bg-zinc-900 dark:group-hover:border-emerald-400'
                      }`}
                    >
                      <Check className="h-4 w-4" strokeWidth={2.6} />
                    </span>
                  </div>

                  <p
                    className={`mt-3 text-[15px] leading-relaxed whitespace-pre-line ${
                      checked
                        ? 'text-stone-500 dark:text-zinc-400'
                        : 'text-stone-700 dark:text-zinc-200'
                    }`}
                  >
                    {renderInterpolatedContent(card.content, activeContact, callerName)}
                  </p>

                  {card.tip && (
                    <div
                      className={`mt-3 flex items-start gap-2 rounded-xl px-3 py-2 text-xs leading-relaxed ${
                        checked
                          ? 'bg-emerald-100/50 text-emerald-900/70 dark:bg-emerald-950/30 dark:text-emerald-300/70'
                          : 'bg-stone-100/80 text-stone-600 dark:bg-zinc-800/70 dark:text-zinc-400'
                      }`}
                    >
                      <Lightbulb className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-amber-400" />
                      <span>{card.tip}</span>
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        )
      ) : (
        /* Bearbeitungs-Modus */
        <div className="space-y-3">
          {cards.map((card, index) => (
            <div key={card.id} className="surface-card rounded-2xl p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-xs font-medium text-stone-400 dark:text-zinc-500">
                  Karte #{index + 1}
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    disabled={index === 0}
                    onClick={() => handleMoveCard(index, -1)}
                    aria-label="Karte nach oben verschieben"
                    className="flex h-7 w-7 items-center justify-center rounded-lg border border-stone-200 text-stone-600 transition-colors hover:bg-stone-100 disabled:opacity-30 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
                  >
                    <ArrowUp className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={index === cards.length - 1}
                    onClick={() => handleMoveCard(index, 1)}
                    aria-label="Karte nach unten verschieben"
                    className="flex h-7 w-7 items-center justify-center rounded-lg border border-stone-200 text-stone-600 transition-colors hover:bg-stone-100 disabled:opacity-30 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
                  >
                    <ArrowDown className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteCard(card.id)}
                    aria-label="Karte löschen"
                    className="ml-1 flex h-7 w-7 items-center justify-center rounded-lg border border-stone-200 text-stone-500 transition-colors hover:border-rose-300 hover:bg-rose-50 hover:text-rose-700 dark:border-zinc-700 dark:text-zinc-400 dark:hover:border-rose-800 dark:hover:bg-rose-950/50 dark:hover:text-rose-400"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              <div className="grid gap-2.5 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-stone-500 dark:text-zinc-400">
                    Phase / Etikett
                  </label>
                  <input
                    type="text"
                    value={card.phase}
                    onChange={(e) => handleCardFieldChange(card.id, 'phase', e.target.value)}
                    placeholder="z. B. Phase 1 · Einstieg"
                    className="w-full rounded-xl border border-stone-200 bg-stone-50 px-3 py-2 text-sm text-stone-900 focus:border-emerald-700 focus:bg-white focus:outline-none dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:focus:border-emerald-500"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-stone-500 dark:text-zinc-400">
                    Titel
                  </label>
                  <input
                    type="text"
                    value={card.title}
                    onChange={(e) => handleCardFieldChange(card.id, 'title', e.target.value)}
                    placeholder="Kurzer Titel der Karte"
                    className="w-full rounded-xl border border-stone-200 bg-stone-50 px-3 py-2 text-sm text-stone-900 focus:border-emerald-700 focus:bg-white focus:outline-none dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:focus:border-emerald-500"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-medium text-stone-500 dark:text-zinc-400">
                  Skripttext
                </label>
                <textarea
                  rows={4}
                  value={card.content}
                  onChange={(e) => handleCardFieldChange(card.id, 'content', e.target.value)}
                  placeholder="Dein Gesprächsleitfaden…"
                  className="w-full rounded-xl border border-stone-200 bg-stone-50 px-3 py-2 text-sm leading-relaxed text-stone-900 focus:border-emerald-700 focus:bg-white focus:outline-none dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-medium text-stone-500 dark:text-zinc-400">
                  Kurzer Hinweis / Tipp (optional)
                </label>
                <input
                  type="text"
                  value={card.tip ?? ''}
                  onChange={(e) => handleCardFieldChange(card.id, 'tip', e.target.value)}
                  placeholder="z. B. Kurz pausieren und ausreden lassen"
                  className="w-full rounded-xl border border-stone-200 bg-stone-50 px-3 py-2 text-sm text-stone-900 focus:border-emerald-700 focus:bg-white focus:outline-none dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:focus:border-emerald-500"
                />
              </div>
            </div>
          ))}

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <button
              id="script-add-card-btn"
              type="button"
              onClick={handleAddCard}
              className="flex items-center gap-1.5 rounded-xl bg-stone-900 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-stone-800 dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-white"
            >
              <Plus className="h-4 w-4" />
              <span>Neue Karte hinzufügen</span>
            </button>

            <button
              id="script-restore-defaults-btn"
              type="button"
              onClick={handleRestoreDefaults}
              className={`flex items-center gap-1.5 rounded-xl border px-3.5 py-2.5 text-xs font-medium transition-colors ${
                confirmRestore
                  ? 'border-amber-400 bg-amber-50 text-amber-900 dark:border-amber-700 dark:bg-amber-950/60 dark:text-amber-200'
                  : 'border-stone-200 bg-white text-stone-600 hover:bg-stone-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800'
              }`}
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>{confirmRestore ? 'Nochmal klicken zum Zurücksetzen' : 'Vorlage wiederherstellen'}</span>
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
