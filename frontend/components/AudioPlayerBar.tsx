"use client";

import { useState, type RefObject } from "react";
import {
  Play,
  Pause,
  RotateCcw,
  RotateCw,
  BookmarkPlus,
  Volume2,
} from "lucide-react";
import { formatTimestamp } from "@/lib/format";

interface AudioPlayerBarProps {
  audioRef: RefObject<HTMLAudioElement | null>;
  audioUrl: string | null;
  currentTime: number;
  duration: number;
  playing: boolean;
  onTogglePlay: () => void;
  onSeek: (seconds: number) => void;
  onAddBookmark: (timestampSec: number, label: string) => Promise<void>;
}

const SPEEDS = [1, 1.25, 1.5, 2] as const;

export function AudioPlayerBar({
  audioRef,
  audioUrl,
  currentTime,
  duration,
  playing,
  onTogglePlay,
  onSeek,
  onAddBookmark,
}: AudioPlayerBarProps) {
  const [speedIdx, setSpeedIdx] = useState(0);
  const [bookmarking, setBookmarking] = useState(false);

  const cycleSpeed = () => {
    const nextIdx = (speedIdx + 1) % SPEEDS.length;
    setSpeedIdx(nextIdx);
    if (audioRef.current) {
      audioRef.current.playbackRate = SPEEDS[nextIdx];
    }
  };

  const handleBookmark = async () => {
    setBookmarking(true);
    try {
      await onAddBookmark(
        currentTime,
        `Moment at ${formatTimestamp(currentTime)}`
      );
    } finally {
      setBookmarking(false);
    }
  };

  const safeDuration = duration > 0 ? duration : 1;

  return (
    <div className="fixed bottom-4 left-1/2 z-30 w-[calc(100%-2rem)] max-w-4xl -translate-x-1/2">
      <div className="rounded-2xl border-[1.5px] border-ink bg-teal-deep px-4 py-3 text-cream shadow-editorial">
        {!audioUrl ? (
          <div className="flex items-center justify-between text-xs">
            <span className="inline-flex items-center gap-2 text-cream/85">
              <Volume2 className="h-4 w-4" aria-hidden="true" />
              Sample transcript mode (audio stream unavailable for this demo item)
            </span>
            <span className="font-mono text-lavender">
              {formatTimestamp(currentTime)}
            </span>
          </div>
        ) : (
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-4">
            {/* Transport controls */}
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                aria-label="Rewind 10 seconds"
                onClick={() => onSeek(Math.max(0, currentTime - 10))}
                className="rounded-lg p-1.5 text-cream/85 hover:bg-cream/15 hover:text-cream"
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
              </button>

              <button
                type="button"
                aria-label={playing ? "Pause audio" : "Play audio"}
                onClick={onTogglePlay}
                className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-ink bg-lavender text-ink transition-transform hover:scale-105"
              >
                {playing ? (
                  <Pause className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Play className="ml-0.5 h-4 w-4" aria-hidden="true" />
                )}
              </button>

              <button
                type="button"
                aria-label="Forward 10 seconds"
                onClick={() => onSeek(Math.min(safeDuration, currentTime + 10))}
                className="rounded-lg p-1.5 text-cream/85 hover:bg-cream/15 hover:text-cream"
              >
                <RotateCw className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            {/* Progress scrubber */}
            <div className="flex flex-1 items-center gap-2.5">
              <span className="w-11 font-mono text-xs text-cream/90">
                {formatTimestamp(currentTime)}
              </span>
              <input
                type="range"
                aria-label="Audio playback progress"
                min={0}
                max={safeDuration}
                step={0.5}
                value={Math.min(currentTime, safeDuration)}
                onChange={(e) => onSeek(Number(e.target.value))}
                className="h-2 flex-1 cursor-pointer accent-lavender"
              />
              <span className="w-11 text-right font-mono text-xs text-cream/75">
                {formatTimestamp(duration)}
              </span>
            </div>

            {/* Speed & Bookmark */}
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={cycleSpeed}
                aria-label={`Playback speed ${SPEEDS[speedIdx]}x`}
                className="rounded-lg border border-cream/30 px-2.5 py-1 font-mono text-xs font-semibold text-cream hover:bg-cream/15"
              >
                {SPEEDS[speedIdx]}x
              </button>

              <button
                type="button"
                disabled={bookmarking}
                onClick={handleBookmark}
                className="inline-flex items-center gap-1.5 rounded-xl border border-ink bg-cream px-3 py-1.5 text-xs font-semibold text-ink hover:bg-lavender"
              >
                <BookmarkPlus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Bookmark</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
