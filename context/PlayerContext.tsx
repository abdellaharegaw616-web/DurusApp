import React, { createContext, useContext, useState, useEffect, useRef } from 'react';
import { createAudioPlayer, setAudioModeAsync, AudioPlayer, AudioStatus } from 'expo-audio';
import { Lesson } from '@/types';
import { SAMPLE_LESSONS } from '@/constants/sampleData';
import { progressService } from '@/services/progressService';
import { storageService } from '@/services/storageService';

interface PlayerContextType {
  currentLesson: Lesson | null;
  isPlaying: boolean;
  isLoading: boolean;
  isBuffering: boolean;
  position: number; // in seconds
  duration: number; // in seconds
  playbackSpeed: number; // 1.0, 1.25, 1.5, 2.0
  isMiniPlayerVisible: boolean;
  isLocalFile: boolean;
  errorMessage: string | null;
  playLesson: (lesson: Lesson, forceResume?: boolean) => Promise<void>;
  togglePlayPause: () => void;
  seekTo: (seconds: number) => void;
  skipForward: (seconds?: number) => void;
  skipBackward: (seconds?: number) => void;
  cycleSpeed: () => void;
  closePlayer: () => void;
}

const PlayerContext = createContext<PlayerContextType>({
  currentLesson: null,
  isPlaying: false,
  isLoading: false,
  isBuffering: false,
  position: 0,
  duration: 0,
  playbackSpeed: 1.0,
  isMiniPlayerVisible: false,
  isLocalFile: false,
  errorMessage: null,
  playLesson: async () => {},
  togglePlayPause: () => {},
  seekTo: () => {},
  skipForward: () => {},
  skipBackward: () => {},
  cycleSpeed: () => {},
  closePlayer: () => {},
});

