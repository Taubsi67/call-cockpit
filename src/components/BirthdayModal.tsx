import { BookOpen, Gift, Music, Upload, X } from 'lucide-react';
import { BIRTHDAY_CONFIG } from '../config/birthday';

interface BirthdayModalProps {
  isOpen: boolean;
  hasContacts: boolean;
  onClose: () => void;
  onStartDemo: () => void;
  onGoToImport: () => void;
}

export function BirthdayModal({
  isOpen,
  hasContacts,
  onClose,
  onStartDemo,
  onGoToImport,
}: BirthdayModalProps) {
  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="birthday-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/55 p-4 backdrop-blur-xs"
    >
      <div className="surface-card animate-modal-in relative w-full max-w-lg overflow-hidden rounded-2xl p-6 sm:p-8">
        <button
          id="birthday-modal-close"
          type="button"
          onClick={onClose}
          aria-label="Willkommenshinweis schließen"
          className="absolute top-4 right-4 flex h-8 w-8 items-center justify-center rounded-lg text-stone-400 transition-colors hover:bg-stone-100 hover:text-stone-700 dark:text-zinc-500 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="mb-5 flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-100/90 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300">
          <Gift className="h-6 w-6" strokeWidth={1.9} />
        </div>

        <h2
          id="birthday-modal-title"
          className="text-2xl font-semibold tracking-tight text-stone-900 sm:text-[26px] dark:text-zinc-50"
        >
          Alles Gute zum Geburtstag, {BIRTHDAY_CONFIG.RECIPIENT_NAME}!
        </h2>

        <p className="mt-3 text-[15px] leading-relaxed text-stone-600 dark:text-zinc-300">
          {BIRTHDAY_CONFIG.MESSAGE}
        </p>

        {BIRTHDAY_CONFIG.SENDER_NAME && (
          <p className="mt-2 text-sm font-medium text-stone-500 dark:text-zinc-400">
            — {BIRTHDAY_CONFIG.SENDER_NAME}
          </p>
        )}

        <div className="mt-6 space-y-3 rounded-xl border border-stone-200/80 bg-stone-50/80 p-4 dark:border-zinc-800 dark:bg-zinc-900/70">
          <p className="text-xs font-semibold tracking-wider text-stone-500 uppercase dark:text-zinc-400">
            Schnellstart in 3 Schritten
          </p>
          <div className="flex items-start gap-3 text-sm text-stone-700 dark:text-zinc-300">
            <Upload className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700 dark:text-emerald-400" />
            <span>
              <strong>Liste importieren:</strong> Per Foto/PDF (Gemini Vision), Excel/CSV, Copy-Paste oder manuell.
            </span>
          </div>
          <div className="flex items-start gap-3 text-sm text-stone-700 dark:text-zinc-300">
            <Music className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700 dark:text-emerald-400" />
            <span>
              <strong>Musik mit Auto-Pause:</strong> YouTube- oder YouTube-Music-Link einfügen – pausiert beim Anrufen automatisch.
            </span>
          </div>
          <div className="flex items-start gap-3 text-sm text-stone-700 dark:text-zinc-300">
            <BookOpen className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700 dark:text-emerald-400" />
            <span>
              <strong>Skript & Termine:</strong> Leitfaden-Karten live abhaken und vereinbarte Termine direkt als <code className="font-mono text-xs">.ics</code> sichern.
            </span>
          </div>
        </div>

        <div className="mt-6 flex flex-col gap-2.5 sm:flex-row sm:justify-end">
          {!hasContacts && (
            <button
              id="birthday-modal-demo-btn"
              type="button"
              onClick={onStartDemo}
              className="rounded-xl border border-stone-300 bg-white px-4 py-2.5 text-sm font-medium text-stone-800 transition-colors hover:bg-stone-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
            >
              Mit Beispiel-Liste testen
            </button>
          )}
          <button
            id="birthday-modal-start-btn"
            type="button"
            onClick={hasContacts ? onClose : onGoToImport}
            className="rounded-xl bg-emerald-700 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-emerald-800 dark:bg-emerald-600 dark:hover:bg-emerald-500"
          >
            {hasContacts ? "Los geht's" : 'Erste Liste importieren'}
          </button>
        </div>
      </div>
    </div>
  );
}
