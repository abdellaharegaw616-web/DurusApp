import React, { createContext, useContext, useState, useEffect } from 'react';
import { Lesson } from '@/types';
import { SAMPLE_LESSONS } from '@/constants/sampleData';
import { progressService } from '@/services/progressService';

interface PlayerContextType {
  currentLesson: Lesson | null;
  isPlaying: boolean;
  position: number; // in seconds
  duration: number; // in seconds
  playbackSpeed: number; // 1.0, 1.25, 1.5, 2.0
  isMiniPlayerVisible: boolean;
  playLesson: (lesson: Lesson) => void;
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
  position: 0,
  duration: 0,
  playbackSpeed: 1.0,
  isMiniPlayerVisible: false,
  playLesson: () => {},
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
  const [position, setPosition] = useState<number>(322); // Sample 05:22
  const [duration, setDuration] = useState<number>(1935); // 32:15
  const [playbackSpeed, setPlaybackSpeed] = useState<number>(1.0);
  const [isMiniPlayerVisible, setIsMiniPlayerVisible] = useState<boolean>(true);

  // Simulated tick for realistic playback time progression while playing
  useEffect(() => {
    let timer: ReturnType<typeof setInterval>;
    if (isPlaying) {
      timer = setInterval(() => {
        setPosition((prev) => {
          if (prev >= duration) {
            setIsPlaying(false);
            return 0;
          }
          return prev + 1;
        });
      }, 1000 / playbackSpeed);
    }
    return () => {
      if (timer) clearInterval(timer);
    };
  }, [isPlaying, playbackSpeed, duration]);

  // Persist listening progress to Supabase / local storage
  useEffect(() => {
    if (currentLesson?.id && position > 0) {
      const isCompleted = duration > 0 && position >= duration - 5;
      progressService.saveListeningProgress(currentLesson.id, position, duration, isCompleted);
    }
  }, [isPlaying, Math.floor(position / 10), currentLesson?.id]);

  const playLesson = (lesson: Lesson) => {
    setCurrentLesson(lesson);
    setDuration(lesson.durationSeconds || 1800);
    setPosition(0);
    setIsPlaying(true);
    setIsMiniPlayerVisible(true);
  };

  const togglePlayPause = () => {
    if (!currentLesson && SAMPLE_LESSONS.length > 0) {
      playLesson(SAMPLE_LESSONS[0]);
      return;
    }
    setIsPlaying((prev) => !prev);
  };

  const seekTo = (seconds: number) => {
    setPosition(Math.max(0, Math.min(seconds, duration)));
  };

  const skipForward = (seconds = 15) => {
    seekTo(position + seconds);
  };

  const skipBackward = (seconds = 15) => {
    seekTo(position - seconds);
  };

  const cycleSpeed = () => {
    setPlaybackSpeed((prev) => {
      if (prev === 1.0) return 1.25;
      if (prev === 1.25) return 1.5;
      if (prev === 1.5) return 2.0;
      return 1.0;
    });
  };

  const closePlayer = () => {
    setIsPlaying(false);
    setIsMiniPlayerVisible(false);
  };

  return (
    <PlayerContext.Provider
      value={{
        currentLesson,
        isPlaying,
        position,
        duration,
        playbackSpeed,
        isMiniPlayerVisible,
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
