import {
  BarChart3,
  Headphones,
  Moon,
  Pause,
  Phone,
  Play,
  Settings,
  Sun,
  Upload,
} from 'lucide-react';
import type { AppView } from '../types';

interface HeaderProps {
  activeView: AppView;
  onChangeView: (view: AppView) => void;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  openCount: number;
  appointmentCount: number;
  musicPlaying: boolean;
  musicAutoPaused: boolean;
  onToggleMusic: () => void;
}

const NAV_ITEMS: Array<{ id: AppView; label: string; icon: typeof Phone }> = [
  { id: 'cockpit', label: 'Cockpit', icon: Phone },
  { id: 'import', label: 'Import', icon: Upload },
  { id: 'overview', label: 'Übersicht', icon: BarChart3 },
  { id: 'settings', label: 'Einstellungen', icon: Settings },
];

export function Header({
  activeView,
  onChangeView,
  theme,
  onToggleTheme,
  openCount,
  appointmentCount,
  musicPlaying,
  musicAutoPaused,
  onToggleMusic,
}: HeaderProps) {
  return (
    <>
      <header className="sticky top-0 z-30 border-b border-stone-200/80 bg-[#f6f5f0]/90 backdrop-blur-md dark:border-zinc-800/80 dark:bg-[#111214]/90">
        <div className="mx-auto flex h-15 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
          {/* Brand */}
          <button
            id="nav-brand-home"
            type="button"
            onClick={() => onChangeView('cockpit')}
            className="flex items-center gap-2.5 rounded-lg py-1 text-left transition-opacity hover:opacity-85"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-800 text-white shadow-xs dark:bg-emerald-700">
              <Phone className="h-4 w-4" strokeWidth={2.2} />
            </span>
            <div className="leading-tight">
              <span className="block text-[15px] font-semibold tracking-tight text-stone-900 dark:text-zinc-100">
                Call-Cockpit
              </span>
              <span className="hidden text-[11px] text-stone-500 sm:block dark:text-zinc-400">
                Persönlicher Akquise-Assistent
              </span>
            </div>
          </button>

          {/* Desktop Navigation */}
          <nav
            aria-label="Hauptnavigation"
            className="hidden items-center gap-1 rounded-xl border border-stone-200/90 bg-white/75 p-1 md:flex dark:border-zinc-800 dark:bg-zinc-900/75"
          >
            {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
              const isActive = activeView === id;
              const badge =
                id === 'cockpit' && openCount > 0
                  ? openCount
                  : id === 'overview' && appointmentCount > 0
                    ? appointmentCount
                    : null;

              return (
                <button
                  key={id}
                  id={`nav-desktop-${id}`}
                  type="button"
                  onClick={() => onChangeView(id)}
                  className={`flex items-center gap-2 rounded-lg px-3.5 py-1.5 text-sm font-medium transition-all ${
                    isActive
                      ? 'bg-stone-900 text-white shadow-xs dark:bg-zinc-100 dark:text-zinc-950'
                      : 'text-stone-600 hover:bg-stone-100 hover:text-stone-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  <span>{label}</span>
                  {badge !== null && (
                    <span
                      className={`rounded-full px-1.5 py-0.2 font-mono text-[11px] font-medium tabular-nums ${
                        isActive
                          ? 'bg-white/20 text-white dark:bg-zinc-900/20 dark:text-zinc-900'
                          : id === 'overview'
                            ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                            : 'bg-stone-200/80 text-stone-700 dark:bg-zinc-800 dark:text-zinc-300'
                      }`}
                    >
                      {badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Right Utility Controls */}
          <div className="flex items-center gap-2">
            {(musicPlaying || musicAutoPaused) && (
              <button
                id="header-music-quick-toggle"
                type="button"
                onClick={onToggleMusic}
                title={musicPlaying ? 'Musik pausieren' : 'Musik fortsetzen'}
                className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                  musicAutoPaused
                    ? 'border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-800/70 dark:bg-amber-950/50 dark:text-amber-300'
                    : 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-800/60 dark:bg-emerald-950/50 dark:text-emerald-300'
                }`}
              >
                <Headphones className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">
                  {musicAutoPaused ? 'Auto-Pausiert' : 'Läuft'}
                </span>
                {musicPlaying ? (
                  <Pause className="h-3 w-3" />
                ) : (
                  <Play className="h-3 w-3" />
                )}
              </button>
            )}

            <button
              id="theme-toggle-btn"
              type="button"
              onClick={onToggleTheme}
              aria-label={theme === 'dark' ? 'Zum Light-Mode wechseln' : 'Zum Dark-Mode wechseln'}
              title={theme === 'dark' ? 'Light-Mode aktivieren' : 'Dark-Mode aktivieren'}
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-stone-200/90 bg-white text-stone-700 transition-colors hover:bg-stone-100 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800"
            >
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Bottom Tab Bar */}
      <nav
        aria-label="Mobile Navigation"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-stone-200/90 bg-[#f6f5f0]/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md md:hidden dark:border-zinc-800 dark:bg-[#111214]/95"
      >
        <div className="grid grid-cols-4 gap-1 px-2 py-1.5">
          {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
            const isActive = activeView === id;
            const badge =
              id === 'overview' && appointmentCount > 0
                ? appointmentCount
                : id === 'cockpit' && openCount > 0
                  ? openCount
                  : null;

            return (
              <button
                key={id}
                id={`nav-mobile-${id}`}
                type="button"
                onClick={() => onChangeView(id)}
                className={`relative flex flex-col items-center justify-center gap-0.5 rounded-xl py-2 text-[11px] font-medium transition-colors ${
                  isActive
                    ? 'bg-stone-900 text-white dark:bg-zinc-100 dark:text-zinc-950'
                    : 'text-stone-600 hover:bg-stone-200/60 dark:text-zinc-400 dark:hover:bg-zinc-800/70'
                }`}
              >
                <div className="relative">
                  <Icon className="h-4 w-4" />
                  {badge !== null && (
                    <span
                      className={`absolute -top-1.5 -right-3 rounded-full px-1 font-mono text-[9px] font-semibold tabular-nums ${
                        isActive
                          ? 'bg-emerald-500 text-white'
                          : 'bg-stone-300 text-stone-800 dark:bg-zinc-700 dark:text-zinc-200'
                      }`}
                    >
                      {badge > 99 ? '99+' : badge}
                    </span>
                  )}
                </div>
                <span>{label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </>
  );
}
