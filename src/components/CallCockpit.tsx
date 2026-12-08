import {
  ArrowRight,
  CalendarCheck,
  CalendarPlus,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  FileText,
  List,
  Pencil,
  Phone,
  PhoneCall,
  PhoneForwarded,
  PhoneMissed,
  PhoneOff,
  Play,
  SkipForward,
  Sparkles,
  Upload,
  User,
  X,
  XCircle,
} from 'lucide-react';
import { useState } from 'react';
import { CALL_STATUS_META, OUTCOME_STATUSES } from '../data/defaults';
import type { Appointment, CallStatus, Contact, ScriptCard } from '../types';
import { downloadAppointmentIcs, getSuggestedAppointmentDate } from '../utils/ics';
import { copyToClipboard, toTelHref } from '../utils/phone';
import { ScriptCards } from './ScriptCards';

interface CallCockpitProps {
  contacts: Contact[];
  activeContact: Contact | null;
  activeIndex: number;
  scriptCards: ScriptCard[];
  checkedScriptIds: string[];
  callerName: string;
  isCallInProgress: boolean;
  musicAutoPaused: boolean;
  onStartCall: () => void;
  onEndCallResume: () => void;
  onUpdateContact: (contactId: string, patch: Partial<Contact>) => void;
  onNextCall: () => void;
  onBrowseStep: (direction: -1 | 1) => void;
  onOpenListDrawer: () => void;
  onToggleScriptCheck: (cardId: string) => void;
  onResetScriptChecks: () => void;
  onUpdateScriptCards: (cards: ScriptCard[]) => void;
  onGoToImport: () => void;
  onGoToOverview: () => void;
  onLoadDemo: () => void;
  onReopenFollowUps: () => void;
  onNotify: (text: string, tone?: 'neutral' | 'success' | 'warning' | 'error') => void;
}

const STATUS_ICONS: Record<CallStatus, typeof CalendarCheck> = {
  offen: Phone,
  termin: CalendarCheck,
  nicht_erreicht: PhoneMissed,
  rueckruf: PhoneForwarded,
  kein_interesse: XCircle,
  uebersprungen: SkipForward,
};

