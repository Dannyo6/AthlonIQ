import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { X, Send, ArrowRight, Bot, User, Loader2, AlertTriangle } from "lucide-react";
import { useAthloniqState } from "@/hooks/useAthloniqState";
import { sendCoachChatTurn } from "@/services/api";
import type { EpistemicCoachMessage } from "@/types";

export interface AskCoachSheetProps {
  isOpen: boolean;
  onClose: () => void;
}

const QUICK_ASK_PROMPTS = [
  "What should I focus on in today's session?",
  "How is my protein tracking today?",
  "Should I push load or deload today?",
];

export const AskCoachSheet: React.FC<AskCoachSheetProps> = ({ isOpen, onClose }) => {
  const { coachMessages, addCoachMessage, getCoachingSnapshot } = useAthloniqState();
  const [prompt, setPrompt] = useState("");
  const [sending, setSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const recentMessages = coachMessages.slice(-4);

  const handleSubmitPrompt = async (textToSend: string) => {
    const trimmed = textToSend.trim();
    if (!trimmed || sending) return;

    setErrorMsg(null);
    setPrompt("");
    const userMsg: EpistemicCoachMessage = {
      id: `${Date.now()}-user`,
      sender: "athlete",
      text: trimmed,
      timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
    };
    addCoachMessage(userMsg);
    setSending(true);

    try {
      const snapshot = getCoachingSnapshot();
      const response = await sendCoachChatTurn(trimmed, snapshot);
      const replyMsg: EpistemicCoachMessage = {
        id: `${Date.now()}-coach`,
        sender: "coach",
        text: response.reply_markdown,
        timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        toolsUsed: response.tools_used,
        factsFromTools: response.facts_from_tools,
        appCalculations: response.app_calculations,
        recommendations: response.recommendations,
        missingOrUncertain: response.missing_or_uncertain,
        proposedAction: response.proposed_action
          ? {
              ...response.proposed_action,
              payload: response.proposed_action.payload ?? {},
              status: "pending",
            }
          : null,
      };
      addCoachMessage(replyMsg);
    } catch {
      setErrorMsg("Unable to reach AI Coach right now. Check connection and try again.");
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end items-end md:items-stretch">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-athloniq-dark/80 backdrop-blur-sm"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Side Drawer (Desktop md+) / Bottom Sheet (< md) */}
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="ask-coach-title"
        className="relative z-10 w-full md:w-[400px] max-h-[85dvh] md:max-h-none md:h-full bg-athloniq-card border-t md:border-t-0 md:border-l border-athloniq-border rounded-t-2xl md:rounded-none flex flex-col shadow-2xl motion-enter"
      >
        <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-athloniq-border">
          <div>
            <h2
              id="ask-coach-title"
              className="font-display text-2xl font-bold text-white tracking-[0.015em] leading-none"
            >
              Ask Coach
            </h2>
            <p className="text-xs text-slate-400 mt-1">
              Quick guidance grounded in your logged data
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Ask Coach"
            className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl text-slate-400 hover:text-white hover:bg-athloniq-surface transition-colors"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {/* Conversation Feed or Starter Prompts */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {recentMessages.length === 0 ? (
            <div className="space-y-3">
              <p className="text-xs text-slate-400 leading-relaxed">
                Ask about today&apos;s workout targets, protein pacing, or fatigue recovery without leaving your current page.
              </p>
              <div className="space-y-2">
                {QUICK_ASK_PROMPTS.map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => void handleSubmitPrompt(q)}
                    className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl bg-athloniq-well border border-athloniq-border hover:border-athloniq-lime/45 text-left text-xs text-slate-200 transition-colors cursor-pointer"
                  >
                    {q}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="space-y-3" role="log" aria-live="polite">
              {recentMessages.map((m) => (
                <div
                  key={m.id}
                  className={`flex items-start gap-2.5 ${
                    m.sender === "athlete" ? "flex-row-reverse" : "flex-row"
                  }`}
                >
                  <div
                    className={`h-8 w-8 rounded-lg flex items-center justify-center shrink-0 ${
                      m.sender === "athlete"
                        ? "bg-athloniq-lime/15 text-athloniq-lime border border-athloniq-lime/30"
                        : "bg-emerald-500/15 text-emerald-300 border border-emerald-500/30"
                    }`}
                    aria-hidden="true"
                  >
                    {m.sender === "athlete" ? (
                      <User className="h-4 w-4" />
                    ) : (
                      <Bot className="h-4 w-4" />
                    )}
                  </div>
                  <div className="rounded-xl px-3.5 py-2.5 text-xs leading-relaxed bg-athloniq-well border border-athloniq-border text-slate-200 max-w-[85%]">
                    {m.text}
                  </div>
                </div>
              ))}
              {sending && (
                <div className="flex items-center gap-2 text-xs text-slate-400">
                  <Loader2 className="h-4 w-4 animate-spin text-athloniq-lime" aria-hidden="true" />
                  <span>Reviewing your logged context...</span>
                </div>
              )}
            </div>
          )}

          {errorMsg && (
            <div
              role="alert"
              className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs flex items-start gap-2"
            >
              <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{errorMsg}</span>
            </div>
          )}
        </div>

        {/* Footer Input & Full History Link */}
        <div className="border-t border-athloniq-border p-4 space-y-3 bg-athloniq-card">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void handleSubmitPrompt(prompt);
            }}
            className="flex items-center gap-2"
          >
            <label htmlFor="ask-coach-input" className="sr-only">
              Ask coach prompt
            </label>
            <input
              id="ask-coach-input"
              name="prompt"
              type="text"
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="Ask about training or fuel..."
              disabled={sending}
              className="flex-1 min-h-[44px] bg-athloniq-well border border-athloniq-border rounded-xl px-3.5 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-athloniq-lime"
            />
            <button
              type="submit"
              disabled={!prompt.trim() || sending}
              aria-label="Send question to coach"
              className="min-h-[44px] min-w-[44px] px-3.5 rounded-xl bg-athloniq-lime hover:bg-athloniq-lime-hover text-athloniq-dark font-bold text-xs inline-flex items-center justify-center disabled:opacity-50 cursor-pointer"
            >
              <Send className="h-4 w-4" aria-hidden="true" />
            </button>
          </form>

          <Link
            to="/coach"
            onClick={onClose}
            className="min-h-[44px] w-full px-3 rounded-xl border border-athloniq-border hover:border-athloniq-lime/40 text-xs font-semibold text-slate-300 hover:text-white inline-flex items-center justify-between transition-colors"
          >
            <span>Open full history</span>
            <ArrowRight className="h-4 w-4 text-athloniq-lime shrink-0" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </div>
  );
};
