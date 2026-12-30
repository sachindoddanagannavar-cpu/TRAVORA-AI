import {
  ArrowRight,
  Bookmark,
  CalendarRange,
  FileText,
  MessageSquare,
  Wallet,
} from 'lucide-react';
import type { AppView, ChatSessionDTO, ProfileDTO, TripDTO } from '../types/travel.ts';
import { CURATED_DESTINATIONS } from '../data/destinations.ts';
import { SafeImage } from './SafeImage.tsx';

interface DashboardViewProps {
  profile: ProfileDTO | null;
  trips: TripDTO[];
  sessions: ChatSessionDTO[];
  savedCount: number;
  docsCount: number;
  onNavigate: (view: AppView) => void;
  onOpenTrip: (trip: TripDTO) => void;
  onOpenSession: (sessionId: number) => void;
}

export function DashboardView({
  profile,
  trips,
  sessions,
  savedCount,
  docsCount,
  onNavigate,
  onOpenTrip,
  onOpenSession,
}: DashboardViewProps) {
  const firstName = profile?.displayName?.split(' ')[0] || 'Traveler';
  const featured = CURATED_DESTINATIONS.filter((d) => d.imageUrl).slice(0, 3);

  return (
    <div className="space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-[#1E293B]">
        <div>
          <p className="text-sm text-[#94A3B8] mb-1">Welcome back</p>
          <h1 className="font-display text-2xl md:text-3xl font-bold text-white tracking-tight">
            {firstName}
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => onNavigate('chat')}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-[#E2E8F0] border border-[#334155] hover:border-[#475569] bg-[#111827] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <MessageSquare className="h-4 w-4 text-[#818CF8]" />
            <span>Ask Assistant</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('planner')}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-[#3B82F6] hover:bg-[#2563EB] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <CalendarRange className="h-4 w-4" />
            <span>Plan New Trip</span>
          </button>
        </div>
      </div>

      {/* Flat summary row — single elevation */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Saved Trips', value: trips.length, icon: CalendarRange, view: 'saved-trips' as AppView },
          { label: 'Chat Sessions', value: sessions.length, icon: MessageSquare, view: 'chat' as AppView },
          { label: 'Saved Places', value: savedCount, icon: Bookmark, view: 'destinations' as AppView },
          { label: 'Travel Documents', value: docsCount, icon: FileText, view: 'documents' as AppView },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.label}
              type="button"
              onClick={() => onNavigate(item.view)}
              className="text-left bg-[#111827] border border-[#1E293B] hover:border-[#334155] rounded-xl p-5 transition-colors cursor-pointer"
            >
              <div className="flex items-center justify-between text-xs text-[#94A3B8] mb-3">
                <span>{item.label}</span>
                <Icon className="h-4 w-4 text-[#60A5FA]" />
              </div>
              <p className="font-mono text-2xl font-semibold text-white tabular-nums">{item.value}</p>
            </button>
          );
        })}
      </div>

      {/* Recent Trips & Conversations */}
      <div className="grid lg:grid-cols-12 gap-6">
        <section className="lg:col-span-7 bg-[#111827] border border-[#1E293B] rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-[#1E293B] flex items-center justify-between">
            <h2 className="font-display text-base font-semibold text-white">Your Trips</h2>
            <button
              type="button"
              onClick={() => onNavigate('saved-trips')}
              className="text-xs font-medium text-[#60A5FA] hover:text-[#93C5FD] cursor-pointer"
            >
              View all
            </button>
          </div>
          {trips.length === 0 ? (
            <div className="p-8 text-center">
              <p className="text-sm text-[#CBD5E1] mb-2">No saved itineraries yet.</p>
              <p className="text-xs text-[#64748B] mb-5">
                Use the Trip Planner to generate a day-wise schedule with budget estimates.
              </p>
              <button
                type="button"
                onClick={() => onNavigate('planner')}
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-[#3B82F6] hover:bg-[#2563EB] rounded-lg cursor-pointer"
              >
                <span>Create First Trip</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <div className="divide-y divide-[#1E293B]">
              {trips.slice(0, 4).map((t) => (
                <div
                  key={t.id}
                  onClick={() => onOpenTrip(t)}
                  className="px-5 py-4 flex items-center justify-between gap-4 hover:bg-[#161F33] transition-colors cursor-pointer"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-white truncate">{t.title}</p>
                    <p className="text-xs text-[#94A3B8] mt-0.5 tabular-nums">
                      {t.origin} to {t.destination} · {t.durationDays} days · {t.travelers} travelers
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="font-mono text-sm text-[#E2E8F0] tabular-nums">
                      {t.currency} {Number(t.totalBudget).toLocaleString()}
                    </p>
                    <p className="text-xs text-[#64748B] capitalize">{t.status}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="lg:col-span-5 bg-[#111827] border border-[#1E293B] rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-[#1E293B] flex items-center justify-between">
            <h2 className="font-display text-base font-semibold text-white">Recent Conversations</h2>
            <button
              type="button"
              onClick={() => onNavigate('chat')}
              className="text-xs font-medium text-[#60A5FA] hover:text-[#93C5FD] cursor-pointer"
            >
              Open chat
            </button>
          </div>
          {sessions.length === 0 ? (
            <div className="p-8 text-center">
              <p className="text-sm text-[#CBD5E1] mb-2">No saved conversations yet.</p>
              <p className="text-xs text-[#64748B] mb-5">
                Start a thread to compare routes, check weather, or organize multi-day plans.
              </p>
              <button
                type="button"
                onClick={() => onNavigate('chat')}
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#1E293B] hover:bg-[#334155] rounded-lg cursor-pointer"
              >
                <span>Start Chat</span>
              </button>
            </div>
          ) : (
            <div className="divide-y divide-[#1E293B]">
              {sessions.slice(0, 5).map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => onOpenSession(s.id)}
                  className="w-full text-left px-5 py-3.5 hover:bg-[#161F33] transition-colors cursor-pointer"
                >
                  <p className="text-sm font-medium text-[#E2E8F0] truncate">{s.title}</p>
                  <p className="text-xs text-[#64748B] mt-0.5 tabular-nums">
                    Updated {new Date(s.updatedAt).toLocaleDateString()}
                  </p>
                </button>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Inspiration strip */}
      <section>
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-display text-base font-semibold text-white">Suggested Guides</h2>
          <button
            type="button"
            onClick={() => onNavigate('budget')}
            className="inline-flex items-center gap-1.5 text-xs text-[#94A3B8] hover:text-white cursor-pointer"
          >
            <Wallet className="h-3.5 w-3.5" />
            <span>Open Budget Planner</span>
          </button>
        </div>
        <div className="grid sm:grid-cols-3 gap-5">
          {featured.map((dest) => (
            <button
              key={dest.slug}
              type="button"
              onClick={() => onNavigate('destinations')}
              className="group text-left bg-[#111827] border border-[#1E293B] hover:border-[#334155] rounded-xl overflow-hidden transition-colors cursor-pointer"
            >
              <div className="aspect-[16/9] overflow-hidden bg-[#161F33]">
                <SafeImage
                  src={dest.imageUrl}
                  alt={dest.name}
                  className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                  fallbackTitle={dest.name}
                />
              </div>
              <div className="p-4">
                <p className="text-sm font-semibold text-white">{dest.name}</p>
                <p className="text-xs text-[#94A3B8] mt-1">
                  {dest.country} · {dest.bestSeason}
                </p>
              </div>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}
