import {
  CheckCircle2,
  Database,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  Gift,
  KeyRound,
  Loader2,
  Moon,
  ShieldCheck,
  Sun,
  Trash2,
  Upload,
  User,
  XCircle,
} from 'lucide-react';
import { useRef, useState } from 'react';
import { BIRTHDAY_CONFIG } from '../config/birthday';
import { GEMINI_MODEL_OPTIONS } from '../data/defaults';
import type { AppSettings, Contact, SavedMediaLink, ScriptCard } from '../types';
import { testGeminiApiKey } from '../utils/gemini';

interface SettingsViewProps {
  settings: AppSettings;
  contacts: Contact[];
  scriptCards: ScriptCard[];
  mediaLinks: SavedMediaLink[];
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onClearContacts: () => void;
  onImportBackup: (data: {
    contacts?: Contact[];
    scriptCards?: ScriptCard[];
    mediaLinks?: SavedMediaLink[];
  }) => void;
  onShowBirthdayModal: () => void;
  onNotify: (text: string, tone?: 'neutral' | 'success' | 'warning' | 'error') => void;
}

export function SettingsView({
  settings,
  contacts,
  scriptCards,
  mediaLinks,
  onUpdateSettings,
  onClearContacts,
  onImportBackup,
  onShowBirthdayModal,
  onNotify,
}: SettingsViewProps) {
  const [showKey, setShowKey] = useState(false);
  const [testingKey, setTestingKey] = useState(false);
  const [testResult, setTestResult] = useState<{ ok: boolean; message: string } | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);

  const backupInputRef = useRef<HTMLInputElement | null>(null);

  const handleTestKey = async () => {
    setTestingKey(true);
    setTestResult(null);
    const res = await testGeminiApiKey(settings.geminiApiKey, settings.geminiModel);
    setTestResult(res);
    setTestingKey(false);
  };

  const handleExportBackup = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      version: 1,
      contacts,
      scriptCards,
      mediaLinks,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `call-cockpit-backup-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    onNotify('JSON-Backup gespeichert.', 'success');
  };

  const handleRestoreBackup = async (file: File) => {
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as {
        contacts?: Contact[];
        scriptCards?: ScriptCard[];
        mediaLinks?: SavedMediaLink[];
      };
      if (
        !Array.isArray(parsed.contacts) &&
        !Array.isArray(parsed.scriptCards) &&
        !Array.isArray(parsed.mediaLinks)
      ) {
        onNotify('Ungültige Backup-Datei.', 'error');
        return;
      }
      onImportBackup(parsed);
      onNotify('Backup erfolgreich wiederhergestellt.', 'success');
    } catch {
      onNotify('Backup-Datei konnte nicht gelesen werden.', 'error');
    }
  };

  const handleClearClick = () => {
    if (!confirmClear) {
      setConfirmClear(true);
      window.setTimeout(() => setConfirmClear(false), 4500);
      return;
    }
    onClearContacts();
    setConfirmClear(false);
    onNotify('Anrufliste wurde geleert.', 'neutral');
  };

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-stone-950 dark:text-zinc-50">
          Einstellungen
        </h1>
        <p className="mt-1 text-sm text-stone-500 dark:text-zinc-400">
          Alle Einstellungen und Daten bleiben lokal in deinem Browser gespeichert.
        </p>
      </div>

      {/* Gemini Vision API-Key */}
      <section className="surface-card space-y-4 rounded-2xl p-5 sm:p-6">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
              <KeyRound className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-stone-950 dark:text-zinc-50">
                Gemini Vision API (Foto- & PDF-Import)
              </h2>
              <p className="mt-0.5 text-xs leading-relaxed text-stone-500 dark:text-zinc-400">
                Ermöglicht das automatische Auslesen beliebiger Fotos, Screenshots und PDFs.
              </p>
            </div>
          </div>

          <a
            href="https://aistudio.google.com/apikey"
            target="_blank"
            rel="noreferrer"
            className="flex shrink-0 items-center gap-1 rounded-lg border border-stone-200 px-2.5 py-1.5 text-xs font-medium text-stone-700 transition-colors hover:bg-stone-50 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
          >
            <span>Key erstellen</span>
            <ExternalLink className="h-3 w-3" />
          </a>
        </div>

        <div className="space-y-3">
          <div>
            <label
              htmlFor="settings-gemini-key"
              className="mb-1.5 block text-xs font-medium text-stone-600 dark:text-zinc-300"
            >
              Dein Gemini API-Key
            </label>
            <div className="flex gap-2">
              <div className="relative flex-1">
                <input
                  id="settings-gemini-key"
                  type={showKey ? 'text' : 'password'}
                  value={settings.geminiApiKey}
                  onChange={(e) => {
                    onUpdateSettings({ geminiApiKey: e.target.value });
                    setTestResult(null);
                  }}
                  autoComplete="off"
                  spellCheck={false}
                  placeholder="AIza…"
                  className="w-full rounded-xl border border-stone-200 bg-stone-50 py-2.5 pr-10 pl-3.5 font-mono text-sm text-stone-900 placeholder:text-stone-400 focus:border-emerald-700 focus:bg-white focus:outline-none dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500"
                />
                <button
                  type="button"
                  onClick={() => setShowKey((prev) => !prev)}
                  aria-label={showKey ? 'API-Key verbergen' : 'API-Key anzeigen'}
                  className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-lg p-1 text-stone-400 hover:text-stone-700 dark:text-zinc-500 dark:hover:text-zinc-200"
                >
                  {showKey ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              <button
                id="settings-test-gemini-btn"
                type="button"
                disabled={testingKey || !settings.geminiApiKey.trim()}
                onClick={() => void handleTestKey()}
                className="flex shrink-0 items-center gap-1.5 rounded-xl bg-stone-900 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-stone-800 disabled:opacity-40 dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-white"
              >
                {testingKey && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>Testen</span>
              </button>
            </div>
          </div>

          <div>
            <label
              htmlFor="settings-gemini-model"
              className="mb-1.5 block text-xs font-medium text-stone-600 dark:text-zinc-300"
            >
              Gemini-Modell
            </label>
            <select
              id="settings-gemini-model"
              value={settings.geminiModel}
              onChange={(e) => {
                onUpdateSettings({ geminiModel: e.target.value });
                setTestResult(null);
              }}
              className="w-full rounded-xl border border-stone-200 bg-stone-50 px-3.5 py-2.5 text-sm text-stone-900 focus:border-emerald-700 focus:bg-white focus:outline-none dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
            >
              {GEMINI_MODEL_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          {testResult && (
            <div
              className={`flex items-start gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-medium ${
                testResult.ok
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-800/70 dark:bg-emerald-950/50 dark:text-emerald-200'
                  : 'border-rose-200 bg-rose-50 text-rose-900 dark:border-rose-800/70 dark:bg-rose-950/50 dark:text-rose-200'
              }`}
            >
              {testResult.ok ? (
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
              ) : (
                <XCircle className="mt-0.5 h-4 w-4 shrink-0" />
              )}
              <span>{testResult.message}</span>
            </div>
          )}

          <p className="flex items-start gap-2 text-xs text-stone-500 dark:text-zinc-400">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700 dark:text-emerald-400" />
            <span>
              Datenschutz: Dein API-Key wird ausschließlich im lokalen Speicher (<code className="font-mono">localStorage</code>) dieses Geräts gespeichert und nur direkt an die Google Gemini API gesendet.
            </span>
          </p>
        </div>
      </section>

      {/* Profil & Erscheinungsbild */}
      <section className="surface-card space-y-5 rounded-2xl p-5 sm:p-6">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-stone-100 text-stone-700 dark:bg-zinc-800 dark:text-zinc-200">
            <User className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-stone-950 dark:text-zinc-50">
              Persönliche Einstellungen
            </h2>
            <p className="text-xs text-stone-500 dark:text-zinc-400">
              Skript-Platzhalter, Design-Modus und Musik-Automatik
            </p>
          </div>
        </div>

        <div>
          <label
            htmlFor="settings-caller-name"
            className="mb-1.5 block text-xs font-medium text-stone-600 dark:text-zinc-300"
          >
            Dein Name (ersetzt <code className="font-mono">[Dein Name]</code> in Skript-Karten)
          </label>
          <input
            id="settings-caller-name"
            type="text"
            value={settings.callerName}
            onChange={(e) => onUpdateSettings({ callerName: e.target.value })}
            placeholder={`z. B. ${BIRTHDAY_CONFIG.RECIPIENT_NAME} Mustermann`}
            className="w-full rounded-xl border border-stone-200 bg-stone-50 px-3.5 py-2.5 text-sm text-stone-900 focus:border-emerald-700 focus:bg-white focus:outline-none dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
          />
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <button
            id="settings-theme-card"
            type="button"
            onClick={() =>
              onUpdateSettings({ theme: settings.theme === 'dark' ? 'light' : 'dark' })
            }
            className="flex items-center justify-between rounded-xl border border-stone-200 bg-stone-50/70 px-4 py-3 text-left transition-colors hover:bg-stone-100 dark:border-zinc-800 dark:bg-zinc-900/70 dark:hover:bg-zinc-800"
          >
            <div>
              <p className="text-sm font-medium text-stone-900 dark:text-zinc-100">
                Erscheinungsbild
              </p>
              <p className="text-xs text-stone-500 dark:text-zinc-400">
                {settings.theme === 'dark' ? 'Dark-Mode aktiv' : 'Light-Mode aktiv'}
              </p>
            </div>
            {settings.theme === 'dark' ? (
              <Moon className="h-4 w-4 text-zinc-300" />
            ) : (
              <Sun className="h-4 w-4 text-stone-700" />
            )}
          </button>

          <button
            id="settings-autopause-card"
            type="button"
            onClick={() => onUpdateSettings({ autoPauseMusic: !settings.autoPauseMusic })}
            className="flex items-center justify-between rounded-xl border border-stone-200 bg-stone-50/70 px-4 py-3 text-left transition-colors hover:bg-stone-100 dark:border-zinc-800 dark:bg-zinc-900/70 dark:hover:bg-zinc-800"
          >
            <div>
              <p className="text-sm font-medium text-stone-900 dark:text-zinc-100">
                Musik Auto-Pause
              </p>
              <p className="text-xs text-stone-500 dark:text-zinc-400">
                {settings.autoPauseMusic ? 'Aktiv bei jedem Anruf' : 'Deaktiviert'}
              </p>
            </div>
            <span
              className={`inline-flex h-5 w-9 items-center rounded-full transition-colors ${
                settings.autoPauseMusic
                  ? 'bg-emerald-600 dark:bg-emerald-500'
                  : 'bg-stone-300 dark:bg-zinc-700'
              }`}
            >
              <span
                className={`inline-block h-4 w-4 transform rounded-full bg-white shadow-xs transition-transform ${
                  settings.autoPauseMusic ? 'translate-x-4.5' : 'translate-x-0.5'
                }`}
              />
            </span>
          </button>
        </div>
      </section>

      {/* Lokale Daten & Backup */}
      <section className="surface-card space-y-4 rounded-2xl p-5 sm:p-6">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-stone-100 text-stone-700 dark:bg-zinc-800 dark:text-zinc-200">
            <Database className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-stone-950 dark:text-zinc-50">
              Lokaler Speicher & Backup
            </h2>
            <p className="text-xs text-stone-500 dark:text-zinc-400">
              {contacts.length} Kontakte · {scriptCards.length} Skript-Karten · {mediaLinks.length}{' '}
              Musik-Links automatisch im Browser gesichert
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            id="settings-backup-export-btn"
            type="button"
            onClick={handleExportBackup}
            className="flex items-center gap-1.5 rounded-xl border border-stone-200 bg-white px-3.5 py-2 text-xs font-medium text-stone-800 transition-colors hover:bg-stone-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
          >
            <Download className="h-3.5 w-3.5" />
            <span>JSON-Backup sichern</span>
          </button>

          <button
            id="settings-backup-import-btn"
            type="button"
            onClick={() => backupInputRef.current?.click()}
            className="flex items-center gap-1.5 rounded-xl border border-stone-200 bg-white px-3.5 py-2 text-xs font-medium text-stone-800 transition-colors hover:bg-stone-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
          >
            <Upload className="h-3.5 w-3.5" />
            <span>JSON-Backup laden</span>
          </button>

          <input
            ref={backupInputRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void handleRestoreBackup(file);
              e.target.value = '';
            }}
          />

          {contacts.length > 0 && (
            <button
              id="settings-clear-contacts-btn"
              type="button"
              onClick={handleClearClick}
              className={`ml-auto flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-medium transition-colors ${
                confirmClear
                  ? 'border-rose-400 bg-rose-600 text-white'
                  : 'border-rose-200 bg-rose-50/70 text-rose-800 hover:bg-rose-100 dark:border-rose-900/60 dark:bg-rose-950/35 dark:text-rose-300'
              }`}
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>{confirmClear ? 'Wirklich alle Kontakte löschen?' : 'Anrufliste leeren'}</span>
            </button>
          )}
        </div>

        {/* Dezente Vorschau für das Geburtstags-Modal */}
        {BIRTHDAY_CONFIG.ENABLED && (
          <div className="flex items-center justify-between border-t border-stone-200/80 pt-4 dark:border-zinc-800">
            <span className="text-xs text-stone-500 dark:text-zinc-400">
              Geburtstags-Gruß ({BIRTHDAY_CONFIG.RECIPIENT_NAME})
            </span>
            <button
              id="settings-show-birthday-btn"
              type="button"
              onClick={onShowBirthdayModal}
              className="flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-stone-600 transition-colors hover:bg-stone-100 hover:text-stone-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
            >
              <Gift className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
              <span>Willkommens-Gruß ansehen</span>
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
