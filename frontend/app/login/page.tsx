"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, ArrowLeft, Loader2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { DemoSignInButton } from "@/components/LandingPreview";
import { useToast } from "@/components/ToastProvider";

export default function LoginPage() {
  const router = useRouter();
  const { showToast } = useToast();
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [oauthLoading, setOauthLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleEmailAuth = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSubmitting(true);

    try {
      const supabase = createClient();
      if (mode === "signin") {
        const { error } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (error) throw error;
        router.push("/dashboard");
        router.refresh();
      } else {
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            emailRedirectTo: `${window.location.origin}/auth/callback`,
          },
        });
        if (error) throw error;
        if (data.session) {
          router.push("/dashboard");
          router.refresh();
        } else {
          showToast(
            "Check your inbox to confirm your email address, then sign in.",
            "success"
          );
          setMode("signin");
        }
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Authentication failed."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setErrorMsg(null);
    setOauthLoading(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: `${window.location.origin}/auth/callback`,
        },
      });
      if (error) throw error;
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Could not start Google sign-in."
      );
      setOauthLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-cream text-ink">
      <header className="px-6 py-5">
        <Link
          href="/"
          className="inline-flex items-center gap-2 text-sm font-medium text-ink-muted hover:text-ink"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to CramMate
        </Link>
      </header>

      <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-6 pb-16">
        <div className="editorial-card p-7 shadow-editorial">
          <div className="mb-6">
            <span className="inline-block rounded-full border border-ink bg-lavender px-3 py-0.5 text-xs font-semibold">
              Study Workspace
            </span>
            <h1 className="mt-3 font-serif text-3xl font-medium">
              {mode === "signin" ? "Welcome back" : "Create your notebook"}
            </h1>
            <p className="mt-1 text-sm text-ink-muted">
              Sign in with Google, email, or jump straight into the pre-loaded
              demo.
            </p>
          </div>

          {/* 1-Click Recruiter Demo */}
          <DemoSignInButton
            label="1-Click Demo Workspace"
            variant="primary"
            className="w-full"
          />

          <div className="my-5 flex items-center gap-3 text-xs font-medium uppercase tracking-wider text-ink-muted">
            <span className="h-px flex-1 bg-ink/20" />
            <span>or</span>
            <span className="h-px flex-1 bg-ink/20" />
          </div>

          {/* Google OAuth */}
          <button
            type="button"
            onClick={handleGoogleSignIn}
            disabled={oauthLoading}
            className="editorial-btn-secondary flex w-full items-center justify-center gap-2.5 px-4 py-2.5 text-sm font-semibold"
          >
            {oauthLoading ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="#1A1A1A"
                  d="M21.35 11.1h-9.17v2.73h6.51c-.33 3.81-3.5 5.44-6.5 5.44C8.36 19.27 5 16.25 5 12c0-4.1 3.2-7.27 7.2-7.27c3.09 0 4.9 1.97 4.9 1.97L19 4.72S16.56 2 12.1 2C6.42 2 2.03 6.8 2.03 12c0 5.05 4.13 10 10.22 10c5.35 0 9.25-3.67 9.25-9.09c0-1.15-.15-1.81-.15-1.81"
                />
              </svg>
            )}
            <span>Continue with Google</span>
          </button>

          {/* Sign in / Sign up mode toggle */}
          <div
            className="mt-6 grid grid-cols-2 rounded-xl border border-ink bg-cream-soft p-1"
            role="tablist"
            aria-label="Authentication mode"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mode === "signin"}
              onClick={() => {
                setMode("signin");
                setErrorMsg(null);
              }}
              className={`rounded-lg py-1.5 text-xs font-semibold transition-colors ${
                mode === "signin" ? "bg-teal-deep text-cream" : "text-ink-muted"
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === "signup"}
              onClick={() => {
                setMode("signup");
                setErrorMsg(null);
              }}
              className={`rounded-lg py-1.5 text-xs font-semibold transition-colors ${
                mode === "signup" ? "bg-teal-deep text-cream" : "text-ink-muted"
              }`}
            >
              Create Account
            </button>
          </div>

          <form onSubmit={handleEmailAuth} className="mt-5 space-y-4">
            <div>
              <label
                htmlFor="auth-email"
                className="mb-1.5 block text-sm font-semibold"
              >
                Email address
              </label>
              <input
                id="auth-email"
                name="email"
                type="email"
                autoComplete="username"
                spellCheck={false}
                enterKeyHint="next"
                required
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (errorMsg) setErrorMsg(null);
                }}
                placeholder="you@university.edu"
                className="w-full rounded-xl border-[1.5px] border-ink bg-cream px-3.5 py-2.5 text-base text-ink placeholder:text-ink-muted/60"
              />
            </div>

            <div>
              <label
                htmlFor="auth-password"
                className="mb-1.5 block text-sm font-semibold"
              >
                Password
              </label>
              <div className="relative">
                <input
                  id="auth-password"
                  name="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete={
                    mode === "signin" ? "current-password" : "new-password"
                  }
                  minLength={6}
                  enterKeyHint="done"
                  required
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (errorMsg) setErrorMsg(null);
                  }}
                  placeholder="At least 6 characters"
                  className="w-full rounded-xl border-[1.5px] border-ink bg-cream py-2.5 pl-3.5 pr-11 text-base text-ink placeholder:text-ink-muted/60"
                />
                <button
                  type="button"
                  aria-pressed={showPassword}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-ink-muted hover:text-ink"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Eye className="h-4 w-4" aria-hidden="true" />
                  )}
                </button>
              </div>
            </div>

            {errorMsg && (
              <div
                role="alert"
                className="rounded-xl border border-ink bg-lavender px-3.5 py-2.5 text-xs font-medium text-ink"
              >
                {errorMsg}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="editorial-btn-primary flex w-full items-center justify-center gap-2 px-4 py-3 text-sm font-semibold"
            >
              {submitting && (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              )}
              <span>
                {submitting
                  ? "Please wait..."
                  : mode === "signin"
                  ? "Sign In"
                  : "Create Account"}
              </span>
            </button>
          </form>
        </div>
      </main>
    </div>
  );
}
