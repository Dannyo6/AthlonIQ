import React, { useState } from "react";
import { useAuth } from "./AuthContext";
import { BRAND_CONFIG } from "@/config/brand";
import { BrandMark } from "@/components/ui/BrandMark";
import {
  Mail,
  Lock,
  User,
  Eye,
  EyeOff,
  ArrowRight,
  AlertCircle,
  CheckCircle2,
  Loader2,
  KeyRound,
  RotateCcw,
} from "lucide-react";

type AuthMode = "signin" | "signup" | "reset";

export const SignInView: React.FC = () => {
  const { signIn, signUp, resetPassword } = useAuth();

  const [mode, setMode] = useState<AuthMode>("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [errorType, setErrorType] = useState<"validation" | "rate_limit" | "network" | "auth" | null>(null);
  const [checkEmailMessage, setCheckEmailMessage] = useState<string | null>(null);

  const validateForm = (): boolean => {
    setErrorMessage(null);
    setErrorType(null);

    const emailTrimmed = email.trim();
    if (!emailTrimmed) {
      setErrorMessage("Email address is required.");
      setErrorType("validation");
      return false;
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(emailTrimmed)) {
      setErrorMessage("Please enter a valid email address.");
      setErrorType("validation");
      return false;
    }

    if (mode !== "reset") {
      if (!password) {
        setErrorMessage("Password is required.");
        setErrorType("validation");
        return false;
      }
      if (password.length < 6) {
        setErrorMessage("Password must be at least 6 characters.");
        setErrorType("validation");
        return false;
      }
    }

    return true;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateForm()) return;

    setLoading(true);
    setErrorMessage(null);
    setErrorType(null);
    setCheckEmailMessage(null);

    try {
      if (mode === "signin") {
        const { error } = await signIn(email, password);
        if (error) {
          handleAuthError(error);
        }
      } else if (mode === "signup") {
        const { error, needsEmailConfirmation } = await signUp(email, password, fullName);
        if (error) {
          handleAuthError(error);
        } else if (needsEmailConfirmation) {
          setCheckEmailMessage(
            "Account created! Please check your email to confirm your account before signing in."
          );
        }
      } else if (mode === "reset") {
        const { error } = await resetPassword(email);
        if (error) {
          handleAuthError(error);
        } else {
          setCheckEmailMessage(
            "Password reset link sent! Check your inbox to set a new password."
          );
        }
      }
    } catch (err: any) {
      if (!navigator.onLine || err?.message?.includes("fetch") || err?.message?.includes("network")) {
        setErrorMessage("Network failure. Please verify your internet connection and try again.");
        setErrorType("network");
      } else {
        setErrorMessage(err?.message || "An unexpected error occurred.");
        setErrorType("auth");
      }
    } finally {
      setLoading(false);
    }
  };

  const handleAuthError = (error: any) => {
    const msg = error.message || "Authentication failed.";
    const status = error.status;

    if (status === 429 || msg.toLowerCase().includes("rate limit") || msg.toLowerCase().includes("too many requests")) {
      setErrorMessage("Rate limit reached. Please wait a minute before attempting again.");
      setErrorType("rate_limit");
    } else if (!navigator.onLine || msg.toLowerCase().includes("network") || msg.toLowerCase().includes("failed to fetch")) {
      setErrorMessage("Network failure: Unable to communicate with Supabase. Check your connection.");
      setErrorType("network");
    } else if (msg.toLowerCase().includes("invalid login credentials")) {
      setErrorMessage("Invalid email or password. Please verify your credentials.");
      setErrorType("auth");
    } else {
      setErrorMessage(msg);
      setErrorType("auth");
    }
  };

  const switchMode = (nextMode: AuthMode) => {
    setMode(nextMode);
    setErrorMessage(null);
    setErrorType(null);
    setCheckEmailMessage(null);
  };

  return (
    <div className="min-h-screen text-slate-100 flex flex-col justify-between relative z-10 overflow-x-clip font-sans">
      {/* Full-Bleed Top Header Bar floating above <DitherBackdrop /> */}
      <header className="w-full max-w-[1440px] mx-auto px-5 sm:px-8 pt-5 sm:pt-7 flex items-center justify-between gap-4 shrink-0 relative z-10">
        <div className="flex items-center gap-2.5 shrink-0">
          <BrandMark size="md" />
          <span className="font-display text-xl sm:text-2xl font-bold tracking-[0.015em] text-white leading-none">
            {BRAND_CONFIG.name}
          </span>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 text-xs sm:text-sm shrink-0">
          {mode === "signin" ? (
            <>
              <span className="text-slate-400">New here?</span>
              <button
                type="button"
                onClick={() => switchMode("signup")}
                className="min-h-[44px] px-2 inline-flex items-center font-semibold text-athloniq-lime hover:text-athloniq-lime-hover cursor-pointer transition-colors"
              >
                Create account
              </button>
            </>
          ) : (
            <>
              <span className="text-slate-400">Already have an account?</span>
              <button
                type="button"
                onClick={() => switchMode("signin")}
                className="min-h-[44px] px-2 inline-flex items-center font-semibold text-athloniq-lime hover:text-athloniq-lime-hover cursor-pointer transition-colors"
              >
                Sign in
              </button>
            </>
          )}
        </div>
      </header>

      {/* Centered Borderless Nocturnal Form Column */}
      <main className="flex-1 flex items-center justify-center w-full max-w-[380px] mx-auto px-5 py-10 relative z-10">
        <div className="w-full motion-enter">
          <div className="text-left mb-7">
            <h1
              id="page-heading"
              tabIndex={-1}
              className="font-display text-4xl sm:text-[42px] font-bold leading-none tracking-[0.015em] text-white focus:outline-none"
            >
              {mode === "signin"
                ? "Welcome back"
                : mode === "signup"
                ? "Create your account"
                : "Reset password"}
            </h1>
            <p className="text-sm text-slate-400 mt-2">
              Train with precision. Recover with clarity.
            </p>
          </div>

          {checkEmailMessage ? (
            <div className="py-4 space-y-4 motion-enter">
              <div className="flex items-start gap-3 p-4 rounded-xl bg-athloniq-well/90 surface-well border border-athloniq-lime/30">
                <CheckCircle2
                  className="h-5 w-5 text-athloniq-lime shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <div className="space-y-1">
                  <h2 className="font-display text-xl font-bold text-white leading-tight">
                    Check your email
                  </h2>
                  <p className="text-xs text-slate-300 leading-relaxed">{checkEmailMessage}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => switchMode("signin")}
                className="w-full min-h-[44px] py-2.5 px-4 bg-athloniq-surface hover:bg-athloniq-surface-alt border border-athloniq-border text-white font-semibold text-sm rounded-xl transition-colors cursor-pointer"
              >
                Back to Sign in
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4" noValidate>
              {errorMessage && (
                <div
                  role="alert"
                  className={`p-3 rounded-xl border text-xs flex items-start gap-2.5 motion-enter ${
                    errorType === "rate_limit"
                      ? "bg-amber-500/10 border-amber-500/30 text-amber-300"
                      : errorType === "network"
                      ? "bg-athloniq-lime/10 border-athloniq-lime/30 text-athloniq-lime"
                      : "bg-rose-500/10 border-rose-500/30 text-rose-300"
                  }`}
                >
                  <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
                  <span className="leading-snug">{errorMessage}</span>
                </div>
              )}

              {mode === "signup" && (
                <div className="space-y-1.5">
                  <label
                    htmlFor="auth-fullname"
                    className="text-xs font-medium text-slate-300 block"
                  >
                    Athlete name
                  </label>
                  <div className="relative">
                    <User
                      className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                      aria-hidden="true"
                    />
                    <input
                      id="auth-fullname"
                      name="fullName"
                      type="text"
                      autoComplete="name"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Alex Mercer"
                      disabled={loading}
                      className="bg-athloniq-well/90 surface-well w-full min-h-[44px] border border-athloniq-border/80 rounded-xl pl-10 pr-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-athloniq-lime/70 focus:ring-2 focus:ring-athloniq-lime/30"
                    />
                  </div>
                </div>
              )}

              <div className="space-y-1.5">
                <label
                  htmlFor="auth-email"
                  className="text-xs font-medium text-slate-300 block"
                >
                  Email address
                </label>
                <div className="relative">
                  <Mail
                    className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    id="auth-email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="athlete@domain.com"
                    disabled={loading}
                    required
                    aria-invalid={errorType === "validation" && !email.trim() ? true : undefined}
                    className="bg-athloniq-well/90 surface-well w-full min-h-[44px] border border-athloniq-border/80 rounded-xl pl-10 pr-3.5 py-2.5 text-sm text-white tabular-nums placeholder-slate-500 focus:outline-none focus:border-athloniq-lime/70 focus:ring-2 focus:ring-athloniq-lime/30"
                  />
                </div>
              </div>

              {mode !== "reset" && (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <label
                      htmlFor="auth-password"
                      className="text-xs font-medium text-slate-300 block"
                    >
                      Password
                    </label>
                    {mode === "signin" && (
                      <button
                        type="button"
                        onClick={() => switchMode("reset")}
                        className="min-h-[44px] px-1 -my-2.5 inline-flex items-center text-xs font-medium text-athloniq-lime hover:text-athloniq-lime-hover cursor-pointer transition-colors"
                      >
                        Forgot password?
                      </button>
                    )}
                  </div>
                  <div className="relative">
                    <Lock
                      className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                      aria-hidden="true"
                    />
                    <input
                      id="auth-password"
                      name="password"
                      type={showPassword ? "text" : "password"}
                      autoComplete={mode === "signin" ? "current-password" : "new-password"}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Enter your password"
                      disabled={loading}
                      required
                      minLength={6}
                      aria-invalid={
                        errorType === "validation" && password.length < 6 ? true : undefined
                      }
                      className="bg-athloniq-well/90 surface-well w-full min-h-[44px] border border-athloniq-border/80 rounded-xl pl-10 pr-12 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-athloniq-lime/70 focus:ring-2 focus:ring-athloniq-lime/30"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      disabled={loading}
                      aria-label={showPassword ? "Hide password" : "Show password"}
                      aria-pressed={showPassword}
                      className="absolute right-0 top-1/2 -translate-y-1/2 min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-400 hover:text-white cursor-pointer transition-colors"
                    >
                      {showPassword ? (
                        <EyeOff className="h-4 w-4" aria-hidden="true" />
                      ) : (
                        <Eye className="h-4 w-4" aria-hidden="true" />
                      )}
                    </button>
                  </div>
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="tactile-press w-full min-h-[48px] mt-2 px-4 py-3 rounded-xl bg-athloniq-lime hover:bg-athloniq-lime-hover text-athloniq-dark font-semibold text-sm btn-lime-glow flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
              >
                {loading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    <span>Processing...</span>
                  </>
                ) : mode === "signin" ? (
                  <>
                    <span>Sign in</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </>
                ) : mode === "signup" ? (
                  <>
                    <span>Create account</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </>
                ) : (
                  <>
                    <KeyRound className="h-4 w-4" aria-hidden="true" />
                    <span>Send reset link</span>
                  </>
                )}
              </button>

              {mode === "reset" && (
                <div className="text-center pt-1">
                  <button
                    type="button"
                    onClick={() => switchMode("signin")}
                    className="min-h-[44px] px-3 text-xs text-slate-300 hover:text-white inline-flex items-center justify-center gap-1.5 mx-auto cursor-pointer"
                  >
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Return to Sign in</span>
                  </button>
                </div>
              )}
            </form>
          )}
        </div>
      </main>

      <div className="h-6 shrink-0" aria-hidden="true" />
    </div>
  );
};
