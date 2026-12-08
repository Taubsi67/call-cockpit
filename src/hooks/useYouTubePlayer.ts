import { useCallback, useEffect, useRef, useState } from 'react';
import type { SavedMediaLink } from '../types';
import {
  getYouTubeErrorMessage,
  loadYouTubeIframeApi,
  type YTPlayerInstance,
} from '../utils/youtube';

export interface YouTubePlayerControls {
  containerRef: React.RefObject<HTMLDivElement | null>;
  isReady: boolean;
  isPlaying: boolean;
  isBuffering: boolean;
  isMuted: boolean;
  wasAutoPaused: boolean;
  nowPlayingTitle: string;
  error: string | null;
  play: () => void;
  pause: () => void;
  togglePlay: () => void;
  nextTrack: () => void;
  previousTrack: () => void;
  toggleMute: () => void;
  setVolume: (vol: number) => void;
  pauseForCall: () => boolean;
  resumeAfterCall: () => boolean;
  clearAutoPauseFlag: () => void;
}

export function useYouTubePlayer(
  activeMedia: SavedMediaLink | null,
  autoPauseEnabled: boolean,
  volume: number,
): YouTubePlayerControls {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const playerRef = useRef<YTPlayerInstance | null>(null);
  const loadedMediaKeyRef = useRef<string | null>(null);
  const isPlayingRef = useRef(false);
  const isBufferingRef = useRef(false);
  const wasAutoPausedRef = useRef(false);
  const autoPauseEnabledRef = useRef(autoPauseEnabled);
  const volumeRef = useRef(volume);

  const [isReady, setIsReady] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isBuffering, setIsBuffering] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [wasAutoPaused, setWasAutoPaused] = useState(false);
  const [nowPlayingTitle, setNowPlayingTitle] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    autoPauseEnabledRef.current = autoPauseEnabled;
  }, [autoPauseEnabled]);

  useEffect(() => {
    volumeRef.current = volume;
    if (playerRef.current && isReady) {
      try {
        playerRef.current.setVolume(volume);
      } catch {
        // Player evtl. noch nicht bereit
      }
    }
  }, [volume, isReady]);

  const mediaKey = activeMedia
    ? `${activeMedia.videoId ?? ''}|${activeMedia.playlistId ?? ''}`
    : null;

  // Einmalige Initialisierung oder Wechsel des Mediums
  useEffect(() => {
    if (!activeMedia || !mediaKey) {
      if (playerRef.current) {
        try {
          playerRef.current.pauseVideo();
        } catch {
          // ignore
        }
      }
      loadedMediaKeyRef.current = null;
      return;
    }

    let cancelled = false;

    const loadIntoExistingPlayer = (player: YTPlayerInstance) => {
      if (loadedMediaKeyRef.current === mediaKey) return;
      const shouldContinue = isPlayingRef.current;
      loadedMediaKeyRef.current = mediaKey;
      setError(null);
      setNowPlayingTitle(activeMedia.title);
      try {
        if (activeMedia.playlistId) {
          if (shouldContinue) {
            player.loadPlaylist({ list: activeMedia.playlistId, listType: 'playlist', index: 0 });
          } else {
            player.cuePlaylist({ list: activeMedia.playlistId, listType: 'playlist', index: 0 });
          }
        } else if (activeMedia.videoId) {
          if (shouldContinue) {
            player.loadVideoById(activeMedia.videoId);
          } else {
            player.cueVideoById(activeMedia.videoId);
          }
        }
      } catch {
        setError('Medium konnte nicht in den Player geladen werden.');
      }
    };

    if (playerRef.current && isReady) {
      loadIntoExistingPlayer(playerRef.current);
      return;
    }

    if (playerRef.current) {
      return;
    }

    loadYouTubeIframeApi()
      .then((YT) => {
        if (cancelled || !containerRef.current || playerRef.current) return;

        // Erstelle inneren Mount-Knoten, den YouTube durch das <iframe> ersetzen darf
        containerRef.current.innerHTML = '';
        const mountEl = document.createElement('div');
        containerRef.current.appendChild(mountEl);

        const playerVars: Record<string, string | number> = {
          autoplay: 0,
          controls: 1,
          modestbranding: 1,
          rel: 0,
          playsinline: 1,
          enablejsapi: 1,
          origin: window.location.origin,
        };

        if (activeMedia.playlistId) {
          playerVars.listType = 'playlist';
          playerVars.list = activeMedia.playlistId;
        }

        loadedMediaKeyRef.current = mediaKey;
        setNowPlayingTitle(activeMedia.title);

        const player = new YT.Player(mountEl, {
          width: '100%',
          height: '100%',
          videoId: activeMedia.videoId,
          playerVars,
          events: {
            onReady: (event) => {
              if (cancelled) return;
              setIsReady(true);
              setError(null);
              try {
                event.target.setVolume(volumeRef.current);
                const info = event.target.getVideoData?.();
                if (info?.title) {
                  setNowPlayingTitle(info.title);
                }
              } catch {
                // ignore
              }
            },
            onStateChange: (event) => {
              if (cancelled) return;
              const state = event.data;
              const playing = state === YT.PlayerState.PLAYING;
              const buffering = state === YT.PlayerState.BUFFERING;

              isPlayingRef.current = playing;
              isBufferingRef.current = buffering;
              setIsPlaying(playing);
              setIsBuffering(buffering);

              if (playing) {
                setError(null);
                // Falls der Nutzer manuell wieder startet, Auto-Pause-Flag aufräumen
                if (wasAutoPausedRef.current) {
                  wasAutoPausedRef.current = false;
                  setWasAutoPaused(false);
                }
              }

              try {
                const info = event.target.getVideoData?.();
                if (info?.title) {
                  setNowPlayingTitle(info.title);
                }
              } catch {
                // ignore
              }
            },
            onError: (event) => {
              if (cancelled) return;
              isPlayingRef.current = false;
              isBufferingRef.current = false;
              setIsPlaying(false);
              setIsBuffering(false);
              setError(getYouTubeErrorMessage(event.data));
            },
          },
        });

        playerRef.current = player;
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : 'YouTube-Player nicht verfügbar.');
      });

    return () => {
      cancelled = true;
    };
  }, [activeMedia, mediaKey, isReady]);

  // Cleanup beim Unmount der gesamten App
  useEffect(() => {
    return () => {
      try {
        playerRef.current?.destroy();
      } catch {
        // ignore
      }
      playerRef.current = null;
    };
  }, []);

  const play = useCallback(() => {
    setError(null);
    wasAutoPausedRef.current = false;
    setWasAutoPaused(false);
    try {
      playerRef.current?.playVideo();
    } catch {
      // ignore
    }
  }, []);

  const pause = useCallback(() => {
    wasAutoPausedRef.current = false;
    setWasAutoPaused(false);
    try {
      playerRef.current?.pauseVideo();
    } catch {
      // ignore
    }
  }, []);

  const togglePlay = useCallback(() => {
    if (isPlayingRef.current || isBufferingRef.current) {
      pause();
    } else {
      play();
    }
  }, [pause, play]);

  const nextTrack = useCallback(() => {
    try {
      playerRef.current?.nextVideo();
    } catch {
      // ignore
    }
  }, []);

  const previousTrack = useCallback(() => {
    try {
      playerRef.current?.previousVideo();
    } catch {
      // ignore
    }
  }, []);

  const toggleMute = useCallback(() => {
    if (!playerRef.current) return;
    try {
      if (playerRef.current.isMuted()) {
        playerRef.current.unMute();
        setIsMuted(false);
      } else {
        playerRef.current.mute();
        setIsMuted(true);
      }
    } catch {
      // ignore
    }
  }, []);

  const setVolume = useCallback((vol: number) => {
    try {
      playerRef.current?.setVolume(vol);
      if (vol > 0 && playerRef.current?.isMuted()) {
        playerRef.current.unMute();
        setIsMuted(false);
      }
    } catch {
      // ignore
    }
  }, []);

  const pauseForCall = useCallback((): boolean => {
    if (!autoPauseEnabledRef.current || !playerRef.current) return false;
    try {
      const state = playerRef.current.getPlayerState?.();
      const currentlyActive = isPlayingRef.current || isBufferingRef.current || state === 1 || state === 3;
      if (currentlyActive) {
        playerRef.current.pauseVideo();
        wasAutoPausedRef.current = true;
        setWasAutoPaused(true);
        return true;
      }
    } catch {
      // ignore
    }
    return false;
  }, []);

  const resumeAfterCall = useCallback((): boolean => {
    if (!wasAutoPausedRef.current || !playerRef.current) return false;
    wasAutoPausedRef.current = false;
    setWasAutoPaused(false);
    if (!autoPauseEnabledRef.current) return false;
    try {
      playerRef.current.playVideo();
      return true;
    } catch {
      return false;
    }
  }, []);

  const clearAutoPauseFlag = useCallback(() => {
    wasAutoPausedRef.current = false;
    setWasAutoPaused(false);
  }, []);

  return {
    containerRef,
    isReady,
    isPlaying,
    isBuffering,
    isMuted,
    wasAutoPaused,
    nowPlayingTitle,
    error,
    play,
    pause,
    togglePlay,
    nextTrack,
    previousTrack,
    toggleMute,
    setVolume,
    pauseForCall,
    resumeAfterCall,
    clearAutoPauseFlag,
  };
}
