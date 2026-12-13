"use client";

import {
  useEffect,
  useRef,
  useState,
  type DragEvent,
  type FormEvent,
} from "react";
import {
  Mic,
  Square,
  Pause,
  Play,
  UploadCloud,
  X,
  Loader2,
  AlertCircle,
} from "lucide-react";
import { ModalDialog } from "@/components/ModalDialog";
import { api } from "@/lib/api";
import {
  LANGUAGE_OPTIONS,
  MAX_AUDIO_BYTES,
  formatBytes,
  formatTimestamp,
} from "@/lib/format";
import { useToast } from "@/components/ToastProvider";
import type { Course, Lecture } from "@/types";

interface CaptureModalProps {
  open: boolean;
  initialMode: "record" | "upload";
  courses: Course[];
  defaultCourseId: string | null;
  onClose: () => void;
  onCreated: (lecture: Lecture) => void;
}

export function CaptureModal({
  open,
  initialMode,
  courses,
  defaultCourseId,
  onClose,
  onCreated,
}: CaptureModalProps) {
  const { showToast } = useToast();
  const [mode, setMode] = useState<"record" | "upload">(initialMode);
  const [title, setTitle] = useState("");
  const [courseId, setCourseId] = useState<string>(defaultCourseId || "");
  const [language, setLanguage] = useState("auto");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const [fileError, setFileError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Live MediaRecorder + Web Audio waveform state
  const [recState, setRecState] = useState<"idle" | "recording" | "paused" | "done">(
    "idle"
  );
  const [elapsedSec, setElapsedSec] = useState(0);
  const [recordedUrl, setRecordedUrl] = useState<string | null>(null);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const animFrameRef = useRef<number | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);

  useEffect(() => {
    setMode(initialMode);
  }, [initialMode]);

  useEffect(() => {
    setCourseId(defaultCourseId || "");
  }, [defaultCourseId]);

  const stopVisualizationAndStream = () => {
    if (animFrameRef.current) {
      cancelAnimationFrame(animFrameRef.current);
      animFrameRef.current = null;
    }
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
  };

  useEffect(() => {
    if (!open) {
      stopVisualizationAndStream();
      if (recordedUrl) URL.revokeObjectURL(recordedUrl);
      setRecordedUrl(null);
      setSelectedFile(null);
      setFileError(null);
      setTitle("");
      setRecState("idle");
      setElapsedSec(0);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const validateAndAttachFile = (file: File) => {
    setFileError(null);
    if (file.size === 0) {
      setFileError("Selected file is empty.");
      return;
    }
    if (file.size > MAX_AUDIO_BYTES) {
      setFileError(
        `File is ${formatBytes(file.size)}. Max 25 MB per lecture (Groq Whisper limit).`
      );
      return;
    }
    setSelectedFile(file);
    if (!title.trim()) {
      setTitle(file.name.replace(/\.[^.]+$/, ""));
    }
  };

  const drawWaveform = (analyser: AnalyserNode) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const bufferLength = analyser.frequencyBinCount;
    const dataArray = new Uint8Array(bufferLength);

    const render = () => {
      analyser.getByteFrequencyData(dataArray);
      ctx.fillStyle = "#F7F7DE";
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      const bars = 36;
      const step = Math.max(1, Math.floor(bufferLength / bars));
      const barWidth = canvas.width / bars - 3;

      for (let i = 0; i < bars; i++) {
        const value = dataArray[i * step] / 255;
        const barHeight = Math.max(4, value * (canvas.height - 12));
        const x = i * (barWidth + 3);
        const y = (canvas.height - barHeight) / 2;
        ctx.fillStyle = "#034F46";
        ctx.fillRect(x, y, barWidth, barHeight);
      }

      animFrameRef.current = requestAnimationFrame(render);
    };

    render();
  };

  const startRecording = async () => {
    setFileError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      chunksRef.current = [];

      const mimeType = MediaRecorder.isTypeSupported("audio/webm;codecs=opus")
        ? "audio/webm;codecs=opus"
        : "audio/webm";
      const recorder = new MediaRecorder(stream, { mimeType });
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) chunksRef.current.push(event.data);
      };

      recorder.onstop = () => {
        stopVisualizationAndStream();
        const blob = new Blob(chunksRef.current, { type: "audio/webm" });
        const recordedFile = new File(
          [blob],
          `live-lecture-${Date.now()}.webm`,
          { type: "audio/webm" }
        );
        if (recordedUrl) URL.revokeObjectURL(recordedUrl);
        setRecordedUrl(URL.createObjectURL(blob));
        validateAndAttachFile(recordedFile);
        setRecState("done");
      };

      // Setup live waveform visualizer
      const AudioContextCtor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      const audioCtx = new AudioContextCtor();
      audioCtxRef.current = audioCtx;
      const source = audioCtx.createMediaStreamSource(stream);
      const analyser = audioCtx.createAnalyser();
      analyser.fftSize = 128;
      source.connect(analyser);
      drawWaveform(analyser);

      recorder.start(250);
      setRecState("recording");
      setElapsedSec(0);
      timerRef.current = setInterval(() => {
        setElapsedSec((prev) => prev + 1);
      }, 1000);
    } catch {
      setFileError(
        "Microphone permission denied or unavailable. You can upload an audio file instead."
      );
    }
  };

  const togglePauseRecording = () => {
    const rec = mediaRecorderRef.current;
    if (!rec) return;
    if (recState === "recording") {
      rec.pause();
      setRecState("paused");
      if (timerRef.current) clearInterval(timerRef.current);
    } else if (recState === "paused") {
      rec.resume();
      setRecState("recording");
      timerRef.current = setInterval(() => {
        setElapsedSec((prev) => prev + 1);
      }, 1000);
    }
  };

  const stopRecording = () => {
    mediaRecorderRef.current?.stop();
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragActive(false);
    const file = e.dataTransfer.files?.[0];
    if (file) validateAndAttachFile(file);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedFile) {
      setFileError("Please record or choose an audio file first.");
      return;
    }
    if (!title.trim()) {
      setFileError("Please enter a lecture title.");
      return;
    }

    setSubmitting(true);
    setFileError(null);
    try {
      const formData = new FormData();
      formData.append("file", selectedFile);
      formData.append("title", title.trim());
      if (courseId) formData.append("course_id", courseId);
      formData.append("language", language);

      const created = await api.uploadLecture(formData);
      showToast("Lecture queued for transcription!", "success");
      onCreated(created);
      onClose();
    } catch (err) {
      setFileError(
        err instanceof Error ? err.message : "Failed to upload lecture."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ModalDialog open={open} onClose={onClose} labelledBy="capture-modal-title">
      <div className="flex items-center justify-between border-b border-ink/15 pb-3">
        <h1 id="capture-modal-title" className="font-serif text-2xl font-medium">
          Add Lecture Audio
        </h1>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close capture dialog"
          className="rounded-lg p-1.5 text-ink-muted hover:bg-cream-soft hover:text-ink"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      {/* Mode Switcher */}
      <div
        className="mt-4 grid grid-cols-2 rounded-xl border border-ink bg-cream-soft p-1"
        role="tablist"
        aria-label="Capture mode"
      >
        <button
          type="button"
          role="tab"
          aria-selected={mode === "record"}
          onClick={() => setMode("record")}
          className={`rounded-lg py-1.5 text-xs font-semibold transition-colors ${
            mode === "record" ? "bg-teal-deep text-cream" : "text-ink-muted"
          }`}
        >
          Record Live Mic
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mode === "upload"}
          onClick={() => setMode("upload")}
          className={`rounded-lg py-1.5 text-xs font-semibold transition-colors ${
            mode === "upload" ? "bg-teal-deep text-cream" : "text-ink-muted"
          }`}
        >
          Upload Audio File
        </button>
      </div>

      <form onSubmit={handleSubmit} className="mt-4 space-y-4">
        {mode === "record" ? (
          <div className="rounded-xl border-[1.5px] border-ink bg-cream-soft p-4">
            <canvas
              ref={canvasRef}
              width={480}
              height={76}
              className="h-[76px] w-full rounded-lg border border-ink/20 bg-cream-soft"
              aria-label="Live microphone audio waveform"
            />

            <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
              <span className="font-mono text-sm font-semibold text-teal-deep">
                {formatTimestamp(elapsedSec)}
                {recState === "recording" && " · Listening..."}
                {recState === "paused" && " · Paused"}
              </span>

              <div className="flex items-center gap-2">
                {recState === "idle" || recState === "done" ? (
                  <button
                    type="button"
                    onClick={startRecording}
                    className="editorial-btn-primary inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold"
                  >
                    <Mic className="h-3.5 w-3.5" aria-hidden="true" />
                    {recState === "done" ? "Re-record" : "Start Recording"}
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={togglePauseRecording}
                      className="editorial-btn-secondary inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold"
                    >
                      {recState === "paused" ? (
                        <>
                          <Play className="h-3.5 w-3.5" aria-hidden="true" />
                          Resume
                        </>
                      ) : (
                        <>
                          <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                          Pause
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={stopRecording}
                      className="inline-flex items-center gap-1.5 rounded-xl border-[1.5px] border-ink bg-lavender px-3.5 py-2 text-xs font-semibold text-ink"
                    >
                      <Square className="h-3.5 w-3.5" aria-hidden="true" />
                      Finish
                    </button>
                  </>
                )}
              </div>
            </div>

            {recordedUrl && recState === "done" && (
              <audio
                controls
                src={recordedUrl}
                className="mt-3 w-full"
                aria-label="Recorded lecture preview"
              />
            )}
          </div>
        ) : (
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragActive(true);
            }}
            onDragLeave={() => setDragActive(false)}
            onDrop={handleDrop}
            className={`rounded-xl border-[1.5px] border-dashed border-ink p-5 text-center transition-colors ${
              dragActive ? "bg-lavender-soft" : "bg-cream-soft"
            }`}
          >
            <UploadCloud
              className="mx-auto h-7 w-7 text-teal-deep"
              aria-hidden="true"
            />
            <p className="mt-2 text-sm font-semibold">
              {selectedFile
                ? `${selectedFile.name} (${formatBytes(selectedFile.size)})`
                : "Drop MP3, WAV, M4A, WEBM, or OGG here"}
            </p>
            <p className="mt-1 text-xs text-ink-muted">
              Max 25 MB per lecture (Groq Whisper limit)
            </p>
            <label
              htmlFor="audio-file-input"
              className="editorial-btn-secondary mt-3 inline-block cursor-pointer px-4 py-1.5 text-xs font-semibold"
            >
              Browse File
            </label>
            <input
              id="audio-file-input"
              type="file"
              accept=".mp3,.wav,.m4a,.webm,.ogg,audio/*"
              className="sr-only"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) validateAndAttachFile(file);
              }}
            />
          </div>
        )}

        {/* Metadata fields */}
        <div>
          <label
            htmlFor="lecture-title-input"
            className="mb-1 block text-xs font-semibold uppercase tracking-wide text-ink-muted"
          >
            Lecture Title *
          </label>
          <input
            id="lecture-title-input"
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Deadlocks & Banker's Algorithm"
            className="w-full rounded-xl border-[1.5px] border-ink bg-cream px-3.5 py-2.5 text-sm"
          />
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label
              htmlFor="lecture-course-select"
              className="mb-1 block text-xs font-semibold uppercase tracking-wide text-ink-muted"
            >
              Course
            </label>
            <select
              id="lecture-course-select"
              value={courseId}
              onChange={(e) => setCourseId(e.target.value)}
              className="w-full rounded-xl border-[1.5px] border-ink bg-cream px-3 py-2.5 text-sm"
            >
              <option value="">Uncategorized</option>
              {courses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.code ? `${c.code} · ` : ""}
                  {c.title}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="lecture-language-select"
              className="mb-1 block text-xs font-semibold uppercase tracking-wide text-ink-muted"
            >
              Spoken Language
            </label>
            <select
              id="lecture-language-select"
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
              className="w-full rounded-xl border-[1.5px] border-ink bg-cream px-3 py-2.5 text-sm"
            >
              {LANGUAGE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {fileError && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-xl border border-ink bg-lavender p-3 text-xs font-medium"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{fileError}</span>
          </div>
        )}

        <div className="flex items-center justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="editorial-btn-secondary px-4 py-2.5 text-sm font-semibold"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="editorial-btn-primary inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold"
          >
            {submitting && (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            )}
            <span>{submitting ? "Uploading..." : "Transcribe & Structure"}</span>
          </button>
        </div>
      </form>
    </ModalDialog>
  );
}
