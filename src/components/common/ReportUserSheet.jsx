import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X, Flag, CheckCircle, ShieldAlert } from "lucide-react";

const REASONS = [
  { id: "fake", label: "Fake profile or catfishing", emoji: "🎭" },
  { id: "inappropriate", label: "Inappropriate photos or content", emoji: "🚫" },
  { id: "harassment", label: "Harassment or threatening messages", emoji: "⚠️" },
  { id: "spam", label: "Spam or scam", emoji: "💸" },
  { id: "underage", label: "Appears to be underage", emoji: "🔞" },
  { id: "other", label: "Other", emoji: "📝" },
];

export default function ReportUserSheet({ profileName, onClose }) {
  const [selected, setSelected] = useState(null);
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = () => {
    if (!selected) return;
    // In production: persist a report record via entity
    setSubmitted(true);
  };

  return (
    <>
      <motion.div
        initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
        className="fixed inset-0 z-[80] bg-black/70 backdrop-blur-sm"
        onClick={onClose}
      />
      <motion.div
        initial={{ y: "100%" }} animate={{ y: 0 }} exit={{ y: "100%" }}
        transition={{ type: "spring", stiffness: 300, damping: 32 }}
        className="fixed bottom-0 left-0 right-0 z-[80] bg-card rounded-t-3xl border-t border-gold/20 overscroll-y-contain max-w-lg mx-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex justify-center pt-3 pb-1">
          <div className="w-10 h-1 rounded-full bg-border" />
        </div>

        <div className="flex items-center justify-between px-5 py-3 border-b border-white/5">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-destructive/10 border border-destructive/20 flex items-center justify-center">
              <Flag className="w-4 h-4 text-destructive" />
            </div>
            <div>
              <h2 className="font-heading font-bold text-foreground text-base leading-tight">
                {submitted ? "Report Submitted" : `Report ${profileName || "Profile"}`}
              </h2>
              <p className="text-xs text-muted-foreground font-body">Keeping PikaBoo safe</p>
            </div>
          </div>
          <button onClick={onClose} aria-label="Close" className="w-11 h-11 rounded-full bg-white/5 border border-white/10 flex items-center justify-center text-muted-foreground hover:text-foreground transition-colors">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5">
          {submitted ? (
            <div className="flex flex-col items-center gap-3 py-8 text-center">
              <motion.div
                initial={{ scale: 0.8, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                className="w-16 h-16 rounded-full bg-gradient-to-br from-[#F3E5AB] to-[#D4A54A] flex items-center justify-center"
                style={{ boxShadow: "0 0 24px rgba(212,165,74,0.4)" }}
              >
                <CheckCircle className="w-8 h-8 text-[#171717]" />
              </motion.div>
              <p className="font-heading font-bold text-foreground text-lg">Thanks for keeping PikaBoo safe</p>
              <p className="text-sm text-muted-foreground font-body max-w-[260px]">
                Our team will review this report. We take all reports seriously.
              </p>
              <button
                onClick={onClose}
                className="mt-2 px-6 h-11 rounded-2xl bg-secondary border border-white/10 text-foreground text-sm font-heading font-semibold hover:bg-secondary/80 transition-colors"
              >
                Done
              </button>
            </div>
          ) : (
            <>
              <div className="flex items-start gap-2.5 mb-4 rounded-2xl px-3.5 py-3 border border-gold/15" style={{ background: "linear-gradient(135deg, rgba(212,165,74,0.06), rgba(42,10,59,0.12))" }}>
                <ShieldAlert className="w-4 h-4 text-gold mt-0.5 flex-shrink-0" />
                <p className="text-xs text-muted-foreground font-body">
                  Why are you reporting this profile? Reports are anonymous and reviewed within 24 hours.
                </p>
              </div>

              <div className="space-y-2 mb-5">
                {REASONS.map((r) => (
                  <button
                    key={r.id}
                    onClick={() => setSelected(r.id)}
                    className={`w-full flex items-center gap-3 px-4 py-3 rounded-2xl border text-sm font-body transition-all ${
                      selected === r.id
                        ? "border-destructive/50 bg-destructive/10 text-foreground"
                        : "border-white/10 bg-secondary/40 text-muted-foreground hover:border-white/20 hover:bg-secondary/70"
                    }`}
                  >
                    <span className="text-base flex-shrink-0">{r.emoji}</span>
                    <span className="flex-1">{r.label}</span>
                    <div className={`w-4 h-4 rounded-full border-2 flex items-center justify-center flex-shrink-0 transition-colors ${
                      selected === r.id ? "border-destructive bg-destructive" : "border-muted-foreground/40"
                    }`}>
                      {selected === r.id && <div className="w-1.5 h-1.5 rounded-full bg-white" />}
                    </div>
                  </button>
                ))}
              </div>

              <button
                onClick={handleSubmit}
                disabled={!selected}
                className="w-full h-12 rounded-2xl bg-destructive text-destructive-foreground text-sm font-heading font-bold disabled:opacity-35 disabled:cursor-not-allowed hover:opacity-90 active:scale-[0.98] transition-all"
                style={{ boxShadow: selected ? "0 8px 24px -8px rgba(220,38,38,0.5)" : undefined }}
              >
                Submit Report
              </button>
            </>
          )}
        </div>
        <div className="h-2" />
      </motion.div>
    </>
  );
}