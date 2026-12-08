export interface ParsedYouTubeMedia {
  videoId?: string;
  playlistId?: string;
  canonicalUrl: string;
  defaultTitle: string;
}

const VIDEO_ID_RE = /^[a-zA-Z0-9_-]{11}$/;
const PLAYLIST_ID_RE = /^[a-zA-Z0-9_-]{10,}$/;

/**
 * Parst YouTube- und YouTube-Music-Links (Videos, Playlists, Shorts, Live, youtu.be).
 */
export function parseYouTubeInput(input: string): ParsedYouTubeMedia | null {
  const raw = input.trim();
  if (!raw) return null;

  // Direkte Video-ID
  if (VIDEO_ID_RE.test(raw)) {
    return {
      videoId: raw,
      canonicalUrl: `https://www.youtube.com/watch?v=${raw}`,
      defaultTitle: `YouTube Video (${raw.slice(0, 6)}…)`,
    };
  }

  // Direkte Playlist-ID (z. B. PL..., OLAK..., RD...)
  if (/^(?:PL|OLAK|RD|UU|LL)[a-zA-Z0-9_-]{8,}$/.test(raw)) {
    return {
      playlistId: raw,
      canonicalUrl: `https://www.youtube.com/playlist?list=${raw}`,
      defaultTitle: 'YouTube Playlist',
    };
  }

  let url: URL;
  try {
    const normalized = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
    url = new URL(normalized);
  } catch {
    return null;
  }

  const host = url.hostname.replace(/^www\./, '').toLowerCase();
  const isYouTubeHost =
    host === 'youtube.com' ||
    host === 'm.youtube.com' ||
    host === 'music.youtube.com' ||
    host === 'youtube-nocookie.com' ||
    host === 'youtu.be';

  if (!isYouTubeHost) return null;

  const isMusic = host === 'music.youtube.com';
  const listParam = url.searchParams.get('list') ?? undefined;
  const playlistId = listParam && PLAYLIST_ID_RE.test(listParam) ? listParam : undefined;

  let videoId: string | undefined;

  if (host === 'youtu.be') {
    const seg = url.pathname.split('/').filter(Boolean)[0];
    if (seg && VIDEO_ID_RE.test(seg)) videoId = seg;
  } else {
    const vParam = url.searchParams.get('v');
    if (vParam && VIDEO_ID_RE.test(vParam)) {
      videoId = vParam;
    } else {
      const segments = url.pathname.split('/').filter(Boolean);
      if (
        segments.length >= 2 &&
        ['embed', 'shorts', 'live', 'v'].includes(segments[0]) &&
        VIDEO_ID_RE.test(segments[1])
      ) {
        videoId = segments[1];
      }
    }
  }

  if (!videoId && !playlistId) return null;

  const baseHost = isMusic ? 'https://music.youtube.com' : 'https://www.youtube.com';
  const canonicalUrl = videoId
    ? `${baseHost}/watch?v=${videoId}${playlistId ? `&list=${playlistId}` : ''}`
    : `${baseHost}/playlist?list=${playlistId}`;

  const defaultTitle = playlistId
    ? isMusic
      ? 'YouTube Music Playlist'
      : 'YouTube Playlist'
    : isMusic
      ? 'YouTube Music Track'
      : 'YouTube Video';

  return {
    videoId,
    playlistId,
    canonicalUrl,
    defaultTitle,
  };
}

// Minimalistische TypeScript-Deklarationen für die YouTube IFrame API
export interface YTPlayerInstance {
  playVideo: () => void;
  pauseVideo: () => void;
  stopVideo: () => void;
  nextVideo: () => void;
  previousVideo: () => void;
  setVolume: (volume: number) => void;
  getVolume: () => number;
  mute: () => void;
  unMute: () => void;
  isMuted: () => boolean;
  getPlayerState: () => number;
  getVideoData?: () => { title?: string; author?: string; video_id?: string };
  cueVideoById: (videoId: string) => void;
  loadVideoById: (videoId: string) => void;
  cuePlaylist: (options: { list: string; listType: 'playlist'; index?: number }) => void;
  loadPlaylist: (options: { list: string; listType: 'playlist'; index?: number }) => void;
  destroy: () => void;
}

export interface YTNamespace {
  Player: new (
    element: HTMLElement | string,
    options: {
      height?: string | number;
      width?: string | number;
      videoId?: string;
      playerVars?: Record<string, string | number>;
      events?: {
        onReady?: (event: { target: YTPlayerInstance }) => void;
        onStateChange?: (event: { data: number; target: YTPlayerInstance }) => void;
        onError?: (event: { data: number }) => void;
      };
    },
  ) => YTPlayerInstance;
  PlayerState: {
    UNSTARTED: -1;
    ENDED: 0;
    PLAYING: 1;
    PAUSED: 2;
    BUFFERING: 3;
    CUED: 5;
  };
}

declare global {
  interface Window {
    YT?: YTNamespace;
    onYouTubeIframeAPIReady?: () => void;
  }
}

let ytApiPromise: Promise<YTNamespace> | null = null;

export function loadYouTubeIframeApi(): Promise<YTNamespace> {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('YouTube API ist nur im Browser verfügbar.'));
  }

  if (window.YT?.Player) {
    return Promise.resolve(window.YT);
  }

  if (ytApiPromise) return ytApiPromise;

  ytApiPromise = new Promise<YTNamespace>((resolve, reject) => {
    const previousCallback = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      previousCallback?.();
      if (window.YT?.Player) {
        resolve(window.YT);
      } else {
        reject(new Error('YouTube IFrame API konnte nicht initialisiert werden.'));
      }
    };

    const existingScript = document.querySelector<HTMLScriptElement>(
      'script[src="https://www.youtube.com/iframe_api"]',
    );
    if (!existingScript) {
      const script = document.createElement('script');
      script.src = 'https://www.youtube.com/iframe_api';
      script.async = true;
      script.onerror = () => {
        ytApiPromise = null;
        reject(new Error('YouTube IFrame API konnte nicht geladen werden (Offline oder blockiert).'));
      };
      document.head.appendChild(script);
    }
  });

  return ytApiPromise;
}

export function getYouTubeErrorMessage(code: number): string {
  switch (code) {
    case 2:
      return 'Ungültige YouTube-Video- oder Playlist-ID.';
    case 5:
      return 'HTML5-Wiedergabefehler im Browser.';
    case 100:
      return 'Video wurde nicht gefunden oder ist privat.';
    case 101:
    case 150:
      return 'Dieses Video erlaubt keine Einbettung durch den Rechteinhaber. Bitte wähle einen anderen Link.';
    default:
      return 'YouTube-Wiedergabe fehlgeschlagen. Bitte anderen Link versuchen.';
  }
}