export const PlayerProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [currentLesson, setCurrentLesson] = useState<Lesson | null>(SAMPLE_LESSONS[0]);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [isBuffering, setIsBuffering] = useState<boolean>(false);
  const [position, setPosition] = useState<number>(0);
  const [duration, setDuration] = useState<number>(1800);
  const [playbackSpeed, setPlaybackSpeed] = useState<number>(1.0);
  const [isMiniPlayerVisible, setIsMiniPlayerVisible] = useState<boolean>(false);
  const [isLocalFile, setIsLocalFile] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const playerRef = useRef<AudioPlayer | null>(null);
  const listenerSubscriptionRef = useRef<any>(null);

  // Initialize global audio session for background playback and interruptions
  useEffect(() => {
    try {
      setAudioModeAsync({
        playsInSilentMode: true,
        shouldPlayInBackground: true,
        interruptionMode: 'mixWithOthers',
      }).catch(() => {});
    } catch {}

    return () => {
      if (listenerSubscriptionRef.current) {
        try {
          listenerSubscriptionRef.current.remove();
        } catch {}
      }
      if (playerRef.current) {
        try {
          playerRef.current.pause();
          playerRef.current.remove();
        } catch {}
      }
    };
  }, []);

  // Periodic and on-pause progress persistence
  useEffect(() => {
    if (currentLesson?.id && position > 0) {
      const isCompleted = duration > 0 && position >= duration - 10;
      progressService.saveListeningProgress(currentLesson.id, position, duration, isCompleted);
    }
  }, [isPlaying, Math.floor(position / 10), currentLesson?.id, duration]);

  const playLesson = async (lesson: Lesson, forceResume = true) => {
    setErrorMessage(null);
    setIsLoading(true);
    setCurrentLesson(lesson);
    setIsMiniPlayerVisible(true);

    try {
      // 1. Clean up existing player if any
      if (listenerSubscriptionRef.current) {
        try {
          listenerSubscriptionRef.current.remove();
        } catch {}
        listenerSubscriptionRef.current = null;
      }
      if (playerRef.current) {
        try {
          playerRef.current.pause();
          playerRef.current.remove();
        } catch {}
        playerRef.current = null;
      }

      // 2. Resolve media source (local verified file vs Supabase Storage URL)
      const filename = `${lesson.id}.mp3`;
      const storagePath = `audio/${filename}`;
      const resolved = await storageService.resolvePlaybackUrl(storagePath, filename);
      setIsLocalFile(resolved.isLocal);

      // 3. Create real native AudioPlayer instance via expo-audio
      const player = createAudioPlayer(resolved.uri, {
        updateInterval: 500,
        keepAudioSessionActive: true,
      });
      playerRef.current = player;
      player.playbackRate = playbackSpeed;

      // 4. Attach playbackStatusUpdate listener
      const subscription = player.addListener('playbackStatusUpdate', (status: AudioStatus) => {
        setIsPlaying(status.playing);
        if (typeof status.currentTime === 'number') {
          setPosition(Math.floor(status.currentTime));
        }
        if (typeof status.duration === 'number' && status.duration > 0) {
          setDuration(Math.floor(status.duration));
        }
        if (status.didJustFinish) {
          setIsPlaying(false);
          if (lesson.id && duration > 0) {
            progressService.saveListeningProgress(lesson.id, duration, duration, true);
          }
        }
      });
      listenerSubscriptionRef.current = subscription;

      // 5. Check saved progress to resume playback
      if (forceResume) {
        const savedProgress = await progressService.getListeningProgress(lesson.id);
        if (savedProgress && savedProgress.positionSeconds > 0 && !savedProgress.isCompleted) {
          try {
            await player.seekTo(savedProgress.positionSeconds);
            setPosition(savedProgress.positionSeconds);
          } catch {}
        }
      }

      // 6. Begin playback
      player.play();
      setIsPlaying(true);
      setIsLoading(false);
    } catch (err: any) {
      setIsLoading(false);
      setIsPlaying(false);
      setErrorMessage(err?.message || 'Failed to load audio stream');
    }
  };

  const togglePlayPause = () => {
    if (!playerRef.current) {
      if (currentLesson) {
        playLesson(currentLesson);
      } else if (SAMPLE_LESSONS.length > 0) {
        playLesson(SAMPLE_LESSONS[0]);
      }
      return;
    }

    try {
      if (isPlaying) {
        playerRef.current.pause();
        setIsPlaying(false);
      } else {
        playerRef.current.play();
        setIsPlaying(true);
      }
    } catch {
      setIsPlaying(!isPlaying);
    }
  };

  const seekTo = (seconds: number) => {
    const target = Math.max(0, Math.min(seconds, duration));
    setPosition(target);
    if (playerRef.current) {
      try {
        playerRef.current.seekTo(target);
      } catch {}
    }
  };

  const skipForward = (seconds = 15) => {
    seekTo(position + seconds);
  };

  const skipBackward = (seconds = 15) => {
    seekTo(position - seconds);
  };

  const cycleSpeed = () => {
    const speeds = [1.0, 1.25, 1.5, 2.0];
    const currentIndex = speeds.indexOf(playbackSpeed);
    const nextSpeed = speeds[(currentIndex + 1) % speeds.length];
    setPlaybackSpeed(nextSpeed);

    if (playerRef.current) {
      try {
        playerRef.current.playbackRate = nextSpeed;
      } catch {}
    }
  };

  const closePlayer = () => {
    if (playerRef.current) {
      try {
        playerRef.current.pause();
      } catch {}
    }
    setIsPlaying(false);
    setIsMiniPlayerVisible(false);
  };

  return (
    <PlayerContext.Provider
      value={{
        currentLesson,
        isPlaying,
        isLoading,
        isBuffering,
        position,
        duration,
        playbackSpeed,
        isMiniPlayerVisible,
        isLocalFile,
        errorMessage,
        playLesson,
        togglePlayPause,
        seekTo,
        skipForward,
        skipBackward,
        cycleSpeed,
        closePlayer,
      }}
    >
      {children}
    </PlayerContext.Provider>
  );
};

export const usePlayer = () => useContext(PlayerContext);
