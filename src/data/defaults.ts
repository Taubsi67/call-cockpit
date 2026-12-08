import type { AppSettings, CallStatus, Contact, SavedMediaLink, ScriptCard } from '../types';

export const CALL_STATUS_META: Record<
  CallStatus,
  {
    label: string;
    shortLabel: string;
    badgeClass: string;
    activeClass: string;
  }
> = {
  offen: {
    label: 'Offen',
    shortLabel: 'Offen',
    badgeClass:
      'bg-stone-100 text-stone-700 border-stone-200 dark:bg-zinc-800 dark:text-zinc-300 dark:border-zinc-700',
    activeClass:
      'bg-stone-900 text-white border-stone-900 dark:bg-zinc-100 dark:text-zinc-900 dark:border-zinc-100',
  },
  termin: {
    label: 'Termin vereinbart',
    shortLabel: 'Termin',
    badgeClass:
      'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800/70',
    activeClass:
      'bg-emerald-700 text-white border-emerald-700 dark:bg-emerald-600 dark:text-white dark:border-emerald-600',
  },
  rueckruf: {
    label: 'Rückruf',
    shortLabel: 'Rückruf',
    badgeClass:
      'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800/70',
    activeClass:
      'bg-amber-600 text-white border-amber-600 dark:bg-amber-600 dark:text-white dark:border-amber-600',
  },
  nicht_erreicht: {
    label: 'Nicht erreicht',
    shortLabel: 'Nicht erreicht',
    badgeClass:
      'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800/80 dark:text-slate-300 dark:border-slate-700',
    activeClass:
      'bg-slate-700 text-white border-slate-700 dark:bg-slate-600 dark:text-white dark:border-slate-600',
  },
  kein_interesse: {
    label: 'Kein Interesse',
    shortLabel: 'Kein Interesse',
    badgeClass:
      'bg-rose-50 text-rose-800 border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800/70',
    activeClass:
      'bg-rose-700 text-white border-rose-700 dark:bg-rose-700 dark:text-white dark:border-rose-700',
  },
  uebersprungen: {
    label: 'Übersprungen',
    shortLabel: 'Übersprungen',
    badgeClass:
      'bg-stone-100 text-stone-600 border-stone-200 dark:bg-zinc-800/70 dark:text-zinc-400 dark:border-zinc-700',
    activeClass:
      'bg-stone-600 text-white border-stone-600 dark:bg-zinc-600 dark:text-white dark:border-zinc-600',
  },
};

export const OUTCOME_STATUSES: CallStatus[] = [
  'termin',
  'nicht_erreicht',
  'rueckruf',
  'kein_interesse',
  'uebersprungen',
];

export const DEFAULT_SCRIPT_CARDS: ScriptCard[] = [
  {
    id: 'script-einstieg',
    phase: 'Phase 1 · Einstieg',
    title: 'Ruhige Eröffnung & 30-Sekunden-Erlaubnis',
    content:
      'Guten Tag [Ansprechpartner], hier spricht [Dein Name]. Ich rufe kurz wegen [Betrieb] an – darf ich Ihnen in 30 Sekunden sagen, worum es geht, und Sie entscheiden dann, ob es relevant ist?',
    tip: 'Ruhig sprechen, kurze Pause nach dem Namen lassen und beim Reden leicht lächeln.',
  },
  {
    id: 'script-bedarf',
    phase: 'Phase 2 · Bedarf wecken',
    title: 'Relevanz herstellen & offene Frage',
    content:
      'Wir unterstützen aktuell mehrere Betriebe aus Ihrer Region dabei, wiederkehrende Abläufe spürbar zu entlasten und Zeit im Tagesgeschäft zu sparen. Wie ist das bei [Betrieb] im Moment gelöst?',
    tip: 'Zuhören statt pitchen – Stichworte direkt in den Anruf-Notizen festhalten.',
  },
  {
    id: 'script-einwaende',
    phase: 'Phase 3 · Einwände',
    title: 'Typische Einwände gelassen auffangen',
    content:
      '„Keine Zeit“ → Verstehe ich absolut, genau deshalb rufe ich nur kurz an. Wann passt ein 10-Minuten-Überblick diese Woche entspannter – Dienstagvormittag oder Donnerstagnachmittag?\n\n„Schicken Sie was per Mail“ → Mache ich sehr gern. Damit ich Ihnen nichts Unpassendes sende: Welcher Punkt wäre für [Betrieb] überhaupt am spannendsten?',
    tip: 'Einwand zuerst wertschätzen, dann mit einer konkreten Gegenfrage öffnen.',
  },
  {
    id: 'script-abschluss',
    phase: 'Phase 4 · Terminabschluss',
    title: 'Konkreten Termin festmachen',
    content:
      'Das klingt absolut lohnend, das in Ruhe anzuschauen. Ich habe Donnerstag um 10:00 Uhr oder Freitag um 14:00 Uhr jeweils 15 Minuten frei – was passt Ihnen besser? Ich schicke Ihnen direkt eine kurze Kalendereinladung.',
    tip: 'Immer zwei konkrete Zeitfenster anbieten und Termin sofort im Cockpit eintragen.',
  },
];

