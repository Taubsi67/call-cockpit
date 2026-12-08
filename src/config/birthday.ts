/**
 * GEBURTSTAGS-KONFIGURATION
 * ------------------------------------------------------------
 * Hier kannst du vor dem Verschenken der App ganz einfach den
 * Namen des Geburtstagskinds, deinen Namen und die persoenliche
 * Nachricht anpassen.
 */
export const BIRTHDAY_CONFIG = {
  /** Name des Kollegen – erscheint prominent im Willkommens-Modal */
  RECIPIENT_NAME: 'Max',

  /** Optionaler Absender am Ende der Nachricht (leer lassen zum Ausblenden) */
  SENDER_NAME: 'Dein Kollege',

  /** Persoenliche Nachricht beim allerersten Oeffnen der App */
  MESSAGE:
    'Auf ruhige Nerven, entspannte Gespraeche und volle Terminkalender. Dein persoenlicher Call-Assistent haelt dir ab sofort bei jeder Akquise-Session den Ruecken frei.',

  /** Aktiviert das einmalige Willkommens-Modal beim allerersten Start */
  ENABLED: true,
} as const;
