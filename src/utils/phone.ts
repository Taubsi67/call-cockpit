/**
 * Bereitet eine Telefonnummer für einen zuverlässigen `tel:`-Link auf.
 * Behält ein führendes `+` sowie Ziffern bei; entfernt Leerzeichen, Schrägstriche, Klammern etc.
 */
export function toTelHref(rawPhone: string): string {
  const trimmed = rawPhone.trim();
  if (!trimmed) return '';
  const hasLeadingPlus = trimmed.startsWith('+');
  const digits = trimmed.replace(/[^\d]/g, '');
  if (!digits) return '';
  return `tel:${hasLeadingPlus ? '+' : ''}${digits}`;
}

/**
 * Normalisiert eine Rufnummer für Vergleiche (z. B. Duplikat-Erkennung).
 */
export function normalizePhoneForCompare(rawPhone: string): string {
  const digits = rawPhone.replace(/[^\d]/g, '');
  if (digits.startsWith('0049')) return `49${digits.slice(4)}`;
  if (digits.startsWith('0') && digits.length >= 6) return `49${digits.slice(1)}`;
  return digits;
}

/**
 * Kopiert Text zuverlässig in die Zwischenablage (inkl. Fallback für ältere WebViews).
 */
export async function copyToClipboard(text: string): Promise<boolean> {
  if (!text) return false;
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fallback below
  }

  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.left = '-9999px';
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}
