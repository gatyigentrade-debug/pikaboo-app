import { useLocation, useNavigate, useParams } from "react-router-dom";
import BottomNav from "./BottomNav";
import { useState, useEffect, lazy, Suspense } from "react";
import { AnimatePresence } from "framer-motion";
import { useScrollHideNav } from "@/hooks/useScrollHideNav";
import { base44 } from "@/api/base44Client";
import { useAppNotifications } from "@/hooks/useAppNotifications";
import ChatView from "@/components/matches/ChatView";
import Home from "@/pages/Home";
import Explore from "@/pages/Explore";
import Discover from "@/pages/Discover";
import Matches from "@/pages/Matches";
const Chat = lazy(() => import("@/pages/Chat"));
const Likes = lazy(() => import("@/pages/Likes"));
import Profile from "@/pages/Profile";

// Tabs that get keep-alive (visibility toggle instead of unmount)
const TABS = [
  { path: "/",         Component: Home },
  { path: "/explore",  Component: Explore },
  { path: "/discover", Component: Discover },
  { path: "/matches",  Component: Matches },
  { path: "/chat",     Component: Chat },
  { path: "/likes",    Component: Likes },
  { path: "/profile",  Component: Profile },
];

export default function AppLayout() {
  useAppNotifications();
  const [unreadMatches, setUnreadMatches] = useState(0);
  const location = useLocation();
  const navigate = useNavigate();
  const params = useParams();
  const chatId = params.id;
  const scrollHidden = useScrollHideNav();
  const isChatThread = /^\/chat\/[^/]+$/.test(location.pathname);
  const search = new URLSearchParams(location.search);
  const sheetOpen = !!(search.get("filters") || search.get("category"));
  const navHidden = isChatThread || sheetOpen || scrollHidden;
  const chatMatch = chatId ? location.state?.match : null;
  const [activeMatch, setActiveMatch] = useState(null);
  // Track which tabs have been visited so we only mount them on first visit
  const [mounted, setMounted] = useState({ [location.pathname]: true });
  // Remember the last sub-route for each tab so BottomNav can restore it
  const [lastTabRoutes, setLastTabRoutes] = useState({});

  // Fetch match details for direct deep-links where router state is missing
  useEffect(() => {
    if (chatId && !location.state?.match) {
      let cancelled = false;
      base44.entities.Match.get(chatId)
        .then((match) => { if (!cancelled) setActiveMatch(match); })
        .catch((e) => { console.error("Failed to load match:", e); if (!cancelled) setActiveMatch(null); });
      return () => { cancelled = true; };
    }
    setActiveMatch(null);
    return undefined;
  }, [chatId, location.state?.match]);

  useEffect(() => {
    const currentPath = location.pathname;
    setMounted((prev) => ({ ...prev, [currentPath]: true }));
    // For deep chat routes, ensure the chat tab is mounted underneath
    if (currentPath.startsWith("/chat/")) {
      setMounted((prev) => ({ ...prev, "/chat": true }));
    }
    // Remember the deepest visited path per tab so returning to that tab restores it
    const tabBase = TABS.find(
      (t) => t.path !== "/" && (currentPath === t.path || currentPath.startsWith(t.path + "/"))
    );
    // Don't save deep chat routes (/chat/:id) — they're overlays, not sub-pages.
    // Clicking the Chat tab should always show the chat list first.
    if (tabBase && !(tabBase.path === "/chat" && currentPath !== "/chat")) {
      setLastTabRoutes((prev) =>
        prev[tabBase.path] === currentPath ? prev : { ...prev, [tabBase.path]: currentPath }
      );
    }
  }, [location.pathname]);

  useEffect(() => {
    const fetchUnreadCount = async () => {
      try {
        const matches = await base44.entities.Match.filter({ unread_count: { $gt: 0 } });
        const totalUnread = matches.reduce((sum, match) => sum + match.unread_count, 0);
        setUnreadMatches(totalUnread);
      } catch (error) {
        console.error("Failed to fetch unread count:", error);
      }
    };

    fetchUnreadCount();
    let unsubscribe = () => {};
    try {
      const unsub = base44.entities.Match.subscribe(() => { fetchUnreadCount(); });
      if (typeof unsub === "function") unsubscribe = unsub;
    } catch (e) {
      console.error("Realtime subscribe failed:", e);
    }
    return () => unsubscribe();
  }, []);

  const currentPath = location.pathname;

  return (
    <div className="min-h-screen font-body relative">
      {/* Campfire ambient glow */}
      <div className="fixed inset-0 pointer-events-none campfire-glow z-0" />

      {/* Keep-alive tab panels */}
      <main
        className="relative z-10 max-w-lg mx-auto"
        style={{ paddingBottom: "calc(7rem + env(safe-area-inset-bottom))" }}
      >
        {TABS.map(({ path, Component }) => {
          const isActive = currentPath === path || (path === "/chat" && currentPath.startsWith("/chat/"));
          if (!mounted[path]) return null;
          return (
            <div
              key={path}
              style={{ display: isActive ? "block" : "none" }}
              aria-hidden={!isActive}
            >
              <Suspense fallback={null}>
                <Component unreadMatches={unreadMatches} />
              </Suspense>
            </div>
          );
        })}
      </main>

      <BottomNav unreadMatches={unreadMatches} lastTabRoutes={lastTabRoutes} hidden={navHidden} />

      {/* Deep-link ChatView overlay */}
      <AnimatePresence>
        {(chatMatch || activeMatch) && (
          <ChatView match={chatMatch || activeMatch} openingMessage={location.state?.openingMessage} onBack={() => navigate(-1)} />
        )}
      </AnimatePresence>
    </div>
  );
}