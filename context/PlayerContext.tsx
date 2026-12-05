import React, { createContext, useContext, useState, useEffect, useRef } from 'react';
import { createAudioPlayer, setAudioModeAsync, AudioPlayer, AudioStatus } from 'expo-audio';
import { CategoryKey, Lesson } from '@/types';
import { SavedTelegramLesson } from '@/types/telegramLesson';
import { progressService } from '@/services/progressService';
import { storageService } from '@/services/storageService';

interface PlayerContextType {
  currentLesson: Lesson | null;
  isPlaying: boolean;
  isLoading: boolean;
  isBuffering: boolean;
  position: number;
  duration: number;
  playbackSpeed: number;
  isMiniPlayerVisible: boolean;
  isLocalFile: boolean;
  errorMessage: string | null;
  playLesson: (lesson: Lesson, forceResume?: boolean) => Promise<void>;
  playLocalAudioLesson: (savedLesson: SavedTelegramLesson, localUri: string) => Promise<void>;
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
  playLocalAudioLesson: async () => {},
  togglePlayPause: () => {},
  seekTo: () => {},
  skipForward: () => {},
  skipBackward: () => {},
  cycleSpeed: () => {},
  closePlayer: () => {},
});

export const PlayerProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [currentLesson, setCurrentLesson] = useState<Lesson | null>(null);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [isBuffering] = useState<boolean>(false);
  const [position, setPosition] = useState<number>(0);
  const [duration, setDuration] = useState<number>(0);
  const [playbackSpeed, setPlaybackSpeed] = useState<number>(1.0);
  const [isMiniPlayerVisible, setIsMiniPlayerVisible] = useState<boolean>(false);
  const [isLocalFile, setIsLocalFile] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const playerRef = useRef<AudioPlayer | null>(null);
  const listenerSubscriptionRef = useRef<any>(null);
  const lastSavedBucketRef = useRef<number>(-1);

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

  const persistProgressIfNeeded = (lessonId: string, pos: number, dur: number, force = false) => {
    if (!lessonId || pos <= 0) return;
    const bucket = Math.floor(pos / 5);
    if (!force && bucket === lastSavedBucketRef.current) return;
    lastSavedBucketRef.current = bucket;
    const isCompleted = dur > 0 && pos >= dur - 10;
    progressService.saveListeningProgress(lessonId, pos, dur, isCompleted).catch(() => {});
  };

  const startPlaybackFromUri = async (
    lesson: Lesson,
    uri: string,
    local: boolean,
    forceResume: boolean
  ) => {
    setErrorMessage(null);
    setIsLoading(true);
    setCurrentLesson(lesson);
    setIsMiniPlayerVisible(true);
    setIsLocalFile(local);
    lastSavedBucketRef.current = -1;

    try {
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

      const player = createAudioPlayer(uri, {
        updateInterval: 500,
        keepAudioSessionActive: true,
      });
      playerRef.current = player;
      player.playbackRate = playbackSpeed;

      const subscription = player.addListener('playbackStatusUpdate', (status: AudioStatus) => {
        setIsPlaying(status.playing);
        const currentSec =
          typeof status.currentTime === 'number' ? Math.floor(status.currentTime) : 0;
        const totalSec =
          typeof status.duration === 'number' && status.duration > 0
            ? Math.floor(status.duration)
            : duration;

        if (typeof status.currentTime === 'number') {
          setPosition(currentSec);
        }
        if (typeof status.duration === 'number' && status.duration > 0) {
          setDuration(totalSec);
        }

        if (currentSec > 0) {
          persistProgressIfNeeded(lesson.id, currentSec, totalSec, false);
        }

        if (status.didJustFinish) {
          setIsPlaying(false);
          persistProgressIfNeeded(lesson.id, totalSec || currentSec, totalSec || currentSec, true);
        }
      });
      listenerSubscriptionRef.current = subscription;

      if (forceResume) {
        const savedProgress = await progressService.getListeningProgress(lesson.id);
        if (savedProgress && savedProgress.positionSeconds > 0 && !savedProgress.isCompleted) {
          try {
            await player.seekTo(savedProgress.positionSeconds);
            setPosition(savedProgress.positionSeconds);
          } catch {}
        }
      } else {
        setPosition(0);
      }

      player.play();
      setIsPlaying(true);
      setIsLoading(false);
    } catch (err: any) {
      setIsLoading(false);
      setIsPlaying(false);
      setErrorMessage(err?.message || 'Failed to play local audio file.');
    }
  };

  const playLesson = async (lesson: Lesson, forceResume = true) => {
    setErrorMessage(null);
    setIsLoading(true);
    setCurrentLesson(lesson);
    setIsMiniPlayerVisible(true);

    try {
      const resolved = await storageService.resolveLocalPlaybackUrl(
        lesson.id,
        lesson.localAudioPath
      );
      if (!resolved.isLocal || !resolved.uri) {
        setIsLoading(false);
        setIsPlaying(false);
        setIsLocalFile(false);
        setErrorMessage(
          resolved.error || 'Not downloaded: import or download the audio file locally first.'
        );
        return;
      }
      await startPlaybackFromUri(lesson, resolved.uri, true, forceResume);
    } catch (err: any) {
      setIsLoading(false);
      setIsPlaying(false);
      setErrorMessage(err?.message || 'Failed to load local audio file.');
    }
  };

  const playLocalAudioLesson = async (
    savedLesson: SavedTelegramLesson,
    localUri: string
  ) => {
    const validCategories = new Set<CategoryKey>([
      'aqeedah',
      'manhaj',
      'tafsir',
      'hadith',
      'fiqh',
      'seerah',
      'tazkiyah',
      'quran_tajweed',
      'arabic',
      'islamic_history',
    ]);
    const categoryKey: CategoryKey = validCategories.has(savedLesson.category as CategoryKey)
      ? (savedLesson.category as CategoryKey)
      : 'aqeedah';
    const teacherName = savedLesson.teacherName || '@UstazAbuzarhassenAbutolha';

    const adaptedLesson: Lesson = {
      id: savedLesson.id,
      orderIndex: savedLesson.partNumber,
      silsilaId: savedLesson.silsilaId,
      seriesName: savedLesson.silsilaId,
      titleEn: savedLesson.title,
      titleAr: savedLesson.title,
      titleAm: savedLesson.title,
      teacherId: 'telegram-saved',
      teacher: {
        id: 'telegram-saved',
        nameEn: teacherName,
        nameAr: teacherName,
        nameAm: teacherName,
        roleEn: 'Telegram Channel (@UstazAbuzarhassenAbutolha)',
        roleAr: 'قناة التيليجرام (@UstazAbuzarhassenAbutolha)',
        roleAm: 'የቴሌግራም ቻናል (@UstazAbuzarhassenAbutolha)',
        bioEn: '',
        bioAr: '',
        bioAm: '',
      },
      categoryId: categoryKey,
      categoryKey,
      duration: 'Offline Audio',
      durationSeconds: 0,
      publishDate: savedLesson.savedAt,
      descriptionEn: savedLesson.description,
      descriptionAr: savedLesson.description,
      descriptionAm: savedLesson.description,
      media: {
        hasAudio: true,
        hasPdf: false,
        audioDurationSeconds: 0,
        pdfPageCount: 0,
        audioFileSize: savedLesson.fileSizeBytes
          ? `${(savedLesson.fileSizeBytes / (1024 * 1024)).toFixed(1)} MB`
          : 'Offline',
        pdfFileSize: '0 MB',
      },
      transcriptEn: savedLesson.description,
      transcriptAr: savedLesson.description,
      transcriptAm: savedLesson.description,
      telegramPostUrl: savedLesson.telegramUrl,
      localAudioPath: savedLesson.localAudioRelativePath,
      localPdfPath: savedLesson.localPdfRelativePath,
      isSample: false,
    };

    await startPlaybackFromUri(adaptedLesson, localUri, true, true);
  };

  const togglePlayPause = () => {
    if (!playerRef.current) {
      if (currentLesson) {
        playLesson(currentLesson);
      }
      return;
    }

    try {
      if (isPlaying) {
        playerRef.current.pause();
        setIsPlaying(false);
        if (currentLesson?.id) {
          persistProgressIfNeeded(currentLesson.id, position, duration, true);
        }
      } else {
        playerRef.current.play();
        setIsPlaying(true);
      }
    } catch {
      setIsPlaying(!isPlaying);
    }
  };

  const seekTo = (seconds: number) => {
    const maxSec = duration > 0 ? duration : seconds;
    const target = Math.max(0, Math.min(seconds, maxSec));
    setPosition(target);
    if (playerRef.current) {
      try {
        playerRef.current.seekTo(target);
      } catch {}
    }
    if (currentLesson?.id) {
      persistProgressIfNeeded(currentLesson.id, target, duration, true);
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
    if (currentLesson?.id && position > 0) {
      persistProgressIfNeeded(currentLesson.id, position, duration, true);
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
        playLocalAudioLesson,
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
