import { useCallback, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  Bookmark,
  CalendarRange,
  CloudSun,
  Compass,
  FileText,
  Home,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  User as UserIcon,
  Wallet,
  X,
} from 'lucide-react';
import { auth, authFetch, logOut, signInWithGoogle } from './lib/firebase.ts';
import type {
  AppView,
  ChatSessionDTO,
  DestinationCard,
  MemoryDTO,
  PreferencesDTO,
  ProfileDTO,
  TripDTO,
  UploadedDocumentDTO,
} from './types/travel.ts';
import { LandingPage } from './components/LandingPage.tsx';
import { DashboardView } from './components/DashboardView.tsx';
import { ChatView } from './components/ChatView.tsx';
import { TripPlannerView } from './components/TripPlannerView.tsx';
import { DestinationsView } from './components/DestinationsView.tsx';
import { BudgetView } from './components/BudgetView.tsx';
import { WeatherRoutesView } from './components/WeatherRoutesView.tsx';
import { SavedTripsView } from './components/SavedTripsView.tsx';
import { DocumentsView } from './components/DocumentsView.tsx';
import { ProfileView } from './components/ProfileView.tsx';

const NAV_ITEMS: Array<{ id: AppView; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'chat', label: 'AI Assistant', icon: MessageSquare },
  { id: 'planner', label: 'Trip Planner', icon: CalendarRange },
  { id: 'destinations', label: 'Destinations', icon: Compass },
  { id: 'budget', label: 'Budget Planner', icon: Wallet },
  { id: 'weather-routes', label: 'Weather & Places', icon: CloudSun },
  { id: 'saved-trips', label: 'Saved Trips', icon: Bookmark },
  { id: 'documents', label: 'Documents', icon: FileText },
  { id: 'profile', label: 'Profile & Memory', icon: UserIcon },
];

