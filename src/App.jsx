import { Toaster } from "@/components/ui/toaster"
import { Toaster as SonnerToaster } from "@/components/ui/sonner"
import { QueryClientProvider } from '@tanstack/react-query'
import { queryClientInstance } from '@/lib/query-client'
import { BrowserRouter as Router, Route, Routes, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useEffect, lazy, Suspense } from 'react';
import { ThemeProvider } from 'next-themes';
import PageNotFound from './lib/PageNotFound';
import { AuthProvider, useAuth } from '@/lib/AuthContext';
import UserNotRegisteredError from '@/components/UserNotRegisteredError';
import ProtectedRoute from '@/components/ProtectedRoute';
import { ensureMyProfile } from '@/hooks/useMyProfile';
import AppLayout from '@/components/layout/AppLayout';

const Login = lazy(() => import('@/pages/Login'));
const Register = lazy(() => import('@/pages/Register'));
const ForgotPassword = lazy(() => import('@/pages/ForgotPassword'));
const ResetPassword = lazy(() => import('@/pages/ResetPassword'));
const ProfileDetail = lazy(() => import('@/pages/ProfileDetail'));
const Subscriptions = lazy(() => import('@/pages/Subscriptions'));
const Privacy = lazy(() => import('@/pages/Privacy'));
const Settings = lazy(() => import('@/pages/Settings'));
const Safety = lazy(() => import('@/pages/Safety'));
const AdminDataQuality = lazy(() => import('@/pages/AdminDataQuality'));
const Chat = lazy(() => import('@/pages/Chat'));
const Likes = lazy(() => import('@/pages/Likes'));
const Welcome = lazy(() => import('@/pages/Welcome'));

const PageLoader = () => (
  <div className="fixed inset-0 flex items-center justify-center" style={{ backgroundColor: "#0A0A0C" }}>
    <div className="w-10 h-10 border-3 border-primary border-t-transparent rounded-full animate-spin" />
  </div>
);

const ROOT_TABS = ["/explore", "/matches", "/chat", "/profile"];

const AuthenticatedApp = () => {
  const { isLoadingAuth, isLoadingPublicSettings, authError, navigateToLogin, user } = useAuth();

  // As soon as the user is signed in, make sure a dating profile exists so it
  // can never be missing later in the app. Failure is silent — the profile
  // page shows its own create prompt if this did not go through.
  useEffect(() => {
    if (!user?.id) return;
    ensureMyProfile().catch(() => {});
  }, [user?.id]);
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    const onBackButton = (e) => {
      // If an overlay is open via URL search params (match/gold/shop/filters/etc.),
      // back should dismiss it rather than exit the app or switch tabs.
      if (window.location.search) {
        if (e && e.preventDefault) e.preventDefault();
        navigate(-1);
        return;
      }
      if (location.pathname === "/") {
        if (window.navigator?.app?.exitApp) window.navigator.app.exitApp();
      } else if (ROOT_TABS.includes(location.pathname)) {
        if (e && e.preventDefault) e.preventDefault();
        navigate("/");
      } else {
        if (e && e.preventDefault) e.preventDefault();
        navigate(-1);
      }
    };
    document.addEventListener("backbutton", onBackButton, false);
    return () => document.removeEventListener("backbutton", onBackButton);
  }, [location.pathname, navigate]);

  if (isLoadingPublicSettings || isLoadingAuth) {
    return (
      <div className="fixed inset-0 flex flex-col items-center justify-center gap-6" style={{ backgroundColor: "#0A0A0C" }}>
        <div className="relative flex items-center justify-center">
          {/* Lime-green glowing aura */}
          <div
            className="absolute rounded-full animate-pulse"
            style={{
              width: "180px",
              height: "180px",
              background: "radial-gradient(circle, rgba(212,165,74,0.45) 0%, rgba(212,165,74,0.18) 45%, transparent 75%)",
              filter: "blur(8px)"
            }}
          />
          <img
            src="https://media.base44.com/images/public/6a1ae3ef77b040df5f5f2e2c/eb969a81b_App_Icon-removebg-preview.png"
            alt="PikaBoo"
            className="relative w-32 h-32 object-contain animate-float"
            style={{ filter: "drop-shadow(0 0 18px rgba(212,165,74,0.7)) brightness(1.15)" }}
          />
        </div>
        <p className="font-body text-sm" style={{ color: "rgba(200,200,200,0.85)" }}>Finding your vibes...</p>
      </div>
    );
  }

  if (authError) {
    if (authError.type === 'user_not_registered') {
      return <UserNotRegisteredError />;
    } else if (authError.type === 'auth_required') {
      navigateToLogin();
      return null;
    }
  }

  return (
    <Routes>
      <Route path="/privacy" element={<Suspense fallback={<PageLoader />}><Privacy /></Suspense>} />
      <Route path="/welcome" element={<Suspense fallback={<PageLoader />}><Welcome /></Suspense>} />
      <Route path="/login" element={<Suspense fallback={<PageLoader />}><Login /></Suspense>} />
      <Route path="/register" element={<Suspense fallback={<PageLoader />}><Register /></Suspense>} />
      <Route path="/forgot-password" element={<Suspense fallback={<PageLoader />}><ForgotPassword /></Suspense>} />
      <Route path="/reset-password" element={<Suspense fallback={<PageLoader />}><ResetPassword /></Suspense>} />
      <Route element={<ProtectedRoute unauthenticatedElement={<Navigate to="/welcome" replace />} />}>
        <Route path="/" element={<AppLayout />} />
        <Route path="/explore" element={<AppLayout />} />
        <Route path="/discover" element={<AppLayout />} />
        <Route path="/matches" element={<AppLayout />} />
        <Route path="/profile" element={<AppLayout />} />
        <Route path="/chat" element={<AppLayout />} />
        <Route path="/chat/:id" element={<AppLayout />} />
        <Route path="/likes" element={<AppLayout />} />
        <Route path="/subscriptions" element={<Suspense fallback={<PageLoader />}><Subscriptions /></Suspense>} />
        <Route path="/settings" element={<Suspense fallback={<PageLoader />}><Settings /></Suspense>} />
        <Route path="/safety" element={<Suspense fallback={<PageLoader />}><Safety /></Suspense>} />
        <Route path="/profile/:id" element={<Suspense fallback={<PageLoader />}><ProfileDetail /></Suspense>} />
        <Route path="/admin/data-quality" element={<Suspense fallback={<PageLoader />}><AdminDataQuality /></Suspense>} />
      </Route>
      <Route path="*" element={<PageNotFound />} />
    </Routes>
  );
};

function App() {
  return (
    <ThemeProvider attribute="class" defaultTheme="dark" enableSystem>
      <AuthProvider>
      <QueryClientProvider client={queryClientInstance}>
        <Router>
          <div
            className="fixed inset-0 pointer-events-none"
            style={{
              background: "radial-gradient(circle at 50% 0%, #2A0A3B 0%, #171717 52%, #0E0E0F 100%)",
              zIndex: 0
            }}
          />
          <div
            className="fixed inset-0 pointer-events-none"
            style={{
              background: "radial-gradient(circle at 50% 100%, rgba(212,165,74,0.05), transparent 60%)",
              zIndex: 0
            }}
          />
          <AuthenticatedApp />
        </Router>
        <Toaster />
        <SonnerToaster position="top-center" richColors />
      </QueryClientProvider>
      </AuthProvider>
    </ThemeProvider>
  )
}

export default App