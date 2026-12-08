import type { ImportedContactDraft } from '../types';
import { generateId } from './storage';

const EXTRACTION_PROMPT = `Du bist ein präziser Daten-Extraktions-Assistent für eine deutsche Telefonakquise-App.
Analysiere das beigefügte Bild, PDF oder den Text und extrahiere ALLE erkennbaren Firmen-/Geschäftskontakte als strukturiertes JSON.

Regeln:
- Extrahiere jedes Unternehmen / jeden Betrieb als eigenen Eintrag.
- Feld "betrieb": Name des Unternehmens/Betriebs (Pflichtfeld; falls nur ein Personenname existiert, dort eintragen).
- Feld "ansprechpartner": Name der Kontaktperson inkl. Titel/Anrede falls erkennbar, sonst leerer String "".
- Feld "telefonnummer": Telefon- oder Mobilnummer sauber formatiert (z. B. "+49 30 123456" oder "089 123456"), ohne Präfix wie "Tel.:". Falls mehrere Nummern vorhanden sind, wähle die beste direkte Nummer und schreibe weitere Nummern in "notiz".
- Feld "notiz": Nützlicher Kontext (z. B. Branche, Ort, Durchwahl, Erreichbarkeit, E-Mail, Website oder Handschrift-Hinweis), sonst "".
- Erfinde KEINE Daten. Ignoriere reine Überschriften, Seitenzahlen oder Werbung.
- Gib ausschließlich ein JSON-Objekt gemäß Schema zurück.`;

const RESPONSE_SCHEMA = {
  type: 'OBJECT',
  properties: {
    contacts: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          betrieb: { type: 'STRING' },
          ansprechpartner: { type: 'STRING' },
          telefonnummer: { type: 'STRING' },
          notiz: { type: 'STRING' },
        },
        required: ['betrieb', 'ansprechpartner', 'telefonnummer', 'notiz'],
      },
    },
  },
  required: ['contacts'],
};

function fileToBase64(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result ?? '');
      const commaIdx = result.indexOf(',');
      if (commaIdx === -1) {
        reject(new Error('Datei konnte nicht gelesen werden.'));
        return;
      }
      resolve(result.slice(commaIdx + 1));
    };
    reader.onerror = () => reject(new Error('Fehler beim Einlesen der Datei.'));
    reader.readAsDataURL(file);
  });
}

/**
 * Skaliert sehr große Smartphone-Fotos auf max. 2048px Kantenlänge herunter,
 * damit Upload & Gemini Vision Auswertung schnell bleiben und Text scharf bleibt.
 */
async function prepareImageForGemini(file: File): Promise<{ mimeType: string; base64: string }> {
  if (!file.type.startsWith('image/')) {
    const base64 = await fileToBase64(file);
    return { mimeType: file.type || 'application/octet-stream', base64 };
  }

  try {
    const imgUrl = URL.createObjectURL(file);
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Bild konnte nicht decodiert werden.'));
      el.src = imgUrl;
    });
    URL.revokeObjectURL(imgUrl);

    const maxEdge = 2048;
    const largest = Math.max(img.naturalWidth, img.naturalHeight);

    if (largest <= maxEdge && file.size <= 3_500_000) {
      const base64 = await fileToBase64(file);
      return { mimeType: file.type || 'image/jpeg', base64 };
    }

    const scale = largest > maxEdge ? maxEdge / largest : 1;
    const width = Math.max(1, Math.round(img.naturalWidth * scale));
    const height = Math.max(1, Math.round(img.naturalHeight * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      const base64 = await fileToBase64(file);
      return { mimeType: file.type || 'image/jpeg', base64 };
    }

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(img, 0, 0, width, height);

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, 'image/jpeg', 0.88),
    );
    if (!blob) {
      const base64 = await fileToBase64(file);
      return { mimeType: file.type || 'image/jpeg', base64 };
    }
    const base64 = await fileToBase64(blob);
    return { mimeType: 'image/jpeg', base64 };
  } catch {
    const base64 = await fileToBase64(file);
    return { mimeType: file.type || 'image/jpeg', base64 };
  }
}

function parseGeminiContactsJson(rawText: string): ImportedContactDraft[] {
  const cleaned = rawText
    .trim()
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/\s*```$/, '')
    .trim();

  const parsed = JSON.parse(cleaned) as
    | { contacts?: Array<Record<string, unknown>> }
    | Array<Record<string, unknown>>;

  const list = Array.isArray(parsed) ? parsed : Array.isArray(parsed?.contacts) ? parsed.contacts : [];

  return list
    .map((item) => ({
      id: generateId('draft'),
      betrieb: String(item.betrieb ?? '').trim(),
      ansprechpartner: String(item.ansprechpartner ?? '').trim(),
      telefonnummer: String(item.telefonnummer ?? '').trim(),
      notiz: String(item.notiz ?? '').trim(),
    }))
    .filter((c) => c.betrieb || c.telefonnummer || c.ansprechpartner);
}

async function callGeminiGenerateContent(
  apiKey: string,
  model: string,
  parts: Array<Record<string, unknown>>,
): Promise<ImportedContactDraft[]> {
  const trimmedKey = apiKey.trim();
  if (!trimmedKey) {
    throw new Error(
      'Kein Gemini API-Key hinterlegt. Bitte trage deinen Key in den Einstellungen ein oder nutze CSV / Copy-Paste.',
    );
  }

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    model || 'gemini-2.5-flash',
  )}:generateContent?key=${encodeURIComponent(trimmedKey)}`;

  let response: Response;
  try {
    response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ role: 'user', parts }],
        generationConfig: {
          temperature: 0.1,
          responseMimeType: 'application/json',
          responseSchema: RESPONSE_SCHEMA,
        },
      }),
    });
  } catch {
    throw new Error(
      'Verbindung zur Gemini API fehlgeschlagen. Bitte prüfe deine Internetverbindung.',
    );
  }

  const payload = await response.json().catch(() => null);

  if (!response.ok) {
    const apiMessage = payload?.error?.message ?? '';
    if (response.status === 400 && /API key/i.test(apiMessage)) {
      throw new Error('Der Gemini API-Key scheint ungültig zu sein. Bitte in den Einstellungen prüfen.');
    }
    if (response.status === 403) {
      throw new Error('Zugriff verweigert (403). Bitte prüfe deinen Gemini API-Key und dessen Berechtigungen.');
    }
    if (response.status === 404) {
      throw new Error(
        `Das gewählte Gemini-Modell („${model}“) wurde nicht gefunden. Wähle in den Einstellungen ein anderes Modell.`,
      );
    }
    if (response.status === 429) {
      throw new Error('Gemini API-Limit erreicht (429). Bitte kurz warten und erneut versuchen.');
    }
    throw new Error(apiMessage || `Gemini API Fehler (Status ${response.status}).`);
  }

  const textPart = payload?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!textPart || typeof textPart !== 'string') {
    throw new Error('Gemini hat keine verwertbaren Kontakte zurückgegeben.');
  }

  try {
    return parseGeminiContactsJson(textPart);
  } catch {
    throw new Error('Die Antwort der Gemini API konnte nicht als Kontaktliste gelesen werden.');
  }
}

export async function extractContactsFromFileWithGemini(
  file: File,
  apiKey: string,
  model: string,
): Promise<ImportedContactDraft[]> {
  if (file.type === 'application/pdf') {
    if (file.size > 18 * 1024 * 1024) {
      throw new Error('Die PDF-Datei ist größer als 18 MB. Bitte verkleinern oder aufteilen.');
    }
    const base64 = await fileToBase64(file);
    return callGeminiGenerateContent(apiKey, model, [
      { text: EXTRACTION_PROMPT },
      { inline_data: { mime_type: 'application/pdf', data: base64 } },
    ]);
  }

  if (file.type.startsWith('image/')) {
    const { mimeType, base64 } = await prepareImageForGemini(file);
    return callGeminiGenerateContent(apiKey, model, [
      { text: EXTRACTION_PROMPT },
      { inline_data: { mime_type: mimeType, data: base64 } },
    ]);
  }

  throw new Error('Nicht unterstütztes Dateiformat für die KI-Erkennung. Bitte JPG, PNG, WEBP oder PDF wählen.');
}

export async function extractContactsFromTextWithGemini(
  rawText: string,
  apiKey: string,
  model: string,
): Promise<ImportedContactDraft[]> {
  return callGeminiGenerateContent(apiKey, model, [
    { text: `${EXTRACTION_PROMPT}\n\nHier ist der zu analysierende Text:\n\n${rawText}` },
  ]);
}

export async function testGeminiApiKey(
  apiKey: string,
  model: string,
): Promise<{ ok: boolean; message: string }> {
  const trimmedKey = apiKey.trim();
  if (!trimmedKey) {
    return { ok: false, message: 'Bitte zuerst einen API-Key eingeben.' };
  }

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    model || 'gemini-2.5-flash',
  )}:generateContent?key=${encodeURIComponent(trimmedKey)}`;

  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ role: 'user', parts: [{ text: 'Antworte mit einem Wort: OK' }] }],
        generationConfig: { maxOutputTokens: 8 },
      }),
    });
    const data = await response.json().catch(() => null);
    if (!response.ok) {
      return {
        ok: false,
        message: data?.error?.message || `API antwortete mit Status ${response.status}.`,
      };
    }
    return {
      ok: true,
      message: `Verbindung erfolgreich! Modell „${model}“ ist einsatzbereit.`,
    };
  } catch {
    return {
      ok: false,
      message: 'Netzwerkfehler beim Testen des API-Keys.',
    };
  }
}
