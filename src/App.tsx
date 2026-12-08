import { useCallback, useEffect, useMemo, useState } from 'react';
import { BirthdayModal } from './components/BirthdayModal';
import { CallCockpit } from './components/CallCockpit';
import { ContactListDrawer } from './components/ContactListDrawer';
import { Header } from './components/Header';
import { ImportView } from './components/ImportView';
import { MusicPlayer } from './components/MusicPlayer';
import { OverviewView } from './components/OverviewView';
import { SettingsView } from './components/SettingsView';
import { BIRTHDAY_CONFIG } from './config/birthday';
import {
  DEFAULT_MEDIA_LINKS,
  DEFAULT_SCRIPT_CARDS,
  DEFAULT_SETTINGS,
  createDemoContacts,
} from './data/defaults';
import { useLocalStorage } from './hooks/useLocalStorage';
import { useYouTubePlayer } from './hooks/useYouTubePlayer';
import type {
  AppSettings,
  AppView,
  Contact,
  ImportedContactDraft,
  SavedMediaLink,
  ScriptCard,
  ToastMessage,
} from './types';
import { STORAGE_KEYS, generateId } from './utils/storage';

function getInitialSettings(): AppSettings {
  const prefersDark =
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-color-scheme: dark)').matches;
  return {
    ...DEFAULT_SETTINGS,
    theme: prefersDark ? 'dark' : 'light',
  };
}

