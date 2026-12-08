import {
  AlertCircle,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Music2,
  Pause,
  Play,
  Plus,
  SkipBack,
  SkipForward,
  Trash2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useState } from 'react';
import type { YouTubePlayerControls } from '../hooks/useYouTubePlayer';
import type { SavedMediaLink } from '../types';
import { generateId } from '../utils/storage';
import { parseYouTubeInput } from '../utils/youtube';

interface MusicPlayerProps {
  controls: YouTubePlayerControls;
  mediaLinks: SavedMediaLink[];
  activeMediaId: string | null;
  onSelectMedia: (id: string) => void;
  onAddMedia: (media: SavedMediaLink) => void;
  onRemoveMedia: (id: string) => void;
  autoPauseEnabled: boolean;
  onToggleAutoPause: () => void;
  volume: number;
  onVolumeChange: (volume: number) => void;
  expanded: boolean;
  onToggleExpanded: () => void;
  isCallInProgress: boolean;
  onEndCallResume: () => void;
}

export function MusicPlayer({
  controls,
  mediaLinks,
  activeMediaId,
  onSelectMedia,
  onAddMedia,
  onRemoveMedia,
  autoPauseEnabled,
  onToggleAutoPause,
  volume,
  onVolumeChange,
  expanded,
  onToggleExpanded,
  isCallInProgress,
  onEndCallResume,
}: MusicPlayerProps) {
  const [urlInput, setUrlInput] = useState('');
  const [titleInput, setTitleInput] = useState('');
  const [inputError, setInputError] = useState<string | null>(null);

  const activeMedia =
    mediaLinks.find((m) => m.id === activeMediaId) ?? mediaLinks[0] ?? null;

  const hasPlaylist = Boolean(activeMedia?.playlistId);

  const handleAddLink = (event: React.FormEvent) => {
    event.preventDefault();
    setInputError(null);

    const parsed = parseYouTubeInput(urlInput);
    if (!parsed) {
      setInputError(
        'Bitte einen gültigen YouTube- oder YouTube-Music-Link (Video oder Playlist) einfügen.',
      );
      return;
    }

    const newItem: SavedMediaLink = {
      id: generateId('media'),
      title: titleInput.trim() || parsed.defaultTitle,
      url: parsed.canonicalUrl,
      videoId: parsed.videoId,
      playlistId: parsed.playlistId,
    };

    onAddMedia(newItem);
    setUrlInput('');
    setTitleInput('');
  };

  return (
    <section
      aria-label="YouTube Musik-Player"
      className="surface-card overflow-hidden rounded-2xl transition-all"
    >
      {/* Kompakte Steuerleiste (immer sichtbar) */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 px-3.5 py-2.5 sm:px-4">
        <div className="flex min-w-0 flex-1 items-center gap-2.5">
          {/* Play/Pause */}
          <button
            id="music-play-pause-btn"
            type="button"
            disabled={!activeMedia}
            onClick={controls.togglePlay}
            aria-label={controls.isPlaying ? 'Wiedergabe pausieren' : 'Wiedergabe starten'}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-stone-900 text-white transition-colors hover:bg-stone-800 disabled:cursor-not-allowed disabled:opacity-40 dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-white"
          >
            {controls.isPlaying ? (
              <Pause className="h-4 w-4" />
            ) : (
              <Play className="ml-0.5 h-4 w-4" />
            )}
          </button>

          {hasPlaylist && (
            <div className="hidden items-center gap-0.5 sm:flex">
              <button
                id="music-prev-btn"
                type="button"
                onClick={controls.previousTrack}
                aria-label="Vorheriger Titel"
                className="flex h-8 w-8 items-center justify-center rounded-lg text-stone-500 transition-colors hover:bg-stone-100 hover:text-stone-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
              >
                <SkipBack className="h-3.5 w-3.5" />
              </button>
              <button
                id="music-next-btn"
                type="button"
                onClick={controls.nextTrack}
                aria-label="Nächster Titel"
                className="flex h-8 w-8 items-center justify-center rounded-lg text-stone-500 transition-colors hover:bg-stone-100 hover:text-stone-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
              >
                <SkipForward className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          {/* Track-Info */}
          <button
            type="button"
            onClick={onToggleExpanded}
            className="min-w-0 flex-1 text-left"
          >
            <div className="flex items-center gap-1.5">
              <Music2 className="h-3.5 w-3.5 shrink-0 text-stone-400 dark:text-zinc-500" />
              <p className="truncate text-sm font-medium text-stone-900 dark:text-zinc-100">
                {activeMedia
                  ? controls.nowPlayingTitle || activeMedia.title
                  : 'Kein YouTube-Link gespeichert'}
              </p>
            </div>
            <p className="truncate text-xs text-stone-500 dark:text-zinc-400">
              {controls.wasAutoPaused
                ? 'Für den Anruf pausiert – klicke „Musik weiter“ nach dem Auflegen'
                : controls.isPlaying
                  ? 'Spielt über YouTube'
                  : controls.isBuffering
                    ? 'Lädt Stream…'
                    : activeMedia
                      ? 'Bereit · YouTube / YouTube Music'
                      : 'Aufklappen, um Video- oder Playlist-Link einzufügen'}
            </p>
          </button>
        </div>

        {/* Rechte Seite: Auto-Resume, Auto-Pause Schalter, Aufklappen */}
        <div className="flex items-center gap-2">
          {(isCallInProgress || controls.wasAutoPaused) && (
            <button
              id="music-hangup-resume-btn"
              type="button"
              onClick={onEndCallResume}
              className="flex items-center gap-1.5 rounded-xl bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-emerald-800 dark:bg-emerald-600 dark:hover:bg-emerald-500"
            >
              <Play className="h-3.5 w-3.5" />
              <span>Aufgelegt / Musik weiter</span>
            </button>
          )}

          {/* Auto-Pause Schalter */}
          <button
            id="music-autopause-toggle"
            type="button"
            role="switch"
            aria-checked={autoPauseEnabled}
            onClick={onToggleAutoPause}
            title="Pausiert Musik automatisch beim Klick auf Anrufen und setzt sie danach fort"
            className="flex items-center gap-2 rounded-xl border border-stone-200/90 bg-stone-50/80 px-2.5 py-1.5 text-xs font-medium text-stone-700 transition-colors hover:bg-stone-100 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800"
          >
            <span className="hidden sm:inline">Auto-Pause</span>
            <span
              className={`relative inline-flex h-4 w-7 items-center rounded-full transition-colors ${
                autoPauseEnabled
                  ? 'bg-emerald-600 dark:bg-emerald-500'
                  : 'bg-stone-300 dark:bg-zinc-700'
              }`}
            >
              <span
                className={`inline-block h-3 w-3 transform rounded-full bg-white shadow-xs transition-transform ${
                  autoPauseEnabled ? 'translate-x-3.5' : 'translate-x-0.5'
                }`}
              />
            </span>
          </button>

          {/* Auf-/Zuklappen */}
          <button
            id="music-expand-toggle"
            type="button"
            onClick={onToggleExpanded}
            aria-expanded={expanded}
            aria-label={expanded ? 'Musik-Player zuklappen' : 'Musik-Player aufklappen'}
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-stone-200/90 text-stone-600 transition-colors hover:bg-stone-100 dark:border-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-800"
          >
            {expanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/*
        WICHTIG: Der YouTube IFrame-Container bleibt immer im DOM gemountet,
        damit die Musik beim Zuklappen oder Wechseln der Ansicht niemals abbricht.
      */}
      <div
        className={`transition-all duration-200 ${
          expanded
            ? 'border-t border-stone-200/80 px-4 py-4 dark:border-zinc-800/80'
            : 'pointer-events-none h-0 overflow-hidden opacity-0'
        }`}
        aria-hidden={!expanded}
      >
        <div className="grid gap-4 lg:grid-cols-12">
          {/* YouTube Embed */}
          <div className="lg:col-span-5">
            <div className="relative aspect-video w-full overflow-hidden rounded-xl border border-stone-200 bg-stone-950 dark:border-zinc-800">
              <div ref={controls.containerRef} className="h-full w-full" />
              {!activeMedia && (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 p-4 text-center text-stone-400">
                  <Music2 className="h-7 w-7 opacity-60" />
                  <p className="text-xs">
                    Füge rechts einen YouTube- oder YouTube-Music-Link hinzu.
                  </p>
                </div>
              )}
            </div>

            {/* Lautstärke + Fehler */}
            <div className="mt-3 flex items-center gap-2.5">
              <button
                id="music-mute-btn"
                type="button"
                onClick={controls.toggleMute}
                aria-label={controls.isMuted ? 'Ton einschalten' : 'Stummschalten'}
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-stone-600 transition-colors hover:bg-stone-100 dark:text-zinc-400 dark:hover:bg-zinc-800"
              >
                {controls.isMuted || volume === 0 ? (
                  <VolumeX className="h-4 w-4" />
                ) : (
                  <Volume2 className="h-4 w-4" />
                )}
              </button>
              <input
                id="music-volume-slider"
                type="range"
                min={0}
                max={100}
                value={controls.isMuted ? 0 : volume}
                onChange={(e) => {
                  const next = Number(e.target.value);
                  onVolumeChange(next);
                  controls.setVolume(next);
                }}
                aria-label="Lautstärke"
                className="h-1.5 flex-1 accent-emerald-700 dark:accent-emerald-500"
              />
              <span className="w-9 text-right font-mono text-xs text-stone-500 tabular-nums dark:text-zinc-400">
                {controls.isMuted ? 0 : volume}%
              </span>
            </div>

            {controls.error && (
              <div className="mt-2.5 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300">
                <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <span>{controls.error}</span>
              </div>
            )}
          </div>

          {/* Link hinzufügen + Gespeicherte Playlists/Tracks */}
          <div className="flex flex-col justify-between gap-4 lg:col-span-7">
            <form onSubmit={handleAddLink} className="space-y-2.5">
              <div className="flex items-center justify-between">
                <label
                  htmlFor="youtube-link-input"
                  className="text-xs font-semibold tracking-wider text-stone-500 uppercase dark:text-zinc-400"
                >
                  YouTube / YouTube Music Link speichern
                </label>
                <span className="text-[11px] text-stone-400 dark:text-zinc-500">
                  Videos & Playlists
                </span>
              </div>

              <div className="grid gap-2 sm:grid-cols-12">
                <input
                  id="youtube-link-input"
                  type="text"
                  value={urlInput}
                  onChange={(e) => {
                    setUrlInput(e.target.value);
                    if (inputError) setInputError(null);
                  }}
                  placeholder="https://music.youtube.com/watch?v=... oder Playlist-Link"
                  className="rounded-xl border border-stone-200 bg-stone-50 px-3 py-2 text-sm text-stone-900 placeholder:text-stone-400 focus:border-emerald-700 focus:bg-white focus:outline-none sm:col-span-7 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500 dark:focus:border-emerald-500 dark:focus:bg-zinc-950"
                />
                <input
                  id="youtube-title-input"
                  type="text"
                  value={titleInput}
                  onChange={(e) => setTitleInput(e.target.value)}
                  placeholder="Bezeichnung (optional)"
                  className="rounded-xl border border-stone-200 bg-stone-50 px-3 py-2 text-sm text-stone-900 placeholder:text-stone-400 focus:border-emerald-700 focus:bg-white focus:outline-none sm:col-span-3 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500 dark:focus:border-emerald-500 dark:focus:bg-zinc-950"
                />
                <button
                  id="youtube-add-btn"
                  type="submit"
                  className="flex items-center justify-center gap-1.5 rounded-xl bg-stone-900 px-3.5 py-2 text-sm font-medium text-white transition-colors hover:bg-stone-800 sm:col-span-2 dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-white"
                >
                  <Plus className="h-4 w-4" />
                  <span>Speichern</span>
                </button>
              </div>

              {inputError && (
                <p className="text-xs text-rose-600 dark:text-rose-400">{inputError}</p>
              )}
            </form>

            {/* Gespeicherte Links */}
            <div>
              <p className="mb-2 text-xs font-semibold tracking-wider text-stone-500 uppercase dark:text-zinc-400">
                Gespeicherte Links ({mediaLinks.length})
              </p>
              {mediaLinks.length === 0 ? (
                <p className="rounded-xl border border-dashed border-stone-300 px-3.5 py-3 text-xs text-stone-500 dark:border-zinc-700 dark:text-zinc-400">
                  Noch keine Links hinterlegt. Füge oben beliebige YouTube- oder YouTube-Music-URLs ein.
                </p>
              ) : (
                <ul className="max-h-36 space-y-1.5 overflow-y-auto pr-1">
                  {mediaLinks.map((item) => {
                    const selected = activeMedia?.id === item.id;
                    return (
                      <li
                        key={item.id}
                        className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-sm transition-colors ${
                          selected
                            ? 'border-emerald-300 bg-emerald-50/70 text-emerald-950 dark:border-emerald-800/80 dark:bg-emerald-950/40 dark:text-emerald-100'
                            : 'border-stone-200/80 bg-white text-stone-700 hover:bg-stone-50 dark:border-zinc-800 dark:bg-zinc-900/60 dark:text-zinc-300 dark:hover:bg-zinc-800/70'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => onSelectMedia(item.id)}
                          className="flex min-w-0 flex-1 items-center gap-2 text-left"
                        >
                          <Play
                            className={`h-3.5 w-3.5 shrink-0 ${
                              selected
                                ? 'text-emerald-700 dark:text-emerald-400'
                                : 'text-stone-400 dark:text-zinc-500'
                            }`}
                          />
                          <span className="truncate font-medium">{item.title}</span>
                          {item.playlistId && (
                            <span className="shrink-0 rounded-md bg-stone-200/80 px-1.5 py-0.5 text-[10px] font-medium text-stone-600 dark:bg-zinc-800 dark:text-zinc-400">
                              Playlist
                            </span>
                          )}
                        </button>
                        <div className="flex shrink-0 items-center gap-1">
                          <a
                            href={item.url}
                            target="_blank"
                            rel="noreferrer"
                            title="Auf YouTube öffnen"
                            className="flex h-7 w-7 items-center justify-center rounded-lg text-stone-400 transition-colors hover:bg-stone-200/60 hover:text-stone-700 dark:text-zinc-500 dark:hover:bg-zinc-700 dark:hover:text-zinc-200"
                          >
                            <ExternalLink className="h-3.5 w-3.5" />
                          </a>
                          <button
                            type="button"
                            onClick={() => onRemoveMedia(item.id)}
                            aria-label={`${item.title} entfernen`}
                            className="flex h-7 w-7 items-center justify-center rounded-lg text-stone-400 transition-colors hover:bg-rose-100 hover:text-rose-700 dark:text-zinc-500 dark:hover:bg-rose-950/60 dark:hover:text-rose-400"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