export default function App() {
  const [fbUser, setFbUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);

  const [view, setView] = useState<AppView>('landing');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Persisted Cloud SQL state
  const [profile, setProfile] = useState<ProfileDTO | null>(null);
  const [preferences, setPreferences] = useState<PreferencesDTO | null>(null);
  const [memories, setMemories] = useState<MemoryDTO[]>([]);
  const [sessions, setSessions] = useState<ChatSessionDTO[]>([]);
  const [activeSessionId, setActiveSessionId] = useState<number | null>(null);
  const [trips, setTrips] = useState<TripDTO[]>([]);
  const [savedSlugs, setSavedSlugs] = useState<Set<string>>(new Set());
  const [documents, setDocuments] = useState<UploadedDocumentDTO[]>([]);
  const [dataError, setDataError] = useState<string | null>(null);

  // Cross-view handoff states
  const [plannerInitialDest, setPlannerInitialDest] = useState<string | undefined>(undefined);
  const [plannerInitialTrip, setPlannerInitialTrip] = useState<TripDTO | null>(null);
  const [budgetTripId, setBudgetTripId] = useState<number | null>(null);

  const loadProfile = useCallback(async () => {
    const res = await authFetch('/api/v1/profile');
    if (!res.ok) throw new Error('Unable to load profile.');
    const data = await res.json();
    setProfile(data.profile ?? null);
    setPreferences(data.preferences ?? null);
    setMemories(data.memories ?? []);
  }, []);

  const loadSessions = useCallback(async () => {
    const res = await authFetch('/api/v1/chat/sessions');
    if (!res.ok) return;
    const data = await res.json();
    setSessions(data.sessions ?? []);
  }, []);

  const loadTrips = useCallback(async () => {
    const res = await authFetch('/api/v1/trips');
    if (!res.ok) return;
    const data = await res.json();
    setTrips(data.trips ?? []);
  }, []);

  const loadSavedDestinations = useCallback(async () => {
    const res = await authFetch('/api/v1/saved-destinations');
    if (!res.ok) return;
    const data = await res.json();
    const list: Array<{ slug: string }> = data.destinations ?? [];
    setSavedSlugs(new Set(list.map((d) => d.slug)));
  }, []);

  const loadDocuments = useCallback(async () => {
    const res = await authFetch('/api/v1/documents');
    if (!res.ok) return;
    const data = await res.json();
    setDocuments(data.documents ?? []);
  }, []);

  const bootstrapUserData = useCallback(async () => {
    setDataError(null);
    try {
      await Promise.all([
        loadProfile(),
        loadSessions(),
        loadTrips(),
        loadSavedDestinations(),
        loadDocuments(),
      ]);
    } catch (err) {
      setDataError(err instanceof Error ? err.message : 'Unable to sync account data.');
    }
  }, [loadProfile, loadSessions, loadTrips, loadSavedDestinations, loadDocuments]);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setFbUser(user);
      setAuthLoading(false);
      if (user) {
        await bootstrapUserData();
        setView((prev) => (prev === 'landing' ? 'dashboard' : prev));
      } else {
        setProfile(null);
        setPreferences(null);
        setMemories([]);
        setSessions([]);
        setTrips([]);
        setSavedSlugs(new Set());
        setDocuments([]);
        setView('landing');
      }
    });
    return () => unsubscribe();
  }, [bootstrapUserData]);

  async function handleSignIn() {
    setAuthError(null);
    try {
      await signInWithGoogle();
    } catch (err) {
      const code = (err as { code?: string })?.code ?? '';
      const msg = err instanceof Error ? err.message : 'Sign-in was canceled or failed.';
      if (code === 'auth/unauthorized-domain' || msg.includes('auth/unauthorized-domain')) {
        setAuthError(
          `This domain (${window.location.hostname}) is not authorized in Firebase Authentication yet. Add it under Authentication > Settings > Authorized domains in your Firebase Console.`
        );
      } else if (code === 'auth/popup-closed-by-user') {
        setAuthError('Sign-in popup was closed before completing authentication.');
      } else {
        setAuthError(msg);
      }
    }
  }

  async function handleSignOut() {
    await logOut();
    setView('landing');
  }

  function handleNavigate(next: AppView) {
    setView(next);
    setMobileMenuOpen(false);
    if (next !== 'planner') {
      setPlannerInitialDest(undefined);
    }
  }

  function handleSelectDestinationForPlan(dest: DestinationCard) {
    setPlannerInitialDest(dest.name);
    setPlannerInitialTrip(null);
    if (fbUser) {
      setView('planner');
    } else {
      handleSignIn();
    }
  }

  const activeNavMeta = useMemo(
    () => NAV_ITEMS.find((item) => item.id === view) ?? NAV_ITEMS[0],
    [view]
  );

  if (authLoading) {
    return (
      <div className="min-h-screen bg-[#0B1120] flex items-center justify-center text-sm text-[#94A3B8]">
        Loading TRAVORA AI…
      </div>
    );
  }

  if (!fbUser || view === 'landing') {
    return (
      <div>
        {authError && (
          <div className="bg-red-950 border-b border-red-900 text-red-200 text-xs text-center px-4 py-2">
            {authError}
          </div>
        )}
        <LandingPage
          isAuthenticated={Boolean(fbUser)}
          authLoading={authLoading}
          onSignIn={handleSignIn}
          onEnterWorkspace={(target = 'dashboard') => setView(target)}
          onSelectDestinationForPlan={handleSelectDestinationForPlan}
        />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#0B1120] text-[#F8FAFC] flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex w-64 shrink-0 flex-col border-r border-[#1E293B] bg-[#0D1424] sticky top-0 h-screen">
        <div className="h-16 px-5 border-b border-[#1E293B] flex items-center justify-between">
          <button
            type="button"
            onClick={() => handleNavigate('landing')}
            className="font-display text-base font-bold tracking-tight text-white whitespace-nowrap cursor-pointer"
          >
            TRAVORA AI
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = view === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavigate(item.id)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  active
                    ? 'bg-[#3B82F6]/15 text-white'
                    : 'text-[#94A3B8] hover:text-white hover:bg-[#161F33]'
                }`}
              >
                <Icon className={`h-4 w-4 shrink-0 ${active ? 'text-[#60A5FA]' : ''}`} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-3 border-t border-[#1E293B] space-y-2">
          <button
            type="button"
            onClick={() => handleNavigate('landing')}
            className="w-full flex items-center gap-3 px-3 py-2 rounded-lg text-xs text-[#94A3B8] hover:text-white hover:bg-[#161F33] cursor-pointer"
          >
            <Home className="h-3.5 w-3.5" />
            <span>Landing Page</span>
          </button>
          <div className="flex items-center justify-between gap-2 px-3 py-2">
            <div className="min-w-0">
              <p className="text-xs font-medium text-white truncate">
                {profile?.displayName || fbUser.displayName || 'Traveler'}
              </p>
              <p className="text-[11px] text-[#64748B] truncate">{fbUser.email}</p>
            </div>
            <button
              type="button"
              onClick={handleSignOut}
              title="Sign out"
              className="p-1.5 text-[#94A3B8] hover:text-white cursor-pointer shrink-0"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/70 lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
        >
          <aside
            className="w-64 bg-[#0D1424] h-full border-r border-[#1E293B] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="h-16 px-5 border-b border-[#1E293B] flex items-center justify-between">
              <span className="font-display text-base font-bold text-white">TRAVORA AI</span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="text-[#94A3B8] hover:text-white cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = view === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleNavigate(item.id)}
                    className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#3B82F6]/15 text-white'
                        : 'text-[#94A3B8] hover:text-white hover:bg-[#161F33]'
                    }`}
                  >
                    <Icon className={`h-4 w-4 ${active ? 'text-[#60A5FA]' : ''}`} />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
            <div className="p-4 border-t border-[#1E293B]">
              <button
                type="button"
                onClick={handleSignOut}
                className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-[#CBD5E1] border border-[#334155] rounded-lg cursor-pointer"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>Sign Out</span>
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 h-16 px-4 sm:px-6 border-b border-[#1E293B] bg-[#0B1120]/90 backdrop-blur-md flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation"
              className="lg:hidden p-2 text-[#94A3B8] hover:text-white cursor-pointer"
            >
              <Menu className="h-5 w-5" />
            </button>
            <p className="text-sm text-[#94A3B8] truncate">
              Workspace <span aria-hidden="true">/</span>{' '}
              <span className="text-white font-medium">{activeNavMeta.label}</span>
            </p>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <span className="hidden sm:inline text-xs text-[#64748B] tabular-nums">
              {profile?.preferredCurrency || 'INR'} · {profile?.preferredLanguage || 'English'}
            </span>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          {dataError && (
            <div className="mb-6 px-4 py-3 rounded-lg border border-red-900/60 bg-red-950/35 text-xs text-red-200">
              {dataError}
            </div>
          )}

          {view === 'dashboard' && (
            <DashboardView
              profile={profile}
              trips={trips}
              sessions={sessions}
              savedCount={savedSlugs.size}
              docsCount={documents.length}
              onNavigate={handleNavigate}
              onOpenTrip={(trip) => {
                setPlannerInitialTrip(trip);
                setView('planner');
              }}
              onOpenSession={(sessionId) => {
                setActiveSessionId(sessionId);
                setView('chat');
              }}
            />
          )}

          {view === 'chat' && (
            <ChatView
              sessions={sessions}
              activeSessionId={activeSessionId}
              preferredLanguage={profile?.preferredLanguage || 'English'}
              onSelectSession={setActiveSessionId}
              onSessionsChanged={loadSessions}
            />
          )}

          {view === 'planner' && (
            <TripPlannerView
              profile={profile}
              initialDestination={plannerInitialDest}
              initialTrip={plannerInitialTrip}
              onTripSaved={(trip) => {
                setPlannerInitialTrip(trip);
                loadTrips();
              }}
              onOpenBudget={(tripId) => {
                setBudgetTripId(tripId);
                setView('budget');
              }}
            />
          )}

          {view === 'destinations' && (
            <DestinationsView
              savedSlugs={savedSlugs}
              onSavedChanged={loadSavedDestinations}
              onPlanDestination={handleSelectDestinationForPlan}
            />
          )}

          {view === 'budget' && (
            <BudgetView
              trips={trips}
              initialTripId={budgetTripId}
              onGoToPlanner={() => handleNavigate('planner')}
            />
          )}

          {view === 'weather-routes' && <WeatherRoutesView />}

          {view === 'saved-trips' && (
            <SavedTripsView
              trips={trips}
              onTripsChanged={loadTrips}
              onOpenTrip={(trip) => {
                setPlannerInitialTrip(trip);
                setView('planner');
              }}
              onOpenBudget={(tripId) => {
                setBudgetTripId(tripId);
                setView('budget');
              }}
              onCreateNew={() => {
                setPlannerInitialTrip(null);
                setPlannerInitialDest(undefined);
                setView('planner');
              }}
            />
          )}

          {view === 'documents' && (
            <DocumentsView documents={documents} onDocumentsChanged={loadDocuments} />
          )}

          {view === 'profile' && (
            <ProfileView
              profile={profile}
              preferences={preferences}
              memories={memories}
              onProfileUpdated={loadProfile}
            />
          )}
        </main>
      </div>
    </div>
  );
}
