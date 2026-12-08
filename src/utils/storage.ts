export const STORAGE_KEYS = {
  CONTACTS: 'call_cockpit_contacts_v1',
  ACTIVE_CONTACT_ID: 'call_cockpit_active_contact_v1',
  SCRIPT_CARDS: 'call_cockpit_script_cards_v1',
  CHECKED_SCRIPTS: 'call_cockpit_checked_scripts_v1',
  SETTINGS: 'call_cockpit_settings_v1',
  MEDIA_LINKS: 'call_cockpit_media_links_v1',
  ACTIVE_MEDIA_ID: 'call_cockpit_active_media_v1',
  BIRTHDAY_SEEN: 'call_cockpit_birthday_seen_v1',
} as const;

export function readStorage<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (raw === null) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function writeStorage<T>(key: string, value: T): boolean {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export function generateId(prefix = 'id'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}
