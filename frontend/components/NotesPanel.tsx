"use client";

import { useState, type FormEvent, type KeyboardEvent } from "react";
import {
  Download,
  Save,
  RotateCw,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Send,
  Loader2,
  Clock,
  ChevronDown,
} from "lucide-react";
import { api } from "@/lib/api";
import { formatTimestamp } from "@/lib/format";
import { useToast } from "@/components/ToastProvider";
import type {
  AskLectureResponse,
  Flashcard,
  StructuredNotes,
} from "@/types";

interface NotesPanelProps {
  lectureId: string;
  lectureTitle: string;
  structuredNotes: StructuredNotes | null;
  initialCustomNotes: string;
  flashcards: Flashcard[];
  onSeek: (seconds: number) => void;
  onFlashcardUpdated: (updated: Flashcard) => void;
}

interface ChatTurn {
  role: "user" | "assistant";
  text: string;
  citations?: AskLectureResponse["citations"];
}

function parseTimestampToSeconds(raw: string): number {
  const parts = raw.split(":").map(Number);
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  return parts[0] * 60 + parts[1];
}

export function NotesPanel({
  lectureId,
  lectureTitle,
  structuredNotes,
  initialCustomNotes,
  flashcards,
  onSeek,
  onFlashcardUpdated,
}: NotesPanelProps) {
  const { showToast } = useToast();
  const [tab, setTab] = useState<"notes" | "flashcards" | "ask">("notes");

  // Editable personal notes
  const [customNotes, setCustomNotes] = useState(initialCustomNotes);
  const [savingNotes, setSavingNotes] = useState(false);

  // Flashcards deck
  const [cardIdx, setCardIdx] = useState(0);
  const [flipped, setFlipped] = useState(false);

  // Ask Lecture RAG chat
  const [question, setQuestion] = useState("");
  const [asking, setAsking] = useState(false);
  const [chatHistory, setChatHistory] = useState<ChatTurn[]>([]);

  const handleSaveNotes = async () => {
    setSavingNotes(true);
    try {
      await api.updateNotes(lectureId, { custom_notes: customNotes });
      showToast("Personal notes saved.", "success");
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Could not save notes.",
        "error"
      );
    } finally {
      setSavingNotes(false);
    }
  };

  const handleExport = async () => {
    try {
      await api.exportMarkdown(lectureId, lectureTitle);
      showToast("Exported Markdown notes.", "success");
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Export failed.",
        "error"
      );
    }
  };

  const handleToggleMastered = async (card: Flashcard) => {
    try {
      const updated = await api.updateFlashcard(card.id, !card.mastered);
      onFlashcardUpdated(updated);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Could not update flashcard.",
        "error"
      );
    }
  };

  const submitQuestion = async () => {
    const trimmed = question.trim();
    if (!trimmed || asking) return;
    setAsking(true);
    setQuestion("");
    setChatHistory((prev) => [...prev, { role: "user", text: trimmed }]);

    try {
      const res = await api.askLecture(lectureId, trimmed);
      setChatHistory((prev) => [
        ...prev,
        { role: "assistant", text: res.answer, citations: res.citations },
      ]);
    } catch (err) {
      setChatHistory((prev) => [
        ...prev,
        {
          role: "assistant",
          text:
            err instanceof Error
              ? err.message
              : "Could not reach the lecture Q&A service.",
        },
      ]);
    } finally {
      setAsking(false);
    }
  };

  const handleAskSubmit = (e: FormEvent) => {
    e.preventDefault();
    submitQuestion();
  };

  const handleAskKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      // IME-safe enter check (including Safari keyCode 229 fallback)
      if (e.nativeEvent.isComposing || e.keyCode === 229) {
        return;
      }
      submitQuestion();
    }
  };

  const renderAnswerWithTimestamps = (text: string) => {
    const parts = text.split(/(\[\d{1,2}:\d{2}(?::\d{2})?\])/g);
    return parts.map((part, idx) => {
      const match = part.match(/^\[(\d{1,2}:\d{2}(?::\d{2})?)\]$/);
      if (match) {
        const secs = parseTimestampToSeconds(match[1]);
        return (
          <button
            key={`${part}-${idx}`}
            type="button"
            onClick={() => onSeek(secs)}
            className="mx-0.5 inline-flex items-center gap-0.5 rounded-md border border-ink bg-lavender px-1.5 py-0.5 font-mono text-xs font-semibold text-ink hover:bg-teal-deep hover:text-cream"
          >
            {match[1]}
          </button>
        );
      }
      return <span key={idx}>{part}</span>;
    });
  };

  const activeCard = flashcards[cardIdx];
  const masteredCount = flashcards.filter((c) => c.mastered).length;

  return (
    <div className="editorial-card flex flex-col p-5 shadow-editorial-sm">
      {/* Header tabs + Export */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-ink/15 pb-4">
        <div
          className="inline-flex rounded-xl border border-ink bg-cream-soft p-1"
          role="tablist"
          aria-label="Study workspace sections"
        >
          <button
            type="button"
            role="tab"
            aria-selected={tab === "notes"}
            onClick={() => setTab("notes")}
            className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors ${
              tab === "notes" ? "bg-teal-deep text-cream" : "text-ink-muted"
            }`}
          >
            Structured Notes
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === "flashcards"}
            onClick={() => setTab("flashcards")}
            className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors ${
              tab === "flashcards"
                ? "bg-teal-deep text-cream"
                : "text-ink-muted"
            }`}
          >
            Flashcards ({flashcards.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === "ask"}
            onClick={() => setTab("ask")}
            className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors ${
              tab === "ask" ? "bg-teal-deep text-cream" : "text-ink-muted"
            }`}
          >
            Ask Lecture
          </button>
        </div>

        <button
          type="button"
          onClick={handleExport}
          className="editorial-btn-secondary inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold"
        >
          <Download className="h-3.5 w-3.5" aria-hidden="true" />
          Export .md
        </button>
      </div>

      {/* TAB 1: STRUCTURED NOTES */}
      {tab === "notes" && (
        <div className="mt-5 space-y-6">
          {structuredNotes ? (
            <>
              <section>
                <h2 className="font-serif text-2xl font-medium">Overview</h2>
                <p className="mt-2 text-sm leading-relaxed text-ink">
                  {structuredNotes.summary}
                </p>
              </section>

              {structuredNotes.key_concepts.length > 0 && (
                <section>
                  <h2 className="font-serif text-2xl font-medium">
                    Key Concepts
                  </h2>
                  <ul className="mt-3 space-y-3">
                    {structuredNotes.key_concepts.map((concept, idx) => (
                      <li
                        key={`${concept.title}-${idx}`}
                        className="rounded-xl border border-ink/25 bg-cream-soft p-3.5"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <h3 className="text-sm font-semibold text-ink">
                            {concept.title}
                          </h3>
                          {concept.timestamp_sec !== null && (
                            <button
                              type="button"
                              onClick={() => onSeek(concept.timestamp_sec!)}
                              className="inline-flex items-center gap-1 rounded-lg border border-ink bg-lavender px-2 py-0.5 font-mono text-xs font-semibold hover:bg-teal-deep hover:text-cream"
                            >
                              <Clock className="h-3 w-3" aria-hidden="true" />
                              {formatTimestamp(concept.timestamp_sec)}
                            </button>
                          )}
                        </div>
                        {concept.explanation && (
                          <p className="mt-1.5 text-sm leading-relaxed text-ink-muted">
                            {concept.explanation}
                          </p>
                        )}
                      </li>
                    ))}
                  </ul>
                </section>
              )}

              {structuredNotes.definitions.length > 0 && (
                <section>
                  <h2 className="font-serif text-2xl font-medium">
                    Definitions
                  </h2>
                  <dl className="mt-3 grid gap-2.5 sm:grid-cols-2">
                    {structuredNotes.definitions.map((def, idx) => (
                      <div
                        key={`${def.term}-${idx}`}
                        className="rounded-xl border border-ink/25 bg-cream-soft p-3"
                      >
                        <dt className="text-xs font-bold uppercase tracking-wide text-teal-deep">
                          {def.term}
                        </dt>
                        <dd className="mt-1 text-sm text-ink">
                          {def.definition}
                        </dd>
                      </div>
                    ))}
                  </dl>
                </section>
              )}

              {structuredNotes.viva_questions.length > 0 && (
                <section>
                  <h2 className="font-serif text-2xl font-medium">
                    Exam &amp; Viva Questions
                  </h2>
                  <div className="mt-3 space-y-2.5">
                    {structuredNotes.viva_questions.map((vq, idx) => (
                      <details
                        key={idx}
                        className="group rounded-xl border border-ink bg-cream-soft p-3.5"
                      >
                        <summary className="flex cursor-pointer list-none items-center justify-between gap-2 text-sm font-semibold">
                          <span>
                            Q{idx + 1}. {vq.question}
                          </span>
                          <ChevronDown
                            className="h-4 w-4 shrink-0 transition-transform group-open:rotate-180"
                            aria-hidden="true"
                          />
                        </summary>
                        <p className="mt-2.5 border-t border-ink/15 pt-2.5 text-sm leading-relaxed text-ink-muted">
                          {vq.answer}
                        </p>
                      </details>
                    ))}
                  </div>
                </section>
              )}
            </>
          ) : (
            <p className="text-sm text-ink-muted">
              Structured notes are not available for this lecture yet.
            </p>
          )}

          {/* Personal editable notes */}
          <section className="border-t border-ink/15 pt-5">
            <div className="mb-2 flex items-center justify-between">
              <label
                htmlFor="custom-notes-editor"
                className="font-serif text-2xl font-medium"
              >
                My Personal Notes
              </label>
              <button
                type="button"
                disabled={savingNotes}
                onClick={handleSaveNotes}
                className="editorial-btn-primary inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold"
              >
                {savingNotes ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <Save className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                <span>{savingNotes ? "Saving..." : "Save Notes"}</span>
              </button>
            </div>
            <textarea
              id="custom-notes-editor"
              rows={5}
              value={customNotes}
              onChange={(e) => setCustomNotes(e.target.value)}
              placeholder="Write formulas, mnemonics, or professor exam hints here..."
              className="w-full rounded-xl border-[1.5px] border-ink bg-cream-soft p-3.5 text-sm leading-relaxed"
            />
          </section>
        </div>
      )}

      {/* TAB 2: FLASHCARDS */}
      {tab === "flashcards" && (
        <div className="mt-5">
          {flashcards.length === 0 ? (
            <p className="py-10 text-center text-sm text-ink-muted">
              No flashcards generated for this lecture.
            </p>
          ) : (
            <div className="space-y-4">
              <div className="flex items-center justify-between text-xs font-semibold text-ink-muted">
                <span>
                  Card {cardIdx + 1} of {flashcards.length}
                </span>
                <span>
                  {masteredCount} / {flashcards.length} mastered
                </span>
              </div>

              <button
                type="button"
                onClick={() => setFlipped((prev) => !prev)}
                className={`flex min-h-[220px] w-full flex-col items-center justify-center rounded-2xl border-[1.5px] border-ink p-8 text-center shadow-editorial-sm transition-colors ${
                  flipped
                    ? "bg-teal-deep text-cream"
                    : "bg-cream-soft text-ink hover:bg-lavender-soft"
                }`}
              >
                <span
                  className={`mb-3 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider ${
                    flipped
                      ? "border-cream/40 bg-cream/10 text-lavender"
                      : "border-ink bg-lavender text-ink"
                  }`}
                >
                  {flipped ? "Answer" : "Prompt · Click to flip"}
                </span>
                <p className="font-serif text-2xl font-medium leading-snug">
                  {flipped ? activeCard.back : activeCard.front}
                </p>
              </button>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    aria-label="Previous flashcard"
                    onClick={() => {
                      setFlipped(false);
                      setCardIdx(
                        (prev) => (prev - 1 + flashcards.length) % flashcards.length
                      );
                    }}
                    className="editorial-btn-secondary inline-flex items-center gap-1 px-3 py-2 text-xs font-semibold"
                  >
                    <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                    Prev
                  </button>
                  <button
                    type="button"
                    aria-label="Next flashcard"
                    onClick={() => {
                      setFlipped(false);
                      setCardIdx((prev) => (prev + 1) % flashcards.length);
                    }}
                    className="editorial-btn-secondary inline-flex items-center gap-1 px-3 py-2 text-xs font-semibold"
                  >
                    Next
                    <ChevronRight className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setFlipped((prev) => !prev)}
                    className="editorial-btn-secondary inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold"
                  >
                    <RotateCw className="h-3.5 w-3.5" aria-hidden="true" />
                    Flip
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => handleToggleMastered(activeCard)}
                  className={`inline-flex items-center gap-1.5 rounded-xl border-[1.5px] border-ink px-4 py-2 text-xs font-semibold transition-colors ${
                    activeCard.mastered
                      ? "bg-lavender text-ink"
                      : "bg-cream text-ink-muted hover:bg-cream-soft"
                  }`}
                >
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                  {activeCard.mastered ? "Mastered" : "Mark Mastered"}
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: ASK THIS LECTURE RAG Q&A */}
      {tab === "ask" && (
        <div className="mt-5 flex flex-col">
          <div className="min-h-[260px] max-h-[420px] space-y-3 overflow-y-auto rounded-xl border border-ink/20 bg-cream-soft p-4">
            {chatHistory.length === 0 ? (
              <div className="py-12 text-center text-sm text-ink-muted">
                Ask anything about <strong>{lectureTitle}</strong>. Answers are
                grounded in the transcript with clickable{" "}
                <span className="rounded bg-lavender px-1.5 py-0.5 font-mono text-xs font-semibold text-ink">
                  [MM:SS]
                </span>{" "}
                citations.
              </div>
            ) : (
              chatHistory.map((turn, idx) => (
                <div
                  key={idx}
                  className={`rounded-xl border border-ink p-3.5 text-sm leading-relaxed ${
                    turn.role === "user"
                      ? "ml-8 bg-teal-deep text-cream"
                      : "mr-4 bg-cream text-ink"
                  }`}
                >
                  <p className="mb-1 text-[11px] font-semibold uppercase tracking-wider opacity-75">
                    {turn.role === "user" ? "You" : "CramMate AI"}
                  </p>
                  <div className="whitespace-pre-wrap">
                    {turn.role === "assistant"
                      ? renderAnswerWithTimestamps(turn.text)
                      : turn.text}
                  </div>
                </div>
              ))
            )}
            {asking && (
              <div className="mr-4 flex items-center gap-2 rounded-xl border border-ink bg-cream p-3 text-xs text-ink-muted">
                <Loader2 className="h-3.5 w-3.5 animate-spin text-teal-deep" />
                Searching transcript chunks...
              </div>
            )}
          </div>

          <form onSubmit={handleAskSubmit} className="mt-3 flex gap-2">
            <label htmlFor="ask-lecture-input" className="sr-only">
              Ask a question about this lecture
            </label>
            <textarea
              id="ask-lecture-input"
              rows={2}
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              onKeyDown={handleAskKeyDown}
              placeholder="Ask e.g. 'Explain the example the professor gave for circular wait...'"
              className="flex-1 rounded-xl border-[1.5px] border-ink bg-cream px-3.5 py-2.5 text-sm"
            />
            <button
              type="submit"
              disabled={asking || !question.trim()}
              aria-label="Send question"
              className="editorial-btn-primary inline-flex items-center justify-center px-4"
            >
              <Send className="h-4 w-4" aria-hidden="true" />
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