export const DEFAULT_MEDIA_LINKS: SavedMediaLink[] = [];

export const DEFAULT_SETTINGS: AppSettings = {
  theme: 'light',
  geminiApiKey: '',
  geminiModel: 'gemini-2.5-flash',
  callerName: '',
  autoPauseMusic: true,
  musicVolume: 55,
  musicExpanded: false,
};

export const GEMINI_MODEL_OPTIONS = [
  { value: 'gemini-2.5-flash', label: 'Gemini 2.5 Flash (Empfohlen · schnell & präzise)' },
  { value: 'gemini-2.5-pro', label: 'Gemini 2.5 Pro (Höchste Genauigkeit bei schwierigen Fotos)' },
  { value: 'gemini-2.0-flash', label: 'Gemini 2.0 Flash (Alternative)' },
];

export function createDemoContacts(): Contact[] {
  const now = new Date().toISOString();
  return [
    {
      id: `demo-${Date.now()}-1`,
      betrieb: 'Schreinerei Bergmann & Söhne GmbH',
      ansprechpartner: 'Thomas Bergmann',
      telefonnummer: '+49 89 4120 8830',
      notiz: 'Mittelständischer Handwerksbetrieb, ca. 25 Mitarbeiter · Website neu',
      status: 'offen',
      callNote: '',
      createdAt: now,
    },
    {
      id: `demo-${Date.now()}-2`,
      betrieb: 'Nordlicht Haustechnik KG',
      ansprechpartner: 'Katrin Lindner',
      telefonnummer: '+49 40 7392 1450',
      notiz: 'Ansprechpartnerin meist vormittags bis 11:30 Uhr erreichbar',
      status: 'offen',
      callNote: '',
      createdAt: now,
    },
    {
      id: `demo-${Date.now()}-3`,
      betrieb: 'Autohaus Kronberg GmbH',
      ansprechpartner: 'Markus Seidel',
      telefonnummer: '+49 6173 904 210',
      notiz: '2 Standorte, Fuhrpark-Fokus',
      status: 'offen',
      callNote: '',
      createdAt: now,
    },
    {
      id: `demo-${Date.now()}-4`,
      betrieb: 'Bäckerei & Konditorei Feldmann',
      ansprechpartner: 'Sabine Feldmann',
      telefonnummer: '+49 711 5584 220',
      notiz: 'Am besten nach dem Mittagsgeschäft ab 13:30 Uhr',
      status: 'offen',
      callNote: '',
      createdAt: now,
    },
    {
      id: `demo-${Date.now()}-5`,
      betrieb: 'Vektor Metallbau GmbH',
      ansprechpartner: 'Jürgen Hofer',
      telefonnummer: '+49 221 8840 912',
      notiz: 'Empfehlung aus der Region Köln',
      status: 'offen',
      callNote: '',
      createdAt: now,
    },
  ];
}
