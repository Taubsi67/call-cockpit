import {
  AlertCircle,
  Camera,
  Check,
  ClipboardPaste,
  FileSpreadsheet,
  FileText,
  Image as ImageIcon,
  KeyRound,
  Loader2,
  Plus,
  Sparkles,
  Trash2,
  Upload,
  UserPlus,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { Contact, ImportedContactDraft } from '../types';
import { parseSpreadsheetFile } from '../utils/csv';
import {
  extractContactsFromFileWithGemini,
  extractContactsFromTextWithGemini,
} from '../utils/gemini';
import { normalizePhoneForCompare } from '../utils/phone';
import { generateId } from '../utils/storage';
import { parsePastedTextToDrafts } from '../utils/textParser';

type ImportTab = 'vision' | 'spreadsheet' | 'text' | 'manual';

interface ImportViewProps {
  existingContacts: Contact[];
  geminiApiKey: string;
  geminiModel: string;
  onCommitContacts: (drafts: ImportedContactDraft[], mode: 'append' | 'replace') => void;
  onOpenSettings: () => void;
  onLoadDemo: () => void;
  onNotify: (text: string, tone?: 'neutral' | 'success' | 'warning' | 'error') => void;
}

export function ImportView({
  existingContacts,
  geminiApiKey,
  geminiModel,
  onCommitContacts,
  onOpenSettings,
  onLoadDemo,
  onNotify,
}: ImportViewProps) {
  const [activeTab, setActiveTab] = useState<ImportTab>('vision');
  const [drafts, setDrafts] = useState<ImportedContactDraft[]>([]);
  const [sourceLabel, setSourceLabel] = useState<string>('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [previewThumbUrl, setPreviewThumbUrl] = useState<string | null>(null);

  // Text tab state
  const [pastedText, setPastedText] = useState('');

  // Manual tab state
  const [manualForm, setManualForm] = useState({
    betrieb: '',
    ansprechpartner: '',
    telefonnummer: '',
    notiz: '',
  });

  // Replace confirmation state
  const [confirmReplace, setConfirmReplace] = useState(false);

  const visionFileInputRef = useRef<HTMLInputElement | null>(null);
  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const sheetInputRef = useRef<HTMLInputElement | null>(null);
  const previewSectionRef = useRef<HTMLDivElement | null>(null);

  const hasApiKey = geminiApiKey.trim().length > 0;

  // Cleanup thumbnail object URL
  useEffect(() => {
    return () => {
      if (previewThumbUrl) URL.revokeObjectURL(previewThumbUrl);
    };
  }, [previewThumbUrl]);

  const existingNormalizedPhones = useMemo(() => {
    const set = new Set<string>();
    for (const c of existingContacts) {
      const norm = normalizePhoneForCompare(c.telefonnummer);
      if (norm.length >= 6) set.add(norm);
    }
    return set;
  }, [existingContacts]);

  const scrollToPreview = () => {
    window.setTimeout(() => {
      previewSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 80);
  };

  const handleVisionOrSmartFile = async (file: File) => {
    setErrorMsg(null);
    const lower = file.name.toLowerCase();

    // Wenn Nutzer eine CSV/Excel-Datei direkt in die Vision-Dropzone zieht, smart lokal verarbeiten!
    if (
      lower.endsWith('.csv') ||
      lower.endsWith('.tsv') ||
      lower.endsWith('.xlsx') ||
      lower.endsWith('.xls')
    ) {
      await handleSpreadsheetFile(file);
      return;
    }

    if (!file.type.startsWith('image/') && file.type !== 'application/pdf') {
      setErrorMsg(
        'Bitte wähle ein Bild (JPG, PNG, WEBP), eine PDF-Datei oder eine Excel-/CSV-Tabelle.',
      );
      return;
    }

    if (!hasApiKey) {
      setErrorMsg(
        'Für Foto- und PDF-Erkennung wird dein Gemini API-Key benötigt. Hinterlege ihn in den Einstellungen oder nutze CSV/Excel bzw. Copy-Paste.',
      );
      return;
    }

    if (previewThumbUrl) URL.revokeObjectURL(previewThumbUrl);
    if (file.type.startsWith('image/')) {
      setPreviewThumbUrl(URL.createObjectURL(file));
    } else {
      setPreviewThumbUrl(null);
    }

    setIsProcessing(true);
    try {
      const extracted = await extractContactsFromFileWithGemini(file, geminiApiKey, geminiModel);
      if (extracted.length === 0) {
        setErrorMsg(
          'Gemini konnte in dieser Datei keine Kontakte erkennen. Versuche ein schärferes Bild oder prüfe den Ausschnitt.',
        );
      } else {
        setDrafts((prev) => [...prev, ...extracted]);
        setSourceLabel(`${file.name} (Gemini Vision)`);
        onNotify(`${extracted.length} Kontakte erkannt – bitte kurz prüfen.`, 'success');
        scrollToPreview();
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Fehler bei der KI-Analyse.');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleSpreadsheetFile = async (file: File) => {
    setErrorMsg(null);
    setIsProcessing(true);
    try {
      const parsed = await parseSpreadsheetFile(file);
      if (parsed.length === 0) {
        setErrorMsg('In der Datei wurden keine verwertbaren Zeilen gefunden.');
      } else {
        setDrafts((prev) => [...prev, ...parsed]);
        setSourceLabel(file.name);
        onNotify(`${parsed.length} Zeilen eingelesen – bereit zur Vorschau.`, 'success');
        scrollToPreview();
      }
    } catch {
      setErrorMsg(
        'Die Datei konnte nicht gelesen werden. Bitte prüfe, ob es eine gültige CSV- oder Excel-Datei (.xlsx/.xls) ist.',
      );
    } finally {
      setIsProcessing(false);
    }
  };

  // Ermöglicht direktes Einfügen von Screenshots via Strg+V / Cmd+V im Foto-Tab
  useEffect(() => {
    if (activeTab !== 'vision') return;
    const onPaste = (event: ClipboardEvent) => {
      const items = event.clipboardData?.items;
      if (!items) return;
      for (const item of items) {
        if (item.type.startsWith('image/')) {
          const file = item.getAsFile();
          if (file) {
            event.preventDefault();
            void handleVisionOrSmartFile(
              new File([file], `screenshot-${Date.now()}.png`, { type: file.type }),
            );
            break;
          }
        }
      }
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  });

  const handleParseLocalText = () => {
    setErrorMsg(null);
    if (!pastedText.trim()) {
      setErrorMsg('Bitte zuerst Text oder Tabellenzeilen in das Feld einfügen.');
      return;
    }
    const parsed = parsePastedTextToDrafts(pastedText);
    if (parsed.length === 0) {
      setErrorMsg('Es konnten keine Einträge erkannt werden.');
      return;
    }
    setDrafts((prev) => [...prev, ...parsed]);
    setSourceLabel('Copy-Paste Text');
    setPastedText('');
    onNotify(`${parsed.length} Kontakte aus Text übernommen.`, 'success');
    scrollToPreview();
  };

  const handleParseGeminiText = async () => {
    setErrorMsg(null);
    if (!pastedText.trim()) {
      setErrorMsg('Bitte zuerst Text in das Feld einfügen.');
      return;
    }
    setIsProcessing(true);
    try {
      const extracted = await extractContactsFromTextWithGemini(
        pastedText,
        geminiApiKey,
        geminiModel,
      );
      if (extracted.length === 0) {
        setErrorMsg('Gemini konnte keine Kontakte im Text finden.');
      } else {
        setDrafts((prev) => [...prev, ...extracted]);
        setSourceLabel('Copy-Paste Text (Gemini KI)');
        setPastedText('');
        onNotify(`${extracted.length} Kontakte per Gemini KI strukturiert.`, 'success');
        scrollToPreview();
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Fehler bei der KI-Extraktion.');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleAddManual = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!manualForm.betrieb.trim() && !manualForm.telefonnummer.trim()) {
      setErrorMsg('Bitte mindestens den Betrieb oder eine Telefonnummer angeben.');
      return;
    }
    const nextDraft: ImportedContactDraft = {
      id: generateId('draft'),
      betrieb: manualForm.betrieb.trim() || 'Unbekannter Betrieb',
      ansprechpartner: manualForm.ansprechpartner.trim(),
      telefonnummer: manualForm.telefonnummer.trim(),
      notiz: manualForm.notiz.trim(),
    };
    setDrafts((prev) => [...prev, nextDraft]);
    setSourceLabel('Manuelle Eingabe');
    setManualForm({ betrieb: '', ansprechpartner: '', telefonnummer: '', notiz: '' });
    onNotify('Kontakt zur Vorschau hinzugefügt.', 'success');
    scrollToPreview();
  };

  const updateDraft = (
    id: string,
    field: keyof Omit<ImportedContactDraft, 'id'>,
    value: string,
  ) => {
    setDrafts((prev) => prev.map((d) => (d.id === id ? { ...d, [field]: value } : d)));
  };

  const removeDraft = (id: string) => {
    setDrafts((prev) => prev.filter((d) => d.id !== id));
  };

  const addBlankDraftRow = () => {
    setDrafts((prev) => [
      ...prev,
      {
        id: generateId('draft'),
        betrieb: '',
        ansprechpartner: '',
        telefonnummer: '',
        notiz: '',
      },
    ]);
  };

  const commit = (mode: 'append' | 'replace') => {
    const valid = drafts.filter(
      (d) => d.betrieb.trim() || d.telefonnummer.trim() || d.ansprechpartner.trim(),
    );
    if (valid.length === 0) {
      setErrorMsg('Mindestens ein ausgefüllter Kontakt wird benötigt.');
      return;
    }
    if (mode === 'replace' && existingContacts.length > 0 && !confirmReplace) {
      setConfirmReplace(true);
      window.setTimeout(() => setConfirmReplace(false), 4500);
      return;
    }

    onCommitContacts(valid, mode);
    setDrafts([]);
    setConfirmReplace(false);
    if (previewThumbUrl) {
      URL.revokeObjectURL(previewThumbUrl);
      setPreviewThumbUrl(null);
    }
  };

  const tabs: Array<{ id: ImportTab; label: string; icon: typeof ImageIcon }> = [
    { id: 'vision', label: 'Foto & PDF (KI)', icon: ImageIcon },
    { id: 'spreadsheet', label: 'CSV / Excel', icon: FileSpreadsheet },
    { id: 'text', label: 'Copy-Paste', icon: ClipboardPaste },
    { id: 'manual', label: 'Manuell', icon: UserPlus },
  ];

  return (
    <div className="space-y-5">
      {/* Kopfzeile */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-stone-950 dark:text-zinc-50">
            Anrufliste importieren
          </h1>
          <p className="mt-1 text-sm text-stone-500 dark:text-zinc-400">
            Foto, Screenshot, PDF, Excel/CSV, Copy-Paste oder manuell – alles landet zuerst in der editierbaren Vorschau.
          </p>
        </div>

        {existingContacts.length === 0 && (
          <button
            id="import-load-demo-btn"
            type="button"
            onClick={onLoadDemo}
            className="flex items-center gap-1.5 rounded-xl border border-stone-200 bg-white px-3.5 py-2 text-xs font-medium text-stone-700 transition-colors hover:bg-stone-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800"
          >
            <Sparkles className="h-3.5 w-3.5 text-emerald-700 dark:text-emerald-400" />
            <span>Demo-Kontakte laden</span>
          </button>
        )}
      </div>

      {/* Import-Kartenbereich */}
      <div className="surface-card overflow-hidden rounded-2xl">
        {/* Kanal-Tabs */}
        <div className="grid grid-cols-2 gap-1 border-b border-stone-200/80 bg-stone-50/80 p-2 sm:grid-cols-4 dark:border-zinc-800 dark:bg-zinc-900/60">
          {tabs.map(({ id, label, icon: Icon }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                id={`import-tab-${id}`}
                type="button"
                onClick={() => {
                  setActiveTab(id);
                  setErrorMsg(null);
                }}
                className={`flex items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-xs font-semibold transition-all sm:text-sm ${
                  active
                    ? 'bg-white text-stone-950 shadow-xs dark:bg-zinc-800 dark:text-zinc-50'
                    : 'text-stone-600 hover:bg-white/60 hover:text-stone-900 dark:text-zinc-400 dark:hover:bg-zinc-800/50 dark:hover:text-zinc-200'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="truncate">{label}</span>
              </button>
            );
          })}
        </div>

        {/* Tab-Inhalte */}
        <div className="p-5 sm:p-6">
          {/* TAB 1: Foto / PDF mit Gemini Vision */}
          {activeTab === 'vision' && (
            <div className="space-y-4">
              {!hasApiKey && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50/80 px-4 py-3 text-sm text-amber-950 dark:border-amber-800/60 dark:bg-amber-950/35 dark:text-amber-200">
                  <div className="flex items-start gap-2.5">
                    <KeyRound className="mt-0.5 h-4 w-4 shrink-0" />
                    <div>
                      <p className="font-semibold">Gemini API-Key noch nicht hinterlegt</p>
                      <p className="text-xs opacity-85">
                        Für die automatische Foto- & PDF-Erkennung hinterlege deinen eigenen kostenlosen Gemini API-Key lokal in den Einstellungen. Ohne API-Key funktionieren CSV/Excel, Copy-Paste und Manuell sofort.
                      </p>
                    </div>
                  </div>
                  <button
                    id="import-open-settings-key-btn"
                    type="button"
                    onClick={onOpenSettings}
                    className="rounded-lg bg-stone-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-stone-800 dark:bg-zinc-100 dark:text-zinc-950"
                  >
                    API-Key eintragen
                  </button>
                </div>
              )}

              {/* Dropzone */}
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setIsDragging(false);
                  const file = e.dataTransfer.files?.[0];
                  if (file) void handleVisionOrSmartFile(file);
                }}
                className={`relative flex flex-col items-center justify-center rounded-2xl border-2 border-dashed px-6 py-10 text-center transition-colors ${
                  isDragging
                    ? 'border-emerald-600 bg-emerald-50/50 dark:border-emerald-500 dark:bg-emerald-950/30'
                    : 'border-stone-300 bg-stone-50/50 hover:border-stone-400 dark:border-zinc-700 dark:bg-zinc-900/40 dark:hover:border-zinc-600'
                }`}
              >
                {isProcessing ? (
                  <div className="flex flex-col items-center gap-3 py-2">
                    <Loader2 className="h-8 w-8 animate-spin text-emerald-700 dark:text-emerald-400" />
                    <div>
                      <p className="text-sm font-semibold text-stone-900 dark:text-zinc-100">
                        Gemini Vision liest deine Liste aus…
                      </p>
                      <p className="mt-1 text-xs text-stone-500 dark:text-zinc-400">
                        Erkennt Betriebe, Ansprechpartner, Telefonnummern und Notizen
                      </p>
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white text-stone-700 shadow-xs dark:bg-zinc-800 dark:text-zinc-200">
                      <Upload className="h-5 w-5" />
                    </div>
                    <p className="mt-4 text-base font-semibold text-stone-900 dark:text-zinc-100">
                      Foto, Screenshot oder PDF hierher ziehen
                    </p>
                    <p className="mt-1 max-w-md text-xs leading-relaxed text-stone-500 dark:text-zinc-400">
                      Beliebiges Layout: abfotografierte Listen, Visitenkarten, Branchenbuch-Screenshots, Tabellen oder PDFs (auch direkt per <kbd className="rounded bg-stone-200 px-1 py-0.5 font-mono text-[10px] dark:bg-zinc-800">Strg+V</kbd>).
                    </p>

                    <div className="mt-5 flex flex-wrap justify-center gap-2.5">
                      <button
                        id="import-choose-vision-file-btn"
                        type="button"
                        onClick={() => visionFileInputRef.current?.click()}
                        className="flex items-center gap-2 rounded-xl bg-stone-900 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-stone-800 dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-white"
                      >
                        <FileText className="h-4 w-4" />
                        <span>Datei wählen (JPG, PNG, PDF)</span>
                      </button>

                      <button
                        id="import-camera-capture-btn"
                        type="button"
                        onClick={() => cameraInputRef.current?.click()}
                        className="flex items-center gap-2 rounded-xl border border-stone-300 bg-white px-4 py-2.5 text-sm font-semibold text-stone-800 transition-colors hover:bg-stone-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
                      >
                        <Camera className="h-4 w-4" />
                        <span>Kamera öffnen</span>
                      </button>
                    </div>
                  </>
                )}

                <input
                  ref={visionFileInputRef}
                  type="file"
                  accept="image/*,application/pdf,.csv,.xlsx,.xls"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) void handleVisionOrSmartFile(file);
                    e.target.value = '';
                  }}
                />
                <input
                  ref={cameraInputRef}
                  type="file"
                  accept="image/*"
                  capture="environment"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) void handleVisionOrSmartFile(file);
                    e.target.value = '';
                  }}
                />
              </div>

              {previewThumbUrl && (
                <div className="flex items-center gap-3 rounded-xl border border-stone-200 bg-stone-50/70 p-2.5 dark:border-zinc-800 dark:bg-zinc-900/60">
                  <img
                    src={previewThumbUrl}
                    alt="Hochgeladene Vorlage"
                    className="h-14 w-14 rounded-lg object-cover"
                  />
                  <div className="text-xs text-stone-600 dark:text-zinc-300">
                    <p className="font-medium">Zuletzt analysiertes Bild</p>
                    <p className="text-stone-400 dark:text-zinc-500">
                      Überprüfe die erkannten Einträge unten in der Vorschau-Tabelle.
                    </p>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 2: CSV / Excel */}
          {activeTab === 'spreadsheet' && (
            <div className="space-y-4">
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setIsDragging(false);
                  const file = e.dataTransfer.files?.[0];
                  if (file) void handleSpreadsheetFile(file);
                }}
                className={`flex flex-col items-center justify-center rounded-2xl border-2 border-dashed px-6 py-10 text-center transition-colors ${
                  isDragging
                    ? 'border-emerald-600 bg-emerald-50/50 dark:border-emerald-500 dark:bg-emerald-950/30'
                    : 'border-stone-300 bg-stone-50/50 hover:border-stone-400 dark:border-zinc-700 dark:bg-zinc-900/40 dark:hover:border-zinc-600'
                }`}
              >
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white text-emerald-700 shadow-xs dark:bg-zinc-800 dark:text-emerald-400">
                  <FileSpreadsheet className="h-5 w-5" />
                </div>
                <p className="mt-4 text-base font-semibold text-stone-900 dark:text-zinc-100">
                  CSV- oder Excel-Datei auswählen
                </p>
                <p className="mt-1 max-w-md text-xs leading-relaxed text-stone-500 dark:text-zinc-400">
                  Unterstützt <code className="font-mono">.csv</code> (Semikolon & Komma),{' '}
                  <code className="font-mono">.xlsx</code> und{' '}
                  <code className="font-mono">.xls</code>. Spalten wie Betrieb/Firma, Ansprechpartner, Telefon und Notiz werden automatisch erkannt – komplett lokal ohne API-Key.
                </p>
                <button
                  id="import-choose-spreadsheet-btn"
                  type="button"
                  disabled={isProcessing}
                  onClick={() => sheetInputRef.current?.click()}
                  className="mt-5 flex items-center gap-2 rounded-xl bg-stone-900 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-stone-800 dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-white"
                >
                  {isProcessing ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Upload className="h-4 w-4" />
                  )}
                  <span>CSV / Excel auswählen</span>
                </button>
                <input
                  ref={sheetInputRef}
                  type="file"
                  accept=".csv,.tsv,.xlsx,.xls,text/csv,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) void handleSpreadsheetFile(file);
                    e.target.value = '';
                  }}
                />
              </div>
            </div>
          )}

          {/* TAB 3: Copy-Paste Text */}
          {activeTab === 'text' && (
            <div className="space-y-3.5">
              <div>
                <label
                  htmlFor="import-paste-textarea"
                  className="mb-1.5 block text-xs font-semibold tracking-wider text-stone-500 uppercase dark:text-zinc-400"
                >
                  Kontakte oder Tabellenzeilen einfügen
                </label>
                <textarea
                  id="import-paste-textarea"
                  rows={7}
                  value={pastedText}
                  onChange={(e) => setPastedText(e.target.value)}
                  placeholder={`Einfach aus Excel, E-Mail oder Notizen einfügen, z. B.:\n\nMusterbau GmbH - Herr Weber | +49 30 554120 | Rückruf vormittags\nBäckerei Klein; Frau Klein; 089 441902; Neuer Standort\nAutohaus Nord 040 8821900`}
                  className="w-full rounded-xl border border-stone-200 bg-stone-50 px-3.5 py-3 font-mono text-xs leading-relaxed text-stone-900 placeholder:font-sans placeholder:text-stone-400 focus:border-emerald-700 focus:bg-white focus:outline-none sm:text-sm dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  id="import-parse-local-text-btn"
                  type="button"
                  onClick={handleParseLocalText}
                  className="flex items-center gap-2 rounded-xl bg-stone-900 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-stone-800 dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-white"
                >
                  <ClipboardPaste className="h-4 w-4" />
                  <span>Text auslesen (ohne API-Key)</span>
                </button>

                {hasApiKey && (
                  <button
                    id="import-parse-gemini-text-btn"
                    type="button"
                    disabled={isProcessing}
                    onClick={() => void handleParseGeminiText()}
                    className="flex items-center gap-2 rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-2.5 text-sm font-semibold text-emerald-900 transition-colors hover:bg-emerald-100 disabled:opacity-50 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-200 dark:hover:bg-emerald-950"
                  >
                    {isProcessing ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Sparkles className="h-4 w-4" />
                    )}
                    <span>Mit Gemini KI strukturieren</span>
                  </button>
                )}
              </div>
            </div>
          )}

          {/* TAB 4: Manuell hinzufügen */}
          {activeTab === 'manual' && (
            <form onSubmit={handleAddManual} className="space-y-3.5">
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="manual-betrieb"
                    className="mb-1 block text-xs font-medium text-stone-600 dark:text-zinc-300"
                  >
                    Betrieb / Firma *
                  </label>
                  <input
                    id="manual-betrieb"
                    type="text"
                    required
                    value={manualForm.betrieb}
                    onChange={(e) => setManualForm((p) => ({ ...p, betrieb: e.target.value }))}
                    placeholder="z. B. Tischlerei Hoffmann GmbH"
                    className="w-full rounded-xl border border-stone-200 bg-stone-50 px-3.5 py-2.5 text-sm text-stone-900 focus:border-emerald-700 focus:bg-white focus:outline-none dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
                  />
                </div>
                <div>
                  <label
                    htmlFor="manual-phone"
                    className="mb-1 block text-xs font-medium text-stone-600 dark:text-zinc-300"
                  >
                    Telefonnummer *
                  </label>
                  <input
                    id="manual-phone"
                    type="tel"
                    required
                    value={manualForm.telefonnummer}
                    onChange={(e) =>
                      setManualForm((p) => ({ ...p, telefonnummer: e.target.value }))
                    }
                    placeholder="z. B. +49 30 1234 567"
                    className="w-full rounded-xl border border-stone-200 bg-stone-50 px-3.5 py-2.5 font-mono text-sm text-stone-900 focus:border-emerald-700 focus:bg-white focus:outline-none dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
                  />
                </div>
                <div>
                  <label
                    htmlFor="manual-person"
                    className="mb-1 block text-xs font-medium text-stone-600 dark:text-zinc-300"
                  >
                    Ansprechpartner (optional)
                  </label>
                  <input
                    id="manual-person"
                    type="text"
                    value={manualForm.ansprechpartner}
                    onChange={(e) =>
                      setManualForm((p) => ({ ...p, ansprechpartner: e.target.value }))
                    }
                    placeholder="z. B. Frau Dr. Hoffmann"
                    className="w-full rounded-xl border border-stone-200 bg-stone-50 px-3.5 py-2.5 text-sm text-stone-900 focus:border-emerald-700 focus:bg-white focus:outline-none dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
                  />
                </div>
                <div>
                  <label
                    htmlFor="manual-note"
                    className="mb-1 block text-xs font-medium text-stone-600 dark:text-zinc-300"
                  >
                    Notiz (optional)
                  </label>
                  <input
                    id="manual-note"
                    type="text"
                    value={manualForm.notiz}
                    onChange={(e) => setManualForm((p) => ({ ...p, notiz: e.target.value }))}
                    placeholder="z. B. Branche, beste Anrufzeit…"
                    className="w-full rounded-xl border border-stone-200 bg-stone-50 px-3.5 py-2.5 text-sm text-stone-900 focus:border-emerald-700 focus:bg-white focus:outline-none dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
                  />
                </div>
              </div>

              <button
                id="manual-add-to-preview-btn"
                type="submit"
                className="flex items-center gap-2 rounded-xl bg-stone-900 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-stone-800 dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-white"
              >
                <Plus className="h-4 w-4" />
                <span>In Vorschau übernehmen</span>
              </button>
            </form>
          )}

          {/* Fehlermeldung */}
          {errorMsg && (
            <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}
        </div>
      </div>

      {/* Editierbare Vorschau-Tabelle */}
      {drafts.length > 0 && (
        <section
          ref={previewSectionRef}
          aria-label="Editierbare Import-Vorschau"
          className="surface-card animate-fade-in overflow-hidden rounded-2xl"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-200/80 px-5 py-4 dark:border-zinc-800">
            <div>
              <h2 className="text-base font-semibold text-stone-950 dark:text-zinc-50">
                Vorschau prüfen & korrigieren ({drafts.length})
              </h2>
              <p className="text-xs text-stone-500 dark:text-zinc-400">
                {sourceLabel ? `Quelle: ${sourceLabel} · ` : ''}Alle Felder sind direkt editierbar
              </p>
            </div>
            <button
              id="preview-add-row-btn"
              type="button"
              onClick={addBlankDraftRow}
              className="flex items-center gap-1.5 rounded-xl border border-stone-200 bg-white px-3 py-1.5 text-xs font-medium text-stone-700 transition-colors hover:bg-stone-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Zeile hinzufügen</span>
            </button>
          </div>

          {/* Desktop Tabelle */}
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-stone-200/80 bg-stone-50/70 text-[11px] font-semibold tracking-wider text-stone-500 uppercase dark:border-zinc-800 dark:bg-zinc-900/50 dark:text-zinc-400">
                  <th className="w-10 px-4 py-2.5">#</th>
                  <th className="px-3 py-2.5">Betrieb</th>
                  <th className="px-3 py-2.5">Ansprechpartner</th>
                  <th className="px-3 py-2.5">Telefonnummer</th>
                  <th className="px-3 py-2.5">Notiz</th>
                  <th className="w-12 px-3 py-2.5 text-right" />
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100 dark:divide-zinc-800/80">
                {drafts.map((row, index) => {
                  const normPhone = normalizePhoneForCompare(row.telefonnummer);
                  const isDuplicate =
                    normPhone.length >= 6 && existingNormalizedPhones.has(normPhone);
                  return (
                    <tr
                      key={row.id}
                      className="transition-colors hover:bg-stone-50/60 dark:hover:bg-zinc-900/40"
                    >
                      <td className="px-4 py-2 font-mono text-xs text-stone-400 tabular-nums dark:text-zinc-500">
                        {index + 1}
                      </td>
                      <td className="px-2 py-2">
                        <input
                          type="text"
                          value={row.betrieb}
                          onChange={(e) => updateDraft(row.id, 'betrieb', e.target.value)}
                          placeholder="Firmenname"
                          className="w-full rounded-lg border border-transparent bg-transparent px-2 py-1.5 text-sm font-medium text-stone-900 hover:border-stone-200 focus:border-emerald-700 focus:bg-white focus:outline-none dark:text-zinc-100 dark:hover:border-zinc-700 dark:focus:bg-zinc-900"
                        />
                      </td>
                      <td className="px-2 py-2">
                        <input
                          type="text"
                          value={row.ansprechpartner}
                          onChange={(e) => updateDraft(row.id, 'ansprechpartner', e.target.value)}
                          placeholder="Optional"
                          className="w-full rounded-lg border border-transparent bg-transparent px-2 py-1.5 text-sm text-stone-700 hover:border-stone-200 focus:border-emerald-700 focus:bg-white focus:outline-none dark:text-zinc-300 dark:hover:border-zinc-700 dark:focus:bg-zinc-900"
                        />
                      </td>
                      <td className="px-2 py-2">
                        <div className="space-y-1">
                          <input
                            type="tel"
                            value={row.telefonnummer}
                            onChange={(e) => updateDraft(row.id, 'telefonnummer', e.target.value)}
                            placeholder="Nummer fehlt"
                            className={`w-full rounded-lg border px-2 py-1.5 font-mono text-sm focus:border-emerald-700 focus:bg-white focus:outline-none dark:focus:bg-zinc-900 ${
                              !row.telefonnummer.trim()
                                ? 'border-amber-300 bg-amber-50/60 text-stone-900 dark:border-amber-800 dark:bg-amber-950/30 dark:text-zinc-100'
                                : 'border-transparent bg-transparent text-stone-900 hover:border-stone-200 dark:text-zinc-100 dark:hover:border-zinc-700'
                            }`}
                          />
                          {isDuplicate && (
                            <span className="inline-block px-2 text-[10px] font-medium text-amber-700 dark:text-amber-400">
                              Nummer bereits in Liste
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-2 py-2">
                        <input
                          type="text"
                          value={row.notiz}
                          onChange={(e) => updateDraft(row.id, 'notiz', e.target.value)}
                          placeholder="Optional"
                          className="w-full rounded-lg border border-transparent bg-transparent px-2 py-1.5 text-xs text-stone-600 hover:border-stone-200 focus:border-emerald-700 focus:bg-white focus:outline-none dark:text-zinc-400 dark:hover:border-zinc-700 dark:focus:bg-zinc-900"
                        />
                      </td>
                      <td className="px-3 py-2 text-right">
                        <button
                          type="button"
                          onClick={() => removeDraft(row.id)}
                          aria-label="Zeile entfernen"
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-stone-400 transition-colors hover:bg-rose-50 hover:text-rose-700 dark:text-zinc-500 dark:hover:bg-rose-950/50 dark:hover:text-rose-400"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Mobile Karten-Vorschau */}
          <div className="divide-y divide-stone-200/80 md:hidden dark:divide-zinc-800">
            {drafts.map((row, index) => (
              <div key={row.id} className="space-y-2.5 p-4">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs text-stone-400">Eintrag #{index + 1}</span>
                  <button
                    type="button"
                    onClick={() => removeDraft(row.id)}
                    className="flex items-center gap-1 rounded-lg px-2 py-1 text-xs text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/40"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>Entfernen</span>
                  </button>
                </div>
                <input
                  type="text"
                  value={row.betrieb}
                  onChange={(e) => updateDraft(row.id, 'betrieb', e.target.value)}
                  placeholder="Betrieb"
                  className="w-full rounded-xl border border-stone-200 bg-stone-50 px-3 py-2 text-sm font-medium text-stone-900 focus:border-emerald-700 focus:bg-white focus:outline-none dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
                />
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={row.ansprechpartner}
                    onChange={(e) => updateDraft(row.id, 'ansprechpartner', e.target.value)}
                    placeholder="Ansprechpartner"
                    className="w-full rounded-xl border border-stone-200 bg-stone-50 px-3 py-2 text-xs text-stone-800 focus:border-emerald-700 focus:bg-white focus:outline-none dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200"
                  />
                  <input
                    type="tel"
                    value={row.telefonnummer}
                    onChange={(e) => updateDraft(row.id, 'telefonnummer', e.target.value)}
                    placeholder="Telefonnummer"
                    className="w-full rounded-xl border border-stone-200 bg-stone-50 px-3 py-2 font-mono text-xs text-stone-900 focus:border-emerald-700 focus:bg-white focus:outline-none dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
                  />
                </div>
                <input
                  type="text"
                  value={row.notiz}
                  onChange={(e) => updateDraft(row.id, 'notiz', e.target.value)}
                  placeholder="Notiz (optional)"
                  className="w-full rounded-xl border border-stone-200 bg-stone-50 px-3 py-2 text-xs text-stone-700 focus:border-emerald-700 focus:bg-white focus:outline-none dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300"
                />
              </div>
            ))}
          </div>

          {/* Aktionsleiste zum Übernehmen */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-stone-200/80 bg-stone-50/80 px-5 py-4 dark:border-zinc-800 dark:bg-zinc-900/50">
            <button
              id="preview-discard-btn"
              type="button"
              onClick={() => {
                setDrafts([]);
                setConfirmReplace(false);
              }}
              className="rounded-xl px-3.5 py-2 text-xs font-medium text-stone-500 transition-colors hover:bg-stone-200/60 hover:text-stone-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
            >
              Vorschau verwerfen
            </button>

            <div className="flex flex-wrap items-center gap-2.5">
              {existingContacts.length > 0 && (
                <button
                  id="preview-replace-btn"
                  type="button"
                  onClick={() => commit('replace')}
                  className={`rounded-xl border px-4 py-2.5 text-sm font-medium transition-colors ${
                    confirmReplace
                      ? 'border-amber-400 bg-amber-50 text-amber-900 dark:border-amber-700 dark:bg-amber-950/60 dark:text-amber-200'
                      : 'border-stone-300 bg-white text-stone-700 hover:bg-stone-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800'
                  }`}
                >
                  {confirmReplace
                    ? 'Wirklich bestehende Liste ersetzen?'
                    : 'Aktuelle Liste ersetzen'}
                </button>
              )}

              <button
                id="preview-commit-append-btn"
                type="button"
                onClick={() => commit('append')}
                className="flex items-center gap-2 rounded-xl bg-emerald-700 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-emerald-800 dark:bg-emerald-600 dark:hover:bg-emerald-500"
              >
                <Check className="h-4 w-4" />
                <span>
                  {existingContacts.length > 0
                    ? `${drafts.length} zur Anrufliste hinzufügen`
                    : `${drafts.length} Kontakte übernehmen & starten`}
                </span>
              </button>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
