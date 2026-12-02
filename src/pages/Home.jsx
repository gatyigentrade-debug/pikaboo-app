import { useState, useCallback, useRef, useMemo } from "react";
import { base44 } from "@/api/base44Client";
import { AnimatePresence, motion } from "framer-motion";
import { Flame, SlidersHorizontal, Crown } from "lucide-react";
import SwipeCard from "@/components/swipe/SwipeCard";
import SwipeActions from "@/components/swipe/SwipeActions";
import SwipeInfoSheet from "@/components/swipe/SwipeInfoSheet";
import MatchModal from "@/components/swipe/MatchModal";
import GoldUpgradeModal from "@/components/gold/GoldUpgradeModal";
import WhoLikedYou from "@/components/gold/WhoLikedYou";
import { useGold } from "@/hooks/useGold";
import { useNavigate, useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import { useAuth } from "@/lib/AuthContext";
import { useMyProfile } from "@/hooks/useMyProfile";
import useDiscoverableProfiles from "@/hooks/useDiscoverableProfiles";
import { useDiscoveryFilters, filterProfiles } from "@/hooks/useDiscoveryFilters";

const FREE_SWIPE_LIMIT = 20;

export default function Home() {
  const [currentIdx, setCurrentIdx] = useState(0);
  const [matchedProfile, setMatchedProfile] = useState(null);
  const [createdMatch, setCreatedMatch] = useState(null);
  const [showWhoLiked, setShowWhoLiked] = useState(false);
  const [infoProfile, setInfoProfile] = useState(null);
  const [swipeCount, setSwipeCount] = useState(0);
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { user } = useAuth();
  const { profile: myProfile } = useMyProfile();
  const { isGold, activateGold } = useGold();
  const topCardRef = useRef(null);

  // URL-driven modals: opening pushes a history entry (so the hardware back
  // button dismisses the modal naturally); closing replaces it away.
  const openModal = useCallback((key) => {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      next.set(key, "true");
      return next;
    });
  }, [setSearchParams]);
  const closeModal = useCallback((key) => {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      next.delete(key);
      return next;
    }, { replace: true });
  }, [setSearchParams]);

  // Only complete, adult profiles with a real photo reach the deck
  const { discoverable: allProfiles, isLoading } = useDiscoverableProfiles();
  const { filters } = useDiscoveryFilters();
  const profiles = useMemo(() => filterProfiles(allProfiles, filters), [allProfiles, filters]);

  const currentProfile = profiles[currentIdx];
  const nextProfile = profiles[currentIdx + 1];
  const swipesLeft = FREE_SWIPE_LIMIT - swipeCount;
  const outOfSwipes = !isGold && swipeCount >= FREE_SWIPE_LIMIT;

  const handleSwipe = useCallback((action) => {
    if (!currentProfile) return;

    if (outOfSwipes) {
      openModal("gold");
      return;
    }

    if (action === "rewind") {
      if (currentIdx > 0) setCurrentIdx((i) => i - 1);
      return;
    }

    const isLike = action === "like" || action === "super_like";

    // Record the swipe action for analytics and dedup
    base44.entities.SwipeAction.create({
      swiper_id: user?.id || "",
      swiped_id: currentProfile.id,
      action,
    }).catch(() => {});

    if (isLike && myProfile?.id) {
      // Persist the like so the other user can see it and mutual matching works
      base44.entities.SwipeLike.create({
        liker_profile_id: myProfile.id,
        liked_profile_id: currentProfile.id,
        liker_name: myProfile.name || "",
        liker_photo: myProfile.photos?.[0] || "",
        is_super_like: action === "super_like",
      }).catch(() => {});

      // Check for mutual match via backend function (creates both Match records
      // so both users see the match in their Matches/Chat lists)
      base44.functions
        .invoke("checkMutualMatch", { liked_profile_id: currentProfile.id })
        .then((res) => {
          const data = res?.data || res;
          if (data?.matched && data?.match) {
            setCreatedMatch(data.match);
            setMatchedProfile(currentProfile);
            if (typeof Notification !== "undefined" && Notification.permission === "default") {
              Notification.requestPermission();
            }
            setTimeout(() => openModal("match"), 450);
          }
        })
        .catch(() => {});
    }

    setSwipeCount((c) => c + 1);
    setCurrentIdx((i) => Math.min(i + 1, profiles.length));
  }, [currentProfile, currentIdx, profiles.length, outOfSwipes, user, myProfile, openModal]);

  const handleAction = useCallback((actionId) => {
    if (actionId === "boost") { openModal("gold"); return; }
    if ((actionId === "like" || actionId === "dislike" || actionId === "super_like") && topCardRef.current) {
      topCardRef.current.flyOff(actionId === "dislike" ? "dislike" : "like", actionId);
    } else {
      handleSwipe(actionId);
    }
  }, [handleSwipe, openModal]);

  const handleUpgrade = async (plan) => {
    await activateGold();
    closeModal("gold");
    toast.success("Welcome to PikaBoo Gold! ✨", { description: `${plan.label} plan activated.` });
  };

  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen gap-4">
        <motion.div
          animate={{ rotate: 360 }}
          transition={{ repeat: Infinity, duration: 1, ease: "linear" }}
          className="w-10 h-10 border-3 border-gold border-t-transparent rounded-full"
        />
        <p className="text-muted-foreground font-body text-sm">Finding your vibes...</p>
      </div>
    );
  }

  const noMoreProfiles = currentIdx >= profiles.length;

  return (
    <div className="flex flex-col h-screen max-h-screen">
      {/* Header */}
      <header className="flex items-center justify-between px-5 pt-[calc(1rem+env(safe-area-inset-top))] pb-3 z-20">
        <div className="flex items-center gap-2">
          <img
            src="https://media.base44.com/images/public/6a1ae3ef77b040df5f5f2e2c/8b5857139_PikaBoo_logo-removebg-preview.png"
            alt="PikaBoo"
            className="w-9 h-9 object-contain"
            style={{ filter: "drop-shadow(0 0 8px rgba(212,175,55,0.6)) brightness(1.05)" }}
          />
          <h1 className="text-xl font-heading font-bold tracking-tight text-gradient-gold">
            PikaBoo
          </h1>
          {isGold && (
            <span className="flex items-center gap-0.5 px-2 py-0.5 rounded-full bg-gradient-to-r from-[#F3E5AB] to-[#D4AF37] text-black text-xs font-heading font-black tracking-wide">
              <Crown className="w-3 h-3" /> GOLD
            </span>
          )}
        </div>
        <div className="flex items-center gap-2">
          {/* Who Liked You button */}
          <button
            onClick={() => setShowWhoLiked((v) => !v)}
            aria-label="Who liked you"
            className={`relative w-11 h-11 rounded-full flex items-center justify-center transition-colors border ${
              showWhoLiked
                ? "bg-gold text-black border-gold"
                : "bg-white/5 text-gold border-gold/30 hover:border-gold/50"
            }`}
          >
            <Crown className="w-4 h-4" />
            {!isGold && (
              <span className="absolute -top-0.5 -right-0.5 w-3 h-3 rounded-full bg-gold border-2 border-background" />
            )}
          </button>
          <button
            onClick={() => navigate("/explore?filters=open")}
            aria-label="Filters"
            className="w-11 h-11 rounded-full bg-white/5 border border-white/10 flex items-center justify-center text-muted-foreground hover:text-gold hover:border-gold/40 transition-colors"
          >
            <SlidersHorizontal className="w-5 h-5" />
          </button>
          <button
            onClick={() => openModal("gold")}
            aria-label="Boost"
            className="w-11 h-11 rounded-full bg-white/5 border border-white/10 flex items-center justify-center text-muted-foreground hover:text-gold hover:border-gold/40 transition-colors"
          >
            <Flame className="w-5 h-5" />
          </button>
        </div>
      </header>

      {/* Who Liked You panel */}
      <AnimatePresence>
        {showWhoLiked && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden px-4 pb-2"
          >
            <div className="bg-card/80 border border-gold/25 rounded-2xl p-4">
              <WhoLikedYou
                isGold={isGold}
                myProfileId={myProfile?.id || null}
                onUpgrade={() => { setShowWhoLiked(false); openModal("gold"); }}
              />
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Swipe limit warning for free users */}
      {!isGold && swipesLeft <= 5 && swipesLeft > 0 && (
        <div className="mx-4 mb-1 px-3 py-2 rounded-xl bg-gold/10 border border-gold/30 flex items-center justify-between">
          <p className="text-gold text-xs font-heading font-semibold">
            {swipesLeft} swipe{swipesLeft !== 1 ? "s" : ""} left today
          </p>
          <button onClick={() => openModal("gold")} className="text-xs font-heading font-black text-gold underline underline-offset-2">
            Get Gold
          </button>
        </div>
      )}

      {/* Card stack */}
      <div className="flex-1 relative px-3 pb-2 overflow-hidden">
        {outOfSwipes ? (
          <div className="flex flex-col items-center justify-center h-full text-center px-8 gap-4">
            <div className="w-20 h-20 rounded-full bg-gold/10 flex items-center justify-center glow-gold-ring">
              <Crown className="w-10 h-10 text-gold" />
            </div>
            <h3 className="text-xl font-heading font-bold text-foreground">Out of free swipes</h3>
            <p className="text-muted-foreground font-body text-sm">
              You've used your {FREE_SWIPE_LIMIT} free swipes for today.
            </p>
            <button
              onClick={() => openModal("gold")}
              className="px-6 py-3 rounded-full bg-gradient-to-r from-[#F3E5AB] to-[#D4AF37] text-black font-heading font-black"
              style={{ boxShadow: "0 0 22px rgba(212,175,55,0.4)" }}
            >
              ✨ Get Unlimited Swipes
            </button>
          </div>
        ) : noMoreProfiles ? (
          <div className="flex flex-col items-center justify-center h-full text-center px-8">
            <div className="w-20 h-20 rounded-full bg-gold/10 border border-gold/20 flex items-center justify-center mb-4 glow-gold-ring">
              <img
                src="https://media.base44.com/images/public/6a1ae3ef77b040df5f5f2e2c/8b5857139_PikaBoo_logo-removebg-preview.png"
                alt="PikaBoo"
                className="w-11 h-11 object-contain"
                style={{ filter: "drop-shadow(0 0 10px rgba(212,175,55,0.7)) brightness(1.05)" }}
              />
            </div>
            <h3 className="text-xl font-heading font-bold text-foreground mb-2">No one new nearby right now</h3>
            <p className="text-muted-foreground font-body text-sm mb-6">
              Widen your distance or check back soon.
            </p>
            <div className="flex flex-col gap-3 w-full max-w-xs">
              <button
                onClick={() => navigate("/explore?filters=open")}
                className="h-12 rounded-full bg-gradient-to-r from-[#F3E5AB] to-[#D4AF37] text-black font-heading font-bold text-sm"
                style={{ boxShadow: "0 0 18px rgba(212,175,55,0.35)" }}
              >
                Adjust distance
              </button>
              <button
                onClick={() => {
                  const shareData = {
                    title: "PikaBoo",
                    text: "Find your Boo on PikaBoo 🫶",
                    url: "https://play.google.com/store/apps/details?id=com.base44.pikaboovibe",
                  };
                  if (navigator.share) {
                    navigator.share(shareData).catch(() => {});
                  } else {
                    window.open("https://play.google.com/store/apps/details?id=com.base44.pikaboovibe", "_blank");
                  }
                }}
                className="h-12 rounded-full bg-white/5 border border-gold/40 text-gold font-heading font-bold text-sm hover:bg-gold/10 transition-colors"
              >
                Invite friends
              </button>
            </div>
          </div>
        ) : (
          <div className="relative w-full h-full">
            <AnimatePresence>
              {nextProfile && (
                <SwipeCard key={nextProfile.id + "-bg"} profile={nextProfile} onSwipe={() => {}} isTop={false} />
              )}
              {currentProfile && (
                <SwipeCard key={currentProfile.id} ref={topCardRef} profile={currentProfile} onSwipe={handleSwipe} isTop={true} onInfo={() => setInfoProfile(currentProfile)} />
              )}
            </AnimatePresence>
          </div>
        )}
      </div>

      {/* Action buttons */}
      {!noMoreProfiles && !outOfSwipes && (
        <div className="px-4 pb-20">
          <SwipeActions onAction={handleAction} />
        </div>
      )}

      {/* Profile info sheet */}
      <SwipeInfoSheet profile={infoProfile} myInterests={myProfile?.interests || []} onClose={() => setInfoProfile(null)} />

      {/* Match modal */}
      <MatchModal
        matchedProfile={matchedProfile}
        createdMatch={createdMatch}
        onChat={() => navigate("/matches")}
      />

      {/* Gold upgrade modal */}
      <GoldUpgradeModal
        onUpgrade={handleUpgrade}
      />
    </div>
  );
}