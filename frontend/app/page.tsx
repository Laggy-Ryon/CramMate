import Link from "next/link";
import { Mic, BookOpen, Search, ArrowRight, Globe2 } from "lucide-react";
import { DemoSignInButton, LandingPreview } from "@/components/LandingPreview";

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-cream text-ink">
      {/* Top Editorial Header */}
      <header className="border-b-[1.5px] border-ink bg-teal-deep text-cream">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <Link
            href="/"
            className="font-serif text-2xl font-semibold tracking-tight text-cream"
          >
            CramMate
          </Link>
          <nav aria-label="Primary" className="flex items-center gap-3">
            <Link
              href="/login"
              className="rounded-xl border border-cream/40 px-4 py-2 text-sm font-medium text-cream transition-colors hover:bg-cream/10"
            >
              Sign in
            </Link>
            <DemoSignInButton label="Try Demo" variant="cream" className="!py-2 !px-4" />
          </nav>
        </div>
      </header>

      <main>
        {/* Wispr Flow Deep Forest Teal Hero */}
        <section className="border-b-[1.5px] border-ink bg-teal-deep px-6 pb-20 pt-14 text-cream">
          <div className="mx-auto max-w-6xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-ink bg-lavender px-3.5 py-1 text-xs font-semibold text-ink">
              <Globe2 className="h-3.5 w-3.5" aria-hidden="true" />
              Multilingual Lecture Intelligence · Voice in Motion
            </div>

            <div className="mt-6 grid items-center gap-10 lg:grid-cols-12">
              <div className="lg:col-span-6">
                <h1 className="font-serif text-4xl font-normal leading-[1.08] tracking-tight text-cream sm:text-6xl">
                  Every spoken lecture, turned into{" "}
                  <span className="italic text-lavender">searchable</span>{" "}
                  clarity.
                </h1>
                <p className="mt-5 max-w-xl text-base leading-relaxed text-cream/90 sm:text-lg">
                  Record live classes or upload audio in 90+ languages. CramMate
                  transcribes with exact timestamps, structures exam-ready notes
                  and flashcards, and lets you jump straight to the exact second
                  a topic was taught.
                </p>

                <div className="mt-8 flex flex-wrap items-center gap-3">
                  <Link
                    href="/login"
                    className="inline-flex items-center gap-2 rounded-xl border-[1.5px] border-ink bg-lavender px-6 py-3 text-sm font-semibold text-ink shadow-editorial-sm transition-transform hover:-translate-y-0.5"
                  >
                    <span>Start Studying Free</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                  <DemoSignInButton label="Try Live Demo Workspace" variant="cream" />
                </div>
              </div>

              <div className="lg:col-span-6">
                <LandingPreview />
              </div>
            </div>
          </div>
        </section>

        {/* Warm Cream Editorial Workflow Cards */}
        <section className="mx-auto max-w-6xl px-6 py-16">
          <div className="mb-10 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-widest text-teal-deep">
                Built for Real Lectures
              </p>
              <h2 className="mt-1 font-serif text-3xl font-medium text-ink sm:text-4xl">
                From raw audio to active recall in three calm steps.
              </h2>
            </div>
          </div>

          <div className="grid gap-6 md:grid-cols-3">
            <article className="editorial-card flex flex-col justify-between p-6 shadow-editorial-sm">
              <div>
                <div className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-ink bg-lavender">
                  <Mic className="h-5 w-5 text-ink" aria-hidden="true" />
                </div>
                <h3 className="mt-4 font-serif text-2xl font-medium">
                  1. Capture Anywhere
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-ink-muted">
                  Record live with a real-time audio waveform or drop in MP3,
                  WAV, or M4A files up to 25 MB. Auto-detects English, Hindi,
                  Spanish, and 90+ languages.
                </p>
              </div>
              <p className="mt-5 font-mono text-xs font-semibold text-teal-deep">
                Groq Whisper · Timestamped Segments
              </p>
            </article>

            <article className="editorial-card flex flex-col justify-between p-6 shadow-editorial-sm">
              <div>
                <div className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-ink bg-teal-deep text-cream">
                  <BookOpen className="h-5 w-5" aria-hidden="true" />
                </div>
                <h3 className="mt-4 font-serif text-2xl font-medium">
                  2. Study Without Friction
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-ink-muted">
                  Click any transcript line to jump the audio there. Review AI
                  summaries, viva questions, flip-card decks, and export clean
                  Markdown notes.
                </p>
              </div>
              <p className="mt-5 font-mono text-xs font-semibold text-teal-deep">
                Synced Player · Flashcards · .md Export
              </p>
            </article>

            <article className="editorial-card flex flex-col justify-between p-6 shadow-editorial-sm">
              <div>
                <div className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-ink bg-cream-soft">
                  <Search className="h-5 w-5 text-teal-deep" aria-hidden="true" />
                </div>
                <h3 className="mt-4 font-serif text-2xl font-medium">
                  3. Ask &amp; Search by Meaning
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-ink-muted">
                  Press <kbd className="rounded border border-ink px-1.5 py-0.5 text-xs">Cmd+K</kbd>{" "}
                  to run hybrid semantic + keyword search across every course,
                  or ask a lecture questions with clickable timestamp citations.
                </p>
              </div>
              <p className="mt-5 font-mono text-xs font-semibold text-teal-deep">
                pgvector + Postgres FTS · Grounded RAG
              </p>
            </article>
          </div>
        </section>
      </main>

      <footer className="border-t border-ink/20 bg-cream-soft px-6 py-6 text-center text-xs text-ink-muted">
        CramMate · Built with Next.js, FastAPI, Groq Whisper, Gemini &amp; Supabase pgvector
      </footer>
    </div>
  );
}
