export type CallStatus =
  | 'offen'
  | 'termin'
  | 'nicht_erreicht'
  | 'rueckruf'
  | 'kein_interesse'
  | 'uebersprungen';

export interface Appointment {
  date: string; // YYYY-MM-DD
  time: string; // HH:mm
  durationMinutes: number;
  location: string;
  notes: string;
}

export interface Contact {
  id: string;
  betrieb: string;
  ansprechpartner: string;
  telefonnummer: string;
  notiz: string;
  status: CallStatus;
  callNote: string;
  appointment?: Appointment;
  calledAt?: string;
  createdAt: string;
}

export interface ImportedContactDraft {
  id: string;
  betrieb: string;
  ansprechpartner: string;
  telefonnummer: string;
  notiz: string;
}

export interface ScriptCard {
  id: string;
  phase: string;
  title: string;
  content: string;
  tip?: string;
}

export interface SavedMediaLink {
  id: string;
  title: string;
  url: string;
  videoId?: string;
  playlistId?: string;
}

export interface AppSettings {
  theme: 'light' | 'dark';
  geminiApiKey: string;
  geminiModel: string;
  callerName: string;
  autoPauseMusic: boolean;
  musicVolume: number;
  musicExpanded: boolean;
}

export type AppView = 'cockpit' | 'import' | 'overview' | 'settings';

export interface ToastMessage {
  id: string;
  text: string;
  tone?: 'neutral' | 'success' | 'warning' | 'error';
}