export function CallCockpit({
  contacts,
  activeContact,
  activeIndex,
  scriptCards,
  checkedScriptIds,
  callerName,
  isCallInProgress,
  musicAutoPaused,
  onStartCall,
  onEndCallResume,
  onUpdateContact,
  onNextCall,
  onBrowseStep,
  onOpenListDrawer,
  onToggleScriptCheck,
  onResetScriptChecks,
  onUpdateScriptCards,
  onGoToImport,
  onGoToOverview,
  onLoadDemo,
  onReopenFollowUps,
  onNotify,
}: CallCockpitProps) {
  const [copiedForId, setCopiedForId] = useState<string | null>(null);
  const [editingForId, setEditingForId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState({
    betrieb: '',
    ansprechpartner: '',
    telefonnummer: '',
    notiz: '',
  });

  const copied = activeContact !== null && copiedForId === activeContact.id;
  const editingContact = activeContact !== null && editingForId === activeContact.id;

  const totalCount = contacts.length;
  const openCount = contacts.filter((c) => c.status === 'offen').length;
  const doneCount = totalCount - openCount;
  const appointmentsCount = contacts.filter((c) => c.status === 'termin').length;
  const followUpCount = contacts.filter(
    (c) => c.status === 'nicht_erreicht' || c.status === 'rueckruf',
  ).length;
  const sessionProgressPct = totalCount > 0 ? Math.round((doneCount / totalCount) * 100) : 0;

  // Leerer Zustand (noch keine Liste vorhanden)
  if (!activeContact || totalCount === 0) {
    return (
      <div className="mx-auto max-w-2xl py-8 sm:py-12">
        <div className="surface-card rounded-3xl p-8 text-center sm:p-10">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300">
            <PhoneCall className="h-6 w-6" />
          </div>
          <h1 className="mt-5 text-2xl font-semibold tracking-tight text-stone-900 sm:text-3xl dark:text-zinc-50">
            Bereit für deine nächste Akquise-Session
          </h1>
          <p className="mx-auto mt-3 max-w-md text-[15px] leading-relaxed text-stone-600 dark:text-zinc-400">
            Importiere deine Anrufliste einfach per Foto, PDF, Excel/CSV oder Copy-Paste – oder teste das Cockpit direkt mit ein paar Beispiel-Betrieben.
          </p>

          <div className="mt-7 flex flex-col justify-center gap-3 sm:flex-row">
            <button
              id="empty-import-btn"
              type="button"
              onClick={onGoToImport}
              className="flex items-center justify-center gap-2 rounded-xl bg-emerald-700 px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-emerald-800 dark:bg-emerald-600 dark:hover:bg-emerald-500"
            >
              <Upload className="h-4 w-4" />
              <span>Anrufliste importieren</span>
            </button>
            <button
              id="empty-demo-btn"
              type="button"
              onClick={onLoadDemo}
              className="flex items-center justify-center gap-2 rounded-xl border border-stone-300 bg-white px-5 py-3 text-sm font-medium text-stone-800 transition-colors hover:bg-stone-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
            >
              <Sparkles className="h-4 w-4" />
              <span>5 Beispiel-Kontakte laden</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  const telHref = toTelHref(activeContact.telefonnummer);
  const statusMeta = CALL_STATUS_META[activeContact.status];
  const appointment: Appointment = activeContact.appointment ?? {
    date: getSuggestedAppointmentDate(),
    time: '10:00',
    durationMinutes: 30,
    location: 'Telefonat',
    notes: '',
  };

  const handleCopyPhone = async () => {
    if (!activeContact.telefonnummer) return;
    const contactId = activeContact.id;
    const ok = await copyToClipboard(activeContact.telefonnummer);
    if (ok) {
      setCopiedForId(contactId);
      window.setTimeout(() => {
        setCopiedForId((current) => (current === contactId ? null : current));
      }, 2000);
    } else {
      onNotify('Nummer konnte nicht kopiert werden.', 'error');
    }
  };

  const handleSelectStatus = (status: CallStatus) => {
    const patch: Partial<Contact> = {
      status,
      calledAt: new Date().toISOString(),
    };

    if (status === 'termin' && !activeContact.appointment) {
      patch.appointment = {
        date: getSuggestedAppointmentDate(),
        time: '10:00',
        durationMinutes: 30,
        location: 'Telefonat',
        notes: '',
      };
    }

    onUpdateContact(activeContact.id, patch);
  };

  const handleAppointmentField = <K extends keyof Appointment>(
    field: K,
    value: Appointment[K],
  ) => {
    onUpdateContact(activeContact.id, {
      status: 'termin',
      calledAt: activeContact.calledAt ?? new Date().toISOString(),
      appointment: {
        ...appointment,
        [field]: value,
      },
    });
  };

  const handleDownloadIcs = () => {
    const contactWithAppt: Contact = {
      ...activeContact,
      appointment,
    };
    if (!appointment.date || !appointment.time) {
      onNotify('Bitte zuerst Datum und Uhrzeit für den Termin eintragen.', 'warning');
      return;
    }
    const ok = downloadAppointmentIcs(contactWithAppt);
    if (ok) {
      onNotify('Kalenderdatei (.ics) heruntergeladen.', 'success');
    } else {
      onNotify('Termin konnte nicht als .ics exportiert werden.', 'error');
    }
  };

  const startInlineEdit = () => {
    setEditDraft({
      betrieb: activeContact.betrieb,
      ansprechpartner: activeContact.ansprechpartner,
      telefonnummer: activeContact.telefonnummer,
      notiz: activeContact.notiz,
    });
    setEditingForId(activeContact.id);
  };

  const saveInlineEdit = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateContact(activeContact.id, {
      betrieb: editDraft.betrieb.trim() || activeContact.betrieb,
      ansprechpartner: editDraft.ansprechpartner.trim(),
      telefonnummer: editDraft.telefonnummer.trim(),
      notiz: editDraft.notiz.trim(),
    });
    setEditingForId(null);
    onNotify('Kontaktdaten aktualisiert.', 'success');
  };

  return (
    <div className="space-y-4">
      {/* Fortschrittsleiste + Zugriff auf Gesamtliste */}
      <div className="surface-card rounded-2xl px-3.5 py-2.5 sm:px-5 sm:py-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2.5">
            <span
              id="cockpit-progress-label"
              className="truncate font-mono text-xs font-semibold text-stone-900 tabular-nums sm:text-sm dark:text-zinc-100"
            >
              Anruf {activeIndex + 1} von {totalCount}
            </span>
            <span className="hidden text-xs text-stone-500 sm:inline dark:text-zinc-400">
              · {openCount} offen · {appointmentsCount}{' '}
              {appointmentsCount === 1 ? 'Termin' : 'Termine'}
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              id="cockpit-prev-contact-btn"
              type="button"
              onClick={() => onBrowseStep(-1)}
              disabled={totalCount <= 1}
              aria-label="Vorheriger Eintrag"
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-stone-200 bg-white text-stone-600 transition-colors hover:bg-stone-100 disabled:opacity-35 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              id="cockpit-next-contact-btn"
              type="button"
              onClick={() => onBrowseStep(1)}
              disabled={totalCount <= 1}
              aria-label="Nächster Eintrag"
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-stone-200 bg-white text-stone-600 transition-colors hover:bg-stone-100 disabled:opacity-35 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
            <button
              id="cockpit-open-list-btn"
              type="button"
              onClick={onOpenListDrawer}
              className="ml-1 flex items-center gap-1.5 rounded-lg border border-stone-200 bg-white px-3 py-1.5 text-xs font-medium text-stone-800 transition-colors hover:bg-stone-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
            >
              <List className="h-3.5 w-3.5" />
              <span>Gesamtliste</span>
            </button>
          </div>
        </div>

        <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-stone-200/80 dark:bg-zinc-800">
          <div
            className="h-full rounded-full bg-emerald-600 transition-all duration-300 ease-out dark:bg-emerald-500"
            style={{ width: `${sessionProgressPct}%` }}
          />
        </div>
      </div>

      {/* Abschluss-Hinweis wenn alle offenen Kontakte abgearbeitet sind */}
      {openCount === 0 && (
        <div className="animate-fade-in flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50/80 px-4 py-3.5 dark:border-emerald-900/60 dark:bg-emerald-950/35">
          <div className="flex items-center gap-2.5">
            <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-700 dark:text-emerald-400" />
            <div>
              <p className="text-sm font-semibold text-emerald-950 dark:text-emerald-100">
                Stark! Alle {totalCount} Kontakte sind bearbeitet.
              </p>
              <p className="text-xs text-emerald-800/80 dark:text-emerald-300/80">
                {appointmentsCount} {appointmentsCount === 1 ? 'Termin vereinbart' : 'Termine vereinbart'}
                {followUpCount > 0 ? ` · ${followUpCount} offen für Nachfass-Runde` : ''}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {followUpCount > 0 && (
              <button
                type="button"
                onClick={onReopenFollowUps}
                className="rounded-xl border border-emerald-300 bg-white px-3 py-1.5 text-xs font-medium text-emerald-900 transition-colors hover:bg-emerald-50 dark:border-emerald-800 dark:bg-zinc-900 dark:text-emerald-200 dark:hover:bg-emerald-950/60"
              >
                Rückrufe & Nicht erreicht erneut starten
              </button>
            )}
            <button
              type="button"
              onClick={onGoToOverview}
              className="rounded-xl bg-emerald-700 px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-emerald-800 dark:bg-emerald-600"
            >
              Zur Übersicht & Export
            </button>
          </div>
        </div>
      )}

      {/* Haupt-Grid: Links Fokus-Karte & Ergebnis (7/12), Rechts Skript-Karteikarten (5/12) */}
      <div className="grid items-start gap-5 lg:grid-cols-12">
        {/* LINKE SPALTE: Fokus-Kontakt + Aktionen + Ergebnis & Termin */}
        <div className="space-y-4 lg:col-span-7">
          {/* Fokus-Karte */}
          <article className="surface-card rounded-2xl p-5 sm:p-7">
            <div className="flex items-center justify-between gap-2">
              <span
                className={`inline-flex items-center rounded-lg border px-2.5 py-1 text-xs font-medium ${statusMeta.badgeClass}`}
              >
                {statusMeta.label}
              </span>
              <button
                id="cockpit-edit-contact-btn"
                type="button"
                onClick={() => (editingContact ? setEditingForId(null) : startInlineEdit())}
                className="flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-stone-500 transition-colors hover:bg-stone-100 hover:text-stone-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
              >
                {editingContact ? (
                  <>
                    <X className="h-3.5 w-3.5" />
                    <span>Abbrechen</span>
                  </>
                ) : (
                  <>
                    <Pencil className="h-3.5 w-3.5" />
                    <span>Korrigieren</span>
                  </>
                )}
              </button>
            </div>

            {editingContact ? (
              <form onSubmit={saveInlineEdit} className="mt-4 space-y-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-stone-500 dark:text-zinc-400">
                    Betrieb
                  </label>
                  <input
                    type="text"
                    required
                    value={editDraft.betrieb}
                    onChange={(e) => setEditDraft((p) => ({ ...p, betrieb: e.target.value }))}
                    className="w-full rounded-xl border border-stone-200 bg-stone-50 px-3 py-2 text-sm text-stone-900 focus:border-emerald-700 focus:bg-white focus:outline-none dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
                  />
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-stone-500 dark:text-zinc-400">
                      Ansprechpartner
                    </label>
                    <input
                      type="text"
                      value={editDraft.ansprechpartner}
                      onChange={(e) =>
                        setEditDraft((p) => ({ ...p, ansprechpartner: e.target.value }))
                      }
                      className="w-full rounded-xl border border-stone-200 bg-stone-50 px-3 py-2 text-sm text-stone-900 focus:border-emerald-700 focus:bg-white focus:outline-none dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-stone-500 dark:text-zinc-400">
                      Telefonnummer
                    </label>
                    <input
                      type="tel"
                      value={editDraft.telefonnummer}
                      onChange={(e) =>
                        setEditDraft((p) => ({ ...p, telefonnummer: e.target.value }))
                      }
                      className="w-full rounded-xl border border-stone-200 bg-stone-50 px-3 py-2 font-mono text-sm text-stone-900 focus:border-emerald-700 focus:bg-white focus:outline-none dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
                    />
                  </div>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-stone-500 dark:text-zinc-400">
                    Kontakt-Notiz
                  </label>
                  <input
                    type="text"
                    value={editDraft.notiz}
                    onChange={(e) => setEditDraft((p) => ({ ...p, notiz: e.target.value }))}
                    className="w-full rounded-xl border border-stone-200 bg-stone-50 px-3 py-2 text-sm text-stone-900 focus:border-emerald-700 focus:bg-white focus:outline-none dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
                  />
                </div>
                <div className="flex justify-end">
                  <button
                    type="submit"
                    className="rounded-xl bg-stone-900 px-4 py-2 text-xs font-semibold text-white hover:bg-stone-800 dark:bg-zinc-100 dark:text-zinc-950"
                  >
                    Änderungen speichern
                  </button>
                </div>
              </form>
            ) : (
              <>
                {/* Sehr großer, prominenter Betriebsname */}
                <h1
                  id="cockpit-company-name"
                  className="mt-4 text-3xl leading-tight font-semibold tracking-tight text-stone-950 sm:text-4xl dark:text-zinc-50"
                >
                  {activeContact.betrieb}
                </h1>

                {/* Ansprechpartner & Telefonnummer */}
                <div className="mt-4 space-y-2.5">
                  <div className="flex items-center gap-2.5 text-base text-stone-700 dark:text-zinc-200">
                    <User className="h-4 w-4 shrink-0 text-stone-400 dark:text-zinc-500" />
                    <span className="font-medium">
                      {activeContact.ansprechpartner || (
                        <span className="font-normal text-stone-400 dark:text-zinc-500">
                          Kein Ansprechpartner hinterlegt
                        </span>
                      )}
                    </span>
                  </div>

                  <div className="flex items-center gap-2.5">
                    <Phone className="h-4 w-4 shrink-0 text-stone-400 dark:text-zinc-500" />
                    <span
                      id="cockpit-phone-number"
                      className="font-mono text-xl font-medium tracking-tight text-stone-900 tabular-nums sm:text-2xl dark:text-zinc-100"
                    >
                      {activeContact.telefonnummer || (
                        <span className="font-sans text-base font-normal text-stone-400 dark:text-zinc-500">
                          Keine Telefonnummer hinterlegt
                        </span>
                      )}
                    </span>
                  </div>
                </div>

                {activeContact.notiz && (
                  <div className="mt-4 flex items-start gap-2.5 rounded-xl bg-stone-100/80 px-3.5 py-2.5 text-sm leading-relaxed text-stone-600 dark:bg-zinc-800/70 dark:text-zinc-300">
                    <FileText className="mt-0.5 h-4 w-4 shrink-0 text-stone-400 dark:text-zinc-500" />
                    <span>{activeContact.notiz}</span>
                  </div>
                )}

                {/* Primäre Aktions-Buttons: Anrufen & Nummer kopieren */}
                <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-12">
                  {telHref ? (
                    <a
                      id="cockpit-call-btn"
                      href={telHref}
                      onClick={onStartCall}
                      className="flex min-h-[54px] items-center justify-center gap-2.5 rounded-2xl bg-emerald-700 px-6 py-3.5 text-base font-semibold text-white shadow-xs transition-all hover:bg-emerald-800 active:scale-[0.99] sm:col-span-7 dark:bg-emerald-600 dark:hover:bg-emerald-500"
                    >
                      <PhoneCall className="h-5 w-5" />
                      <span>Anrufen</span>
                    </a>
                  ) : (
                    <button
                      type="button"
                      disabled
                      className="flex min-h-[54px] cursor-not-allowed items-center justify-center gap-2.5 rounded-2xl bg-stone-200 px-6 py-3.5 text-base font-semibold text-stone-500 sm:col-span-7 dark:bg-zinc-800 dark:text-zinc-500"
                    >
                      <PhoneCall className="h-5 w-5" />
                      <span>Keine Nummer</span>
                    </button>
                  )}

                  <button
                    id="cockpit-copy-phone-btn"
                    type="button"
                    disabled={!activeContact.telefonnummer}
                    onClick={handleCopyPhone}
                    className={`flex min-h-[54px] items-center justify-center gap-2 rounded-2xl border px-4 py-3.5 text-sm font-semibold transition-all active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-45 sm:col-span-5 ${
                      copied
                        ? 'border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-200'
                        : 'border-stone-200 bg-stone-50 text-stone-800 hover:border-stone-300 hover:bg-stone-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:hover:bg-zinc-800'
                    }`}
                  >
                    {copied ? (
                      <>
                        <Check className="h-4 w-4" />
                        <span>Kopiert!</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-4 w-4" />
                        <span>Nummer kopieren</span>
                      </>
                    )}
                  </button>
                </div>

                {/* Aktiver Anruf / Musik-Fortsetzen Banner */}
                {(isCallInProgress || musicAutoPaused) && (
                  <div className="animate-fade-in mt-3.5 flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-amber-200 bg-amber-50/80 px-3.5 py-2.5 dark:border-amber-800/60 dark:bg-amber-950/35">
                    <div className="flex items-center gap-2 text-xs font-medium text-amber-900 dark:text-amber-200">
                      <PhoneOff className="h-4 w-4 shrink-0" />
                      <span>
                        {musicAutoPaused
                          ? 'Anruf gestartet · Musik wurde automatisch pausiert'
                          : 'Anruf aktiv'}
                      </span>
                    </div>
                    <button
                      id="cockpit-hangup-resume-btn"
                      type="button"
                      onClick={onEndCallResume}
                      className="flex items-center gap-1.5 rounded-lg bg-stone-900 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-stone-800 dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-white"
                    >
                      <Play className="h-3.5 w-3.5" />
                      <span>Aufgelegt / Musik weiter</span>
                    </button>
                  </div>
                )}
              </>
            )}
          </article>

          {/* Anruf-Ergebnis & Termin-Erfassung */}
          <section
            aria-label="Anruf-Ergebnis und Terminerfassung"
            className="surface-card rounded-2xl p-5 sm:p-6"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-semibold tracking-tight text-stone-900 dark:text-zinc-100">
                Anruf-Ergebnis
              </h2>
              {activeContact.status !== 'termin' && (
                <button
                  id="cockpit-quick-appointment-btn"
                  type="button"
                  onClick={() => handleSelectStatus('termin')}
                  className="flex items-center gap-1.5 rounded-lg bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-800 transition-colors hover:bg-emerald-100 dark:bg-emerald-950/60 dark:text-emerald-300 dark:hover:bg-emerald-950"
                >
                  <CalendarPlus className="h-3.5 w-3.5" />
                  <span>Schnell-Termin</span>
                </button>
              )}
            </div>

            {/* Status-Auswahl */}
            <div className="mt-3.5 grid grid-cols-2 gap-2 sm:grid-cols-3">
              {OUTCOME_STATUSES.map((statusKey) => {
                const meta = CALL_STATUS_META[statusKey];
                const Icon = STATUS_ICONS[statusKey];
                const isSelected = activeContact.status === statusKey;

                return (
                  <button
                    key={statusKey}
                    id={`status-btn-${statusKey}`}
                    type="button"
                    onClick={() => handleSelectStatus(statusKey)}
                    className={`flex items-center gap-2 rounded-xl border px-3 py-2.5 text-left text-xs font-semibold transition-all sm:text-[13px] ${
                      isSelected
                        ? meta.activeClass
                        : 'border-stone-200 bg-white text-stone-700 hover:border-stone-300 hover:bg-stone-50 dark:border-zinc-800 dark:bg-zinc-900/70 dark:text-zinc-300 dark:hover:border-zinc-700 dark:hover:bg-zinc-800'
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span className="truncate">{meta.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Termin-Felder (bei "Termin vereinbart") */}
            {activeContact.status === 'termin' && (
              <div className="animate-fade-in mt-4 space-y-3.5 rounded-2xl border border-emerald-200/90 bg-emerald-50/45 p-4 dark:border-emerald-900/60 dark:bg-emerald-950/20">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="flex items-center gap-1.5 text-xs font-semibold tracking-wider text-emerald-900 uppercase dark:text-emerald-300">
                    <CalendarCheck className="h-4 w-4" />
                    <span>Termin-Details</span>
                  </p>
                  <button
                    id="cockpit-download-ics-btn"
                    type="button"
                    onClick={handleDownloadIcs}
                    className="flex items-center gap-1.5 rounded-xl bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-emerald-800 dark:bg-emerald-600 dark:hover:bg-emerald-500"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>Als .ics herunterladen</span>
                  </button>
                </div>

                <div className="grid gap-3 sm:grid-cols-3">
                  <div>
                    <label
                      htmlFor="appointment-date-input"
                      className="mb-1 block text-xs font-medium text-stone-600 dark:text-zinc-300"
                    >
                      Datum
                    </label>
                    <input
                      id="appointment-date-input"
                      type="date"
                      value={appointment.date}
                      onChange={(e) => handleAppointmentField('date', e.target.value)}
                      className="w-full rounded-xl border border-stone-200 bg-white px-3 py-2 text-sm text-stone-900 focus:border-emerald-700 focus:outline-none dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="appointment-time-input"
                      className="mb-1 block text-xs font-medium text-stone-600 dark:text-zinc-300"
                    >
                      Uhrzeit
                    </label>
                    <input
                      id="appointment-time-input"
                      type="time"
                      value={appointment.time}
                      onChange={(e) => handleAppointmentField('time', e.target.value)}
                      className="w-full rounded-xl border border-stone-200 bg-white px-3 py-2 text-sm text-stone-900 focus:border-emerald-700 focus:outline-none dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="appointment-duration-select"
                      className="mb-1 block text-xs font-medium text-stone-600 dark:text-zinc-300"
                    >
                      Dauer
                    </label>
                    <select
                      id="appointment-duration-select"
                      value={appointment.durationMinutes}
                      onChange={(e) =>
                        handleAppointmentField('durationMinutes', Number(e.target.value))
                      }
                      className="w-full rounded-xl border border-stone-200 bg-white px-3 py-2 text-sm text-stone-900 focus:border-emerald-700 focus:outline-none dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
                    >
                      <option value={15}>15 Min.</option>
                      <option value={30}>30 Min.</option>
                      <option value={45}>45 Min.</option>
                      <option value={60}>60 Min.</option>
                      <option value={90}>90 Min.</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="appointment-location-input"
                    className="mb-1 block text-xs font-medium text-stone-600 dark:text-zinc-300"
                  >
                    Ort / Kanal (optional)
                  </label>
                  <input
                    id="appointment-location-input"
                    type="text"
                    value={appointment.location}
                    onChange={(e) => handleAppointmentField('location', e.target.value)}
                    placeholder="z. B. Telefonat, Teams-Call, Vor Ort"
                    className="w-full rounded-xl border border-stone-200 bg-white px-3 py-2 text-sm text-stone-900 placeholder:text-stone-400 focus:border-emerald-700 focus:outline-none dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500"
                  />
                </div>

                <div>
                  <label
                    htmlFor="appointment-notes-input"
                    className="mb-1 block text-xs font-medium text-stone-600 dark:text-zinc-300"
                  >
                    Notizen zum Termin
                  </label>
                  <textarea
                    id="appointment-notes-input"
                    rows={2}
                    value={appointment.notes}
                    onChange={(e) => handleAppointmentField('notes', e.target.value)}
                    placeholder="Wichtige Themen, Fragen, E-Mail für Einladung…"
                    className="w-full rounded-xl border border-stone-200 bg-white px-3 py-2 text-sm text-stone-900 placeholder:text-stone-400 focus:border-emerald-700 focus:outline-none dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500"
                  />
                </div>
              </div>
            )}

            {/* Allgemeine Gesprächsnotiz */}
            <div className="mt-4">
              <label
                htmlFor="cockpit-call-note"
                className="mb-1.5 block text-xs font-medium text-stone-500 dark:text-zinc-400"
              >
                Notiz zum Gespräch (optional)
              </label>
              <textarea
                id="cockpit-call-note"
                rows={2}
                value={activeContact.callNote}
                onChange={(e) =>
                  onUpdateContact(activeContact.id, { callNote: e.target.value })
                }
                placeholder="z. B. Sekretariat sagt: Donnerstag ab 9 Uhr direkt probieren…"
                className="w-full rounded-xl border border-stone-200 bg-stone-50 px-3.5 py-2.5 text-sm text-stone-900 placeholder:text-stone-400 focus:border-emerald-700 focus:bg-white focus:outline-none dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500 dark:focus:border-emerald-500"
              />
            </div>
          </section>

          {/* Großer, klarer "Nächster Anruf"-Button */}
          <button
            id="cockpit-next-call-btn"
            type="button"
            onClick={onNextCall}
            className="flex w-full items-center justify-between gap-3 rounded-2xl bg-stone-900 px-6 py-4 text-left text-white shadow-sm transition-all hover:bg-stone-800 active:scale-[0.995] dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-white"
          >
            <div>
              <span className="block text-base font-semibold tracking-tight">
                Nächster Anruf
              </span>
              <span className="block text-xs text-stone-300 dark:text-zinc-600">
                {musicAutoPaused
                  ? 'Speichert Stand, setzt Skript zurück & setzt Musik fort'
                  : 'Speichert Stand, setzt Skript zurück & springt zum nächsten offenen Betrieb'}
              </span>
            </div>
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/15 dark:bg-zinc-900/10">
              <ArrowRight className="h-5 w-5" />
            </span>
          </button>
        </div>

        {/* RECHTE SPALTE: Große Skript-Karteikarten */}
        <div className="lg:col-span-5">
          <ScriptCards
            cards={scriptCards}
            checkedIds={checkedScriptIds}
            activeContact={activeContact}
            callerName={callerName}
            onToggleChecked={onToggleScriptCheck}
            onResetChecked={onResetScriptChecks}
            onUpdateCards={onUpdateScriptCards}
          />
        </div>
      </div>
    </div>
  );
}