export function App() {
  const [contacts, setContacts] = useLocalStorage<Contact[]>(STORAGE_KEYS.CONTACTS, []);
  const [activeContactId, setActiveContactId] = useLocalStorage<string | null>(
    STORAGE_KEYS.ACTIVE_CONTACT_ID,
    null,
  );
  const [scriptCards, setScriptCards] = useLocalStorage<ScriptCard[]>(
    STORAGE_KEYS.SCRIPT_CARDS,
    () => DEFAULT_SCRIPT_CARDS.map((c) => ({ ...c })),
  );
  const [checkedScriptIds, setCheckedScriptIds] = useLocalStorage<string[]>(
    STORAGE_KEYS.CHECKED_SCRIPTS,
    [],
  );
  const [settings, setSettings] = useLocalStorage<AppSettings>(
    STORAGE_KEYS.SETTINGS,
    getInitialSettings,
  );
  const [mediaLinks, setMediaLinks] = useLocalStorage<SavedMediaLink[]>(
    STORAGE_KEYS.MEDIA_LINKS,
    () => DEFAULT_MEDIA_LINKS.map((m) => ({ ...m })),
  );
  const [activeMediaId, setActiveMediaId] = useLocalStorage<string | null>(
    STORAGE_KEYS.ACTIVE_MEDIA_ID,
    DEFAULT_MEDIA_LINKS[0]?.id ?? null,
  );
  const [birthdaySeen, setBirthdaySeen] = useLocalStorage<boolean>(
    STORAGE_KEYS.BIRTHDAY_SEEN,
    false,
  );

  const [activeView, setActiveView] = useState<AppView>('cockpit');
  const [listDrawerOpen, setListDrawerOpen] = useState(false);
  const [isCallInProgress, setIsCallInProgress] = useState(false);
  const [manualBirthdayOpen, setManualBirthdayOpen] = useState(false);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  // Dark / Light Mode auf <html> synchronisieren
  useEffect(() => {
    const root = document.documentElement;
    if (settings.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [settings.theme]);

  const notify = useCallback(
    (text: string, tone: ToastMessage['tone'] = 'neutral') => {
      const id = generateId('toast');
      setToast({ id, text, tone });
      window.setTimeout(() => {
        setToast((current) => (current?.id === id ? null : current));
      }, 2800);
    },
    [],
  );

  const updateSettings = useCallback(
    (patch: Partial<AppSettings>) => {
      setSettings((prev) => ({ ...prev, ...patch }));
    },
    [setSettings],
  );

  // Persistenter YouTube Player (läuft weiter beim Wechsel der Ansichten)
  const activeMedia = useMemo(
    () => mediaLinks.find((m) => m.id === activeMediaId) ?? mediaLinks[0] ?? null,
    [mediaLinks, activeMediaId],
  );

  const musicControls = useYouTubePlayer(
    activeMedia,
    settings.autoPauseMusic,
    settings.musicVolume,
  );

  // Aktiven Kontakt sicher auflösen
  const { activeContact, activeIndex } = useMemo(() => {
    if (contacts.length === 0) {
      return { activeContact: null, activeIndex: -1 };
    }
    const foundIdx = activeContactId
      ? contacts.findIndex((c) => c.id === activeContactId)
      : -1;
    if (foundIdx !== -1) {
      return { activeContact: contacts[foundIdx], activeIndex: foundIdx };
    }
    const firstOpenIdx = contacts.findIndex((c) => c.status === 'offen');
    const idx = firstOpenIdx !== -1 ? firstOpenIdx : 0;
    return { activeContact: contacts[idx], activeIndex: idx };
  }, [contacts, activeContactId]);

  // Synchronisiere activeContactId wenn Liste geladen oder gelöscht wurde
  useEffect(() => {
    if (activeContact && activeContact.id !== activeContactId) {
      setActiveContactId(activeContact.id);
    } else if (!activeContact && activeContactId !== null) {
      setActiveContactId(null);
    }
  }, [activeContact, activeContactId, setActiveContactId]);

  const openCount = useMemo(
    () => contacts.filter((c) => c.status === 'offen').length,
    [contacts],
  );

  const appointmentCount = useMemo(
    () => contacts.filter((c) => c.status === 'termin').length,
    [contacts],
  );

  const handleSelectContact = useCallback(
    (contactId: string) => {
      if (contactId !== activeContact?.id) {
        setCheckedScriptIds([]);
        setIsCallInProgress(false);
      }
      setActiveContactId(contactId);
      setActiveView('cockpit');
    },
    [activeContact?.id, setActiveContactId, setCheckedScriptIds],
  );

  const handleBrowseStep = useCallback(
    (direction: -1 | 1) => {
      if (contacts.length <= 1 || activeIndex === -1) return;
      const nextIdx = (activeIndex + direction + contacts.length) % contacts.length;
      setCheckedScriptIds([]);
      setIsCallInProgress(false);
      setActiveContactId(contacts[nextIdx].id);
    },
    [contacts, activeIndex, setActiveContactId, setCheckedScriptIds],
  );

  const handleUpdateContact = useCallback(
    (contactId: string, patch: Partial<Contact>) => {
      setContacts((prev) =>
        prev.map((c) => (c.id === contactId ? { ...c, ...patch } : c)),
      );
    },
    [setContacts],
  );

  const handleDeleteContact = useCallback(
    (contactId: string) => {
      setContacts((prev) => prev.filter((c) => c.id !== contactId));
      notify('Kontakt entfernt.', 'neutral');
    },
    [setContacts, notify],
  );

  // Auto-Pause beim Klick auf "Anrufen"
  const handleStartCall = useCallback(() => {
    setIsCallInProgress(true);
    const paused = musicControls.pauseForCall();
    if (paused) {
      notify('Musik wurde für den Anruf pausiert.', 'neutral');
    }
  }, [musicControls, notify]);

  // "Aufgelegt / Musik weiter"
  const handleEndCallResume = useCallback(() => {
    setIsCallInProgress(false);
    const resumed = musicControls.resumeAfterCall();
    if (resumed) {
      notify('Musik wird fortgesetzt.', 'success');
    }
  }, [musicControls, notify]);

  // Großer "Nächster Anruf"-Button: speichert Stand, setzt Skript zurück, setzt Musik fort & springt zum nächsten offenen Betrieb
  const handleNextCall = useCallback(() => {
    setIsCallInProgress(false);
    setCheckedScriptIds([]);
    const resumed = musicControls.resumeAfterCall();

    if (contacts.length === 0) return;

    // Suche den nächsten offenen Betrieb nach dem aktuellen Index (mit Wrap-Around)
    let nextOpen: Contact | undefined;
    for (let offset = 1; offset <= contacts.length; offset += 1) {
      const candidate = contacts[(activeIndex + offset) % contacts.length];
      if (candidate.status === 'offen' && candidate.id !== activeContact?.id) {
        nextOpen = candidate;
        break;
      }
    }

    if (nextOpen) {
      setActiveContactId(nextOpen.id);
      if (resumed) {
        notify(`Weiter zu ${nextOpen.betrieb} · Musik läuft weiter.`, 'success');
      }
    } else if (openCount === 0) {
      notify('Alle Kontakte sind bearbeitet!', 'success');
    } else {
      notify('Das ist aktuell der letzte offene Betrieb.', 'neutral');
    }
  }, [
    contacts,
    activeIndex,
    activeContact?.id,
    openCount,
    musicControls,
    setActiveContactId,
    setCheckedScriptIds,
    notify,
  ]);

  const handleCommitImportedContacts = useCallback(
    (drafts: ImportedContactDraft[], mode: 'append' | 'replace') => {
      const now = new Date().toISOString();
      const created: Contact[] = drafts.map((d) => ({
        id: generateId('contact'),
        betrieb: d.betrieb.trim() || 'Unbekannter Betrieb',
        ansprechpartner: d.ansprechpartner.trim(),
        telefonnummer: d.telefonnummer.trim(),
        notiz: d.notiz.trim(),
        status: 'offen',
        callNote: '',
        createdAt: now,
      }));

      if (mode === 'replace') {
        setContacts(created);
        setActiveContactId(created[0]?.id ?? null);
        setCheckedScriptIds([]);
        notify(`Liste ersetzt: ${created.length} Kontakte bereit.`, 'success');
      } else {
        setContacts((prev) => [...prev, ...created]);
        if (contacts.length === 0 && created[0]) {
          setActiveContactId(created[0].id);
        }
        notify(`${created.length} Kontakte zur Anrufliste hinzugefügt.`, 'success');
      }

      setActiveView('cockpit');
    },
    [contacts.length, setContacts, setActiveContactId, setCheckedScriptIds, notify],
  );

  const handleLoadDemoContacts = useCallback(() => {
    const demo = createDemoContacts();
    setContacts(demo);
    setActiveContactId(demo[0].id);
    setCheckedScriptIds([]);
    setBirthdaySeen(true);
    setManualBirthdayOpen(false);
    setActiveView('cockpit');
    notify('5 Beispiel-Kontakte geladen – viel Spaß beim Testen!', 'success');
  }, [setContacts, setActiveContactId, setCheckedScriptIds, setBirthdaySeen, notify]);

  const handleReopenFollowUps = useCallback(() => {
    let reopenedFirstId: string | null = null;
    setContacts((prev) =>
      prev.map((c) => {
        if (c.status === 'nicht_erreicht' || c.status === 'rueckruf') {
          if (!reopenedFirstId) reopenedFirstId = c.id;
          return { ...c, status: 'offen' };
        }
        return c;
      }),
    );
    if (reopenedFirstId) {
      setActiveContactId(reopenedFirstId);
      setCheckedScriptIds([]);
      notify('Rückrufe & „Nicht erreicht“ wieder auf Offen gesetzt.', 'success');
    }
  }, [setContacts, setActiveContactId, setCheckedScriptIds, notify]);

  const handleToggleScriptCheck = useCallback(
    (cardId: string) => {
      setCheckedScriptIds((prev) =>
        prev.includes(cardId) ? prev.filter((id) => id !== cardId) : [...prev, cardId],
      );
    },
    [setCheckedScriptIds],
  );

  const handleAddMedia = useCallback(
    (item: SavedMediaLink) => {
      setMediaLinks((prev) => [item, ...prev]);
      setActiveMediaId(item.id);
      notify(`„${item.title}“ gespeichert.`, 'success');
    },
    [setMediaLinks, setActiveMediaId, notify],
  );

  const handleRemoveMedia = useCallback(
    (id: string) => {
      setMediaLinks((prev) => {
        const next = prev.filter((m) => m.id !== id);
        if (activeMediaId === id) {
          setActiveMediaId(next[0]?.id ?? null);
        }
        return next;
      });
    },
    [activeMediaId, setMediaLinks, setActiveMediaId],
  );

  const showBirthdayModal =
    (BIRTHDAY_CONFIG.ENABLED && !birthdaySeen) || manualBirthdayOpen;

  const closeBirthdayModal = () => {
    setBirthdaySeen(true);
    setManualBirthdayOpen(false);
  };

  return (
    <div className="min-h-dvh pb-22 md:pb-10">
      <Header
        activeView={activeView}
        onChangeView={setActiveView}
        theme={settings.theme}
        onToggleTheme={() =>
          updateSettings({ theme: settings.theme === 'dark' ? 'light' : 'dark' })
        }
        openCount={openCount}
        appointmentCount={appointmentCount}
        musicPlaying={musicControls.isPlaying}
        musicAutoPaused={musicControls.wasAutoPaused}
        onToggleMusic={() => {
          if (musicControls.wasAutoPaused) {
            handleEndCallResume();
          } else {
            musicControls.togglePlay();
          }
        }}
      />

      <main className="mx-auto max-w-6xl px-4 pt-4 sm:px-6 sm:pt-5">
        {/*
          Persistenter YouTube-Player: Bleibt auf anderen Ansichten unsichtbar im DOM gemountet,
          damit laufende Musik beim Wechseln zwischen Cockpit, Import & Übersicht nie unterbrochen wird.
        */}
        <div
          className={
            activeView === 'cockpit'
              ? 'mb-4'
              : 'pointer-events-none h-0 overflow-hidden opacity-0'
          }
          aria-hidden={activeView !== 'cockpit'}
        >
          <MusicPlayer
            controls={musicControls}
            mediaLinks={mediaLinks}
            activeMediaId={activeMedia?.id ?? null}
            onSelectMedia={setActiveMediaId}
            onAddMedia={handleAddMedia}
            onRemoveMedia={handleRemoveMedia}
            autoPauseEnabled={settings.autoPauseMusic}
            onToggleAutoPause={() =>
              updateSettings({ autoPauseMusic: !settings.autoPauseMusic })
            }
            volume={settings.musicVolume}
            onVolumeChange={(vol) => updateSettings({ musicVolume: vol })}
            expanded={settings.musicExpanded}
            onToggleExpanded={() =>
              updateSettings({ musicExpanded: !settings.musicExpanded })
            }
            isCallInProgress={isCallInProgress}
            onEndCallResume={handleEndCallResume}
          />
        </div>

        {/* Aktive Ansicht */}
        {activeView === 'cockpit' && (
          <CallCockpit
            contacts={contacts}
            activeContact={activeContact}
            activeIndex={activeIndex}
            scriptCards={scriptCards}
            checkedScriptIds={checkedScriptIds}
            callerName={settings.callerName}
            isCallInProgress={isCallInProgress}
            musicAutoPaused={musicControls.wasAutoPaused}
            onStartCall={handleStartCall}
            onEndCallResume={handleEndCallResume}
            onUpdateContact={handleUpdateContact}
            onNextCall={handleNextCall}
            onBrowseStep={handleBrowseStep}
            onOpenListDrawer={() => setListDrawerOpen(true)}
            onToggleScriptCheck={handleToggleScriptCheck}
            onResetScriptChecks={() => setCheckedScriptIds([])}
            onUpdateScriptCards={setScriptCards}
            onGoToImport={() => setActiveView('import')}
            onGoToOverview={() => setActiveView('overview')}
            onLoadDemo={handleLoadDemoContacts}
            onReopenFollowUps={handleReopenFollowUps}
            onNotify={notify}
          />
        )}

        {activeView === 'import' && (
          <ImportView
            existingContacts={contacts}
            geminiApiKey={settings.geminiApiKey}
            geminiModel={settings.geminiModel}
            onCommitContacts={handleCommitImportedContacts}
            onOpenSettings={() => setActiveView('settings')}
            onLoadDemo={handleLoadDemoContacts}
            onNotify={notify}
          />
        )}

        {activeView === 'overview' && (
          <OverviewView
            contacts={contacts}
            onJumpToContact={handleSelectContact}
            onDeleteContact={handleDeleteContact}
            onNotify={notify}
          />
        )}

        {activeView === 'settings' && (
          <SettingsView
            settings={settings}
            contacts={contacts}
            scriptCards={scriptCards}
            mediaLinks={mediaLinks}
            onUpdateSettings={updateSettings}
            onClearContacts={() => {
              setContacts([]);
              setActiveContactId(null);
              setCheckedScriptIds([]);
            }}
            onImportBackup={(data) => {
              if (data.contacts) {
                setContacts(data.contacts);
                setActiveContactId(data.contacts[0]?.id ?? null);
              }
              if (data.scriptCards) setScriptCards(data.scriptCards);
              if (data.mediaLinks) {
                setMediaLinks(data.mediaLinks);
                setActiveMediaId(data.mediaLinks[0]?.id ?? null);
              }
            }}
            onShowBirthdayModal={() => setManualBirthdayOpen(true)}
            onNotify={notify}
          />
        )}
      </main>

      {/* Gesamtliste-Drawer */}
      <ContactListDrawer
        isOpen={listDrawerOpen}
        contacts={contacts}
        activeContactId={activeContact?.id ?? null}
        onClose={() => setListDrawerOpen(false)}
        onSelectContact={handleSelectContact}
        onDeleteContact={handleDeleteContact}
        onGoToImport={() => setActiveView('import')}
      />

      {/* Dezentes Geburtstags-Willkommens-Modal */}
      <BirthdayModal
        isOpen={showBirthdayModal}
        hasContacts={contacts.length > 0}
        onClose={closeBirthdayModal}
        onStartDemo={handleLoadDemoContacts}
        onGoToImport={() => {
          closeBirthdayModal();
          setActiveView('import');
        }}
      />

      {/* Ruhiger Status-Toast */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="animate-fade-in fixed right-4 bottom-20 z-50 max-w-sm md:bottom-5"
        >
          <div
            className={`rounded-xl border px-4 py-2.5 text-sm font-medium shadow-lg backdrop-blur-md ${
              toast.tone === 'success'
                ? 'border-emerald-300 bg-emerald-950/92 text-emerald-50 dark:border-emerald-700 dark:bg-emerald-950/95'
                : toast.tone === 'warning'
                  ? 'border-amber-300 bg-amber-950/92 text-amber-50 dark:border-amber-700'
                  : toast.tone === 'error'
                    ? 'border-rose-300 bg-rose-950/92 text-rose-50 dark:border-rose-700'
                    : 'border-stone-700 bg-stone-900/92 text-stone-50 dark:border-zinc-700 dark:bg-zinc-900/95'
            }`}
          >
            {toast.text}
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
