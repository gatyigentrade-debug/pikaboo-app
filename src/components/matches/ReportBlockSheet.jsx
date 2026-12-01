import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X, Flag, Ban, AlertTriangle, ChevronRight, ShieldCheck, CheckCircle } from "lucide-react";

const REPORT_REASONS = [
  { label: "Inappropriate messages or photos", emoji: "🚫" },
  { label: "Harassment or bullying", emoji: "⚠️" },
  { label: "Fake profile / catfish", emoji: "🎭" },
  { label: "Underage user", emoji: "🔞" },
  { label: "Spam or scam", emoji: "💸" },
  { label: "Hate speech or racism", emoji: "🚩" },
  { label: "Other", emoji: "📝" },
];

export default function ReportBlockSheet({ matchName, onClose }) {
  const [mode, setMode] = useState(null); // null | "report" | "block" | "done" | "blocked"
  const [selectedReason, setSelectedReason] = useState(null);

  const handleReport = () => {
    setMode("done");
  };

  const handleBlock = () => {
    setMode("blocked");
  };

  const isDone = mode === "done" || mode === "blocked";

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-[60] bg-black/70 backdrop-blur-sm"
        onClick={onClose}
      />
      <motion.div
        initial={{ y: "100%" }}
        animate={{ y: 0 }}
        exit={{ y: "100%" }}
        transition={{ type: "spring", stiffness: 300, damping: 32 }}
        className="fixed bottom-0 left-0 right-0 z-[60] bg-card rounded-t-3xl border-t border-gold/20 max-h-[88vh] overflow-hidden flex flex-col max-w-lg mx-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Handle */}
        <div className="flex justify-center pt-3 pb-1 flex-shrink-0">
          <div className="w-10 h-1 rounded-full bg-border" />
        </div>

        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3 border-b border-white/5 flex-shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-gold/10 border border-gold/20 flex items-center justify-center">
              <ShieldCheck className="w-4 h-4 text-gold" />
            </div>
            <h2 className="font-heading font-bold text-foreground">
              {isDone ? (mode === "blocked" ? "Blocked" : "Report Sent") : "Safety Options"}
            </h2>
          </div>
          <button onClick={onClose} aria-label="Close" className="w-11 h-11 rounded-full bg-white/5 border border-white/10 flex items-center justify-center text-muted-foreground hover:text-foreground transition-colors">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5">
          {/* Done — report */}
          {mode === "done" && (
            <div className="flex flex-col items-center py-8 text-center gap-4">
              <motion.div
                initial={{ scale: 0.8, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                className="w-16 h-16 rounded-full bg-gradient-to-br from-[#F3E5AB] to-[#D4A54A] flex items-center justify-center"
                style={{ boxShadow: "0 0 24px rgba(212,165,74,0.4)" }}
              >
                <CheckCircle className="w-8 h-8 text-[#171717]" />
              </motion.div>
              <div>
                <h3 className="font-heading font-bold text-foreground text-lg">Report submitted 🙏</h3>
                <p className="text-sm text-muted-foreground font-body mt-1 max-w-[280px]">
                  Siyabonga! We'll review <span className="text-foreground font-semibold">{matchName}</span>'s profile and take action. Your safety is our priority.
                </p>
              </div>
              <button
                onClick={onClose}
                className="w-full h-12 rounded-2xl bg-gradient-to-r from-[#F3E5AB] to-[#D4A54A] text-[#171717] font-heading font-bold text-sm active:scale-[0.98] transition-all"
                style={{ boxShadow: "0 8px 24px -8px rgba(212,165,74,0.5)" }}
              >
                Close
              </button>
            </div>
          )}

          {/* Done — blocked */}
          {mode === "blocked" && (
            <div className="flex flex-col items-center py-8 text-center gap-4">
              <motion.div
                initial={{ scale: 0.8, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                className="w-16 h-16 rounded-full bg-destructive/15 border border-destructive/30 flex items-center justify-center"
              >
                <Ban className="w-8 h-8 text-destructive" />
              </motion.div>
              <div>
                <h3 className="font-heading font-bold text-foreground text-lg">{matchName} has been blocked</h3>
                <p className="text-sm text-muted-foreground font-body mt-1 max-w-[280px]">
                  They can no longer see your profile or message you. You've been removed from each other's match lists.
                </p>
              </div>
              <button
                onClick={onClose}
                className="w-full h-12 rounded-2xl bg-secondary border border-white/10 text-foreground font-heading font-bold text-sm hover:bg-secondary/80 transition-colors"
              >
                Done
              </button>
            </div>
          )}

          {/* Main options */}
          {mode === null && (
            <div className="space-y-3">
              <div className="flex items-start gap-2.5 p-3.5 rounded-2xl border border-gold/15 mb-4" style={{ background: "linear-gradient(135deg, rgba(212,165,74,0.06), rgba(42,10,59,0.12))" }}>
                <AlertTriangle className="w-4 h-4 text-gold mt-0.5 flex-shrink-0" />
                <p className="text-xs text-muted-foreground font-body">
                  Your report is confidential. <span className="text-foreground font-semibold">{matchName}</span> won't know you reported them. We take all reports seriously.
                </p>
              </div>

              <button
                onClick={() => setMode("report")}
                className="w-full flex items-center gap-3 p-4 rounded-2xl border border-white/10 bg-secondary/40 hover:border-gold/40 hover:bg-secondary/70 transition-all text-left"
              >
                <div className="w-11 h-11 rounded-xl bg-gold/10 border border-gold/20 flex items-center justify-center flex-shrink-0">
                  <Flag className="w-5 h-5 text-gold" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-heading font-bold text-foreground text-sm">Report {matchName}</p>
                  <p className="text-xs text-muted-foreground font-body mt-0.5">Flag inappropriate behavior</p>
                </div>
                <ChevronRight className="w-4 h-4 text-muted-foreground flex-shrink-0" />
              </button>

              <button
                onClick={handleBlock}
                className="w-full flex items-center gap-3 p-4 rounded-2xl border border-destructive/20 bg-destructive/10 hover:bg-destructive/15 transition-all text-left"
              >
                <div className="w-11 h-11 rounded-xl bg-destructive/15 border border-destructive/30 flex items-center justify-center flex-shrink-0">
                  <Ban className="w-5 h-5 text-destructive" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-heading font-bold text-destructive text-sm">Block {matchName}</p>
                  <p className="text-xs text-muted-foreground font-body mt-0.5">Remove & prevent all contact</p>
                </div>
                <ChevronRight className="w-4 h-4 text-destructive/70 flex-shrink-0" />
              </button>
            </div>
          )}

          {/* Report reason selection */}
          {mode === "report" && (
            <div className="space-y-2">
              <p className="text-sm font-heading font-bold text-foreground mb-3">
                What's the reason? 🤔
              </p>
              {REPORT_REASONS.map((r) => (
                <button
                  key={r.label}
                  onClick={() => setSelectedReason(r.label)}
                  className={`w-full flex items-center gap-3 p-3.5 rounded-2xl border transition-all text-left ${
                    selectedReason === r.label
                      ? "border-gold/50 bg-gold/10 text-foreground"
                      : "border-white/10 bg-secondary/40 text-muted-foreground hover:border-white/20 hover:bg-secondary/70"
                  }`}
                >
                  <span className="text-base flex-shrink-0">{r.emoji}</span>
                  <span className="flex-1 text-sm font-body">{r.label}</span>
                  <div className={`w-4 h-4 rounded-full border-2 flex items-center justify-center flex-shrink-0 transition-colors ${
                    selectedReason === r.label ? "border-gold bg-gold" : "border-muted-foreground/40"
                  }`}>
                    {selectedReason === r.label && <div className="w-1.5 h-1.5 rounded-full bg-[#171717]" />}
                  </div>
                </button>
              ))}

              <div className="pt-3 space-y-2">
                <button
                  className="w-full h-12 rounded-2xl bg-gradient-to-r from-[#F3E5AB] to-[#D4A54A] text-[#171717] font-heading font-bold text-sm disabled:opacity-35 disabled:cursor-not-allowed active:scale-[0.98] transition-all"
                  style={{ boxShadow: selectedReason ? "0 8px 24px -8px rgba(212,165,74,0.5)" : undefined }}
                  disabled={!selectedReason}
                  onClick={handleReport}
                >
                  Submit Report
                </button>
                <button
                  className="w-full h-11 rounded-2xl bg-transparent text-muted-foreground font-heading font-semibold text-sm hover:text-foreground transition-colors"
                  onClick={() => setMode(null)}
                >
                  Back
                </button>
              </div>
            </div>
          )}
        </div>
        <div className="h-2 flex-shrink-0" />
      </motion.div>
    </AnimatePresence>
  );
}