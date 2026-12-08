# Call-Cockpit · Persönlicher Call-Assistent

Eine moderne, ruhige und responsive Web-App für fokussierte Telefonakquise (Cold-Calling) – entwickelt mit **React, TypeScript, Vite, Tailwind CSS und Lucide Icons**. Flüssig bedienbar am Smartphone (Mobile-First) und am Laptop (übersichtliches 2-Spalten-Layout).

## Geburtstags-Personalisierung vor dem Verschenken

Der Name und der persönliche Grußtext für das einmalige Willkommens-Modal liegen zentral in einer einzigen Datei:

- **[`src/config/birthday.ts`](src/config/birthday.ts)**

Dort einfach `RECIPIENT_NAME`, `SENDER_NAME` und `MESSAGE` anpassen. Über *Einstellungen → Willkommens-Gruß ansehen* lässt sich das Modal jederzeit testen.

## Funktionen

1. **Flexibler Import (Foto, PDF, Excel/CSV, Text, Manuell)**
   - **Foto / Screenshot / Handy-Kamera / PDF** über die **Gemini Vision API** (eigener API-Key lokal in den Einstellungen speicherbar, inkl. Verbindungstest).
   - **CSV- & Excel-Import** (`.csv`, `.tsv`, `.xlsx`, `.xls`) komplett lokal ohne API-Key mit automatischer Spaltenerkennung.
   - **Copy-Paste-Textfeld** mit lokalem Parser (und optionaler Gemini-KI-Strukturierung) sowie **manuellem Hinzufügen**.
   - **Editierbare Vorschau-Tabelle** nach jedem Import zum Prüfen, Korrigieren und Duplikat-Check vor dem Start.

2. **Call-Cockpit (Hauptansicht)**
   - Fortschrittsanzeige (`Anruf X von Y`) und durchsuchbare **Gesamtliste** (Drawer) zum direkten Anspringen beliebiger Einträge.
   - Große Fokus-Karte mit prominentem Betriebsnamen, Ansprechpartner, Rufnummer und Notizen.
   - Großer **Anrufen**-Button (`tel:`-Link) und **Nummer kopieren**-Button mit direktem visuellem Feedback.

3. **Integrierter YouTube / YouTube Music Player mit Auto-Pause**
   - Kompakter, ein- und ausklappbarer Player (YouTube IFrame API) für beliebige YouTube- und YouTube-Music-Video- oder Playlist-Links.
   - **Auto-Pause**: Pausiert laufende Wiedergabe automatisch beim Klick auf *Anrufen* und setzt sie beim Klick auf *Aufgelegt / Musik weiter* oder *Nächster Anruf* automatisch fort.
   - Läuft nahtlos weiter beim Zuklappen oder Wechseln zwischen Ansichten.

4. **Große Skript-Karteikarten (Gesprächsleitfaden)**
   - 4 sofort nutzbare Beispiel-Phasen (*Einstieg, Bedarf wecken, Einwände, Terminabschluss*) mit dynamischer Ersetzung von `[Betrieb]`, `[Ansprechpartner]` und `[Dein Name]`.
   - Während des Gesprächs per Klick/Tipp abhakbar inkl. Fortschrittsbalken; beim Wechsel zum nächsten Anruf werden alle Häkchen automatisch zurückgesetzt.
   - Vollständiger Bearbeitungs-Modus: Karten hinzufügen, bearbeiten, sortieren, löschen und Vorlage wiederherstellen.

5. **Termin-Erfassung & Anruf-Ergebnis**
   - Status-Auswahl (*Termin vereinbart*, *Nicht erreicht*, *Rückruf*, *Kein Interesse*, *Übersprungen*) + Schnell-Termin-Button.
   - Terminfelder für Datum, Uhrzeit, Dauer, Ort/Kanal und Notizen inkl. direktem **`.ics`-Kalender-Download** (RFC 5545).
   - Großer **Nächster Anruf**-Button speichert den aktuellen Stand und springt zum nächsten offenen Betrieb.

6. **Übersicht, CSV-Export & Lokale Persistenz**
   - Separate Übersicht für alle vereinbarten Termine (chronologisch, mit `.ics`-Download) und alle bearbeiteten Anrufe (such- & filterbar).
   - **CSV-Export** (UTF-8 BOM + Semikolon, direkt Excel-kompatibel) sowie JSON-Backup & Restore in den Einstellungen.
   - **Dark-Mode & Light-Mode** umschaltbar; alle Daten werden automatisch im `localStorage` gespeichert.

## Lokale Entwicklung & Build

```bash
npm install
npm run dev
```

Für einen Produktions-Build (z. B. für Vercel, Netlify oder GitHub Pages):

```bash
npm run build
npm run preview
```
