import { useEffect, useState } from 'react';
import {
  CalendarRange,
  Download,
  ExternalLink,
  Loader2,
  RefreshCw,
} from 'lucide-react';
import { authFetch } from '../lib/firebase.ts';
import type { ProfileDTO, TripDTO } from '../types/travel.ts';

interface TripPlannerViewProps {
  profile: ProfileDTO | null;
  initialDestination?: string;
  initialTrip?: TripDTO | null;
  onTripSaved: (trip: TripDTO) => void;
  onOpenBudget: (tripId: number) => void;
}

const INTEREST_OPTIONS = [
  'Mountains',
  'Culture & Heritage',
  'Local Food',
  'Photography',
  'Adventure Sports',
  'Beaches',
  'Cafes & Slow Travel',
  'Nature & Wildlife',
];

function exportTripMarkdown(trip: TripDTO) {
  const it = trip.latestItinerary;
  const lines: string[] = [
    `# ${trip.title}`,
    `**Route:** ${trip.origin} → ${trip.destination}`,
    `**Duration:** ${trip.durationDays} days · **Travelers:** ${trip.travelers} · **Target Budget:** ${trip.currency} ${Number(trip.totalBudget).toLocaleString()}`,
    '',
  ];
  if (it) {
    lines.push(it.summary, '');
    for (const day of it.daysJson) {
      lines.push(`## Day ${day.day}: ${day.title} (${day.theme})`);
      if (day.weatherNote) lines.push(`*Weather note:* ${day.weatherNote}`);
      lines.push(
        `- **Morning:** ${day.morning.activity} (${day.morning.location}, ${day.morning.durationHours}h) — Est. ${trip.currency} ${day.morning.estimatedCost}`,
        `  - Backup: ${day.morning.alternative}`,
        `- **Afternoon:** ${day.afternoon.activity} (${day.afternoon.location}, ${day.afternoon.durationHours}h) — Est. ${trip.currency} ${day.afternoon.estimatedCost}`,
        `  - Backup: ${day.afternoon.alternative}`,
        `- **Evening:** ${day.evening.activity} (${day.evening.location}, ${day.evening.durationHours}h) — Est. ${trip.currency} ${day.evening.estimatedCost}`,
        `  - Backup: ${day.evening.alternative}`,
        `- **Meals:** Breakfast: ${day.meals.breakfast} · Lunch: ${day.meals.lunch} · Dinner: ${day.meals.dinner}`,
        `- **Estimated Day Total:** ${trip.currency} ${day.estimatedDayCost}`,
        ''
      );
    }
    lines.push('---', it.budgetBreakdownJson.disclaimer);
  }
  const blob = new Blob([lines.join('\n')], { type: 'text/markdown;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${trip.destination.toLowerCase().replace(/\s+/g, '-')}-itinerary.md`;
  a.click();
  URL.revokeObjectURL(url);
}

export function TripPlannerView({
  profile,
  initialDestination,
  initialTrip,
  onTripSaved,
  onOpenBudget,
}: TripPlannerViewProps) {
  const [origin, setOrigin] = useState(profile?.homeCity || 'Bengaluru');
  const [destination, setDestination] = useState(initialDestination || initialTrip?.destination || '');
  const [startDate, setStartDate] = useState(initialTrip?.startDate || '');
  const [endDate, setEndDate] = useState(initialTrip?.endDate || '');
  const [durationDays, setDurationDays] = useState(initialTrip?.durationDays || 5);
  const [travelers, setTravelers] = useState(initialTrip?.travelers || 2);
  const [totalBudget, setTotalBudget] = useState(initialTrip ? Number(initialTrip.totalBudget) : 25000);
  const [currency, setCurrency] = useState(initialTrip?.currency || profile?.preferredCurrency || 'INR');
  const [transportMode, setTransportMode] = useState(initialTrip?.transportMode || 'Mixed');
  const [accommodationType, setAccommodationType] = useState(
    initialTrip?.accommodationType || 'Boutique Hotel'
  );
  const [dietaryPref, setDietaryPref] = useState(initialTrip?.dietaryPref || 'No Restrictions');
  const [accessibilityNotes, setAccessibilityNotes] = useState(
    initialTrip?.accessibilityNotes || ''
  );
  const [interests, setInterests] = useState<string[]>(initialTrip?.interests || ['Mountains', 'Local Food']);

  const [activeTrip, setActiveTrip] = useState<TripDTO | null>(initialTrip ?? null);
  const [loading, setLoading] = useState(false);
  const [regenerating, setRegenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (initialDestination) setDestination(initialDestination);
  }, [initialDestination]);

  useEffect(() => {
    if (initialTrip) setActiveTrip(initialTrip);
  }, [initialTrip]);

  function toggleInterest(tag: string) {
    setInterests((prev) =>
      prev.includes(tag) ? prev.filter((item) => item !== tag) : [...prev, tag]
    );
  }

  async function handleGenerate(e: React.FormEvent) {
    e.preventDefault();
    if (!origin.trim() || !destination.trim() || loading) return;
    setLoading(true);
    setError(null);
    try {
      const res = await authFetch('/api/v1/trips/plan', {
        method: 'POST',
        body: JSON.stringify({
          origin: origin.trim(),
          destination: destination.trim(),
          startDate: startDate || null,
          endDate: endDate || null,
          durationDays: Number(durationDays),
          travelers: Number(travelers),
          totalBudget: Number(totalBudget),
          currency,
          transportMode,
          accommodationType,
          interests,
          dietaryPref,
          accessibilityNotes,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not generate itinerary.');
      setActiveTrip(data.trip);
      onTripSaved(data.trip);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Itinerary generation failed.');
    } finally {
      setLoading(false);
    }
  }

  async function handleRegenerate() {
    if (!activeTrip || regenerating) return;
    setRegenerating(true);
    setError(null);
    try {
      const res = await authFetch(`/api/v1/trips/${activeTrip.id}/regenerate`, { method: 'POST' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to regenerate itinerary.');
      setActiveTrip(data.trip);
      onTripSaved(data.trip);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Regeneration failed.');
    } finally {
      setRegenerating(false);
    }
  }

  const it = activeTrip?.latestItinerary;

  return (
    <div className="space-y-8">
      <div className="pb-5 border-b border-[#1E293B]">
        <h1 className="font-display text-2xl font-bold text-white tracking-tight">
          Intelligent Trip Planner
        </h1>
        <p className="text-sm text-[#94A3B8] mt-1">
          Generate a weather-aware, day-by-day itinerary with clearly labeled cost estimates and booking search links.
        </p>
      </div>

      {/* Form */}
      <form
        onSubmit={handleGenerate}
        className="bg-[#111827] border border-[#1E293B] rounded-xl p-6 space-y-5"
      >
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <label className="block">
            <span className="text-xs font-medium text-[#CBD5E1] block mb-1.5">Origin</span>
            <input
              required
              value={origin}
              onChange={(e) => setOrigin(e.target.value)}
              placeholder="Bengaluru"
              className="w-full bg-[#0B1120] border border-[#1E293B] focus:border-[#3B82F6] focus:outline-none rounded-lg px-3.5 py-2.5 text-sm text-white"
            />
          </label>
          <label className="block">
            <span className="text-xs font-medium text-[#CBD5E1] block mb-1.5">Destination</span>
            <input
              required
              value={destination}
              onChange={(e) => setDestination(e.target.value)}
              placeholder="Manali"
              className="w-full bg-[#0B1120] border border-[#1E293B] focus:border-[#3B82F6] focus:outline-none rounded-lg px-3.5 py-2.5 text-sm text-white"
            />
          </label>
          <label className="block">
            <span className="text-xs font-medium text-[#CBD5E1] block mb-1.5">Start Date (optional)</span>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="w-full bg-[#0B1120] border border-[#1E293B] focus:border-[#3B82F6] focus:outline-none rounded-lg px-3.5 py-2.5 text-sm text-white"
            />
          </label>
          <label className="block">
            <span className="text-xs font-medium text-[#CBD5E1] block mb-1.5">End Date (optional)</span>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="w-full bg-[#0B1120] border border-[#1E293B] focus:border-[#3B82F6] focus:outline-none rounded-lg px-3.5 py-2.5 text-sm text-white"
            />
          </label>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-4">
          <label className="block">
            <span className="text-xs font-medium text-[#CBD5E1] block mb-1.5">Duration (days)</span>
            <input
              type="number"
              min={1}
              max={14}
              value={durationDays}
              onChange={(e) => setDurationDays(Number(e.target.value))}
              className="w-full bg-[#0B1120] border border-[#1E293B] focus:border-[#3B82F6] focus:outline-none rounded-lg px-3.5 py-2.5 text-sm text-white tabular-nums"
            />
          </label>
          <label className="block">
            <span className="text-xs font-medium text-[#CBD5E1] block mb-1.5">Travelers</span>
            <input
              type="number"
              min={1}
              max={20}
              value={travelers}
              onChange={(e) => setTravelers(Number(e.target.value))}
              className="w-full bg-[#0B1120] border border-[#1E293B] focus:border-[#3B82F6] focus:outline-none rounded-lg px-3.5 py-2.5 text-sm text-white tabular-nums"
            />
          </label>
          <label className="block">
            <span className="text-xs font-medium text-[#CBD5E1] block mb-1.5">Total Budget</span>
            <input
              type="number"
              min={500}
              value={totalBudget}
              onChange={(e) => setTotalBudget(Number(e.target.value))}
              className="w-full bg-[#0B1120] border border-[#1E293B] focus:border-[#3B82F6] focus:outline-none rounded-lg px-3.5 py-2.5 text-sm text-white tabular-nums"
            />
          </label>
          <label className="block">
            <span className="text-xs font-medium text-[#CBD5E1] block mb-1.5">Currency</span>
            <select
              value={currency}
              onChange={(e) => setCurrency(e.target.value)}
              className="w-full bg-[#0B1120] border border-[#1E293B] focus:border-[#3B82F6] focus:outline-none rounded-lg px-3.5 py-2.5 text-sm text-white"
            >
              {['INR', 'USD', 'EUR', 'GBP', 'JPY', 'SGD'].map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="text-xs font-medium text-[#CBD5E1] block mb-1.5">Transport</span>
            <select
              value={transportMode}
              onChange={(e) => setTransportMode(e.target.value)}
              className="w-full bg-[#0B1120] border border-[#1E293B] focus:border-[#3B82F6] focus:outline-none rounded-lg px-3.5 py-2.5 text-sm text-white"
            >
              {['Mixed', 'Flight', 'Train', 'Bus', 'Road Trip / Car Rental'].map((m) => (
                <option key={m} value={m}>{m}</option>
              ))}
            </select>
          </label>
        </div>

        <div className="grid sm:grid-cols-3 gap-4">
          <label className="block">
            <span className="text-xs font-medium text-[#CBD5E1] block mb-1.5">Accommodation</span>
            <select
              value={accommodationType}
              onChange={(e) => setAccommodationType(e.target.value)}
              className="w-full bg-[#0B1120] border border-[#1E293B] focus:border-[#3B82F6] focus:outline-none rounded-lg px-3.5 py-2.5 text-sm text-white"
            >
              {['Hostel / Budget Stay', 'Homestay', 'Boutique Hotel', 'Resort', 'Flexible'].map((a) => (
                <option key={a} value={a}>{a}</option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="text-xs font-medium text-[#CBD5E1] block mb-1.5">Dietary Preference</span>
            <input
              value={dietaryPref}
              onChange={(e) => setDietaryPref(e.target.value)}
              placeholder="Vegetarian, Halal, Vegan, None"
              className="w-full bg-[#0B1120] border border-[#1E293B] focus:border-[#3B82F6] focus:outline-none rounded-lg px-3.5 py-2.5 text-sm text-white"
            />
          </label>
          <label className="block">
            <span className="text-xs font-medium text-[#CBD5E1] block mb-1.5">Accessibility Needs</span>
            <input
              value={accessibilityNotes}
              onChange={(e) => setAccessibilityNotes(e.target.value)}
              placeholder="Step-free access, slower pace…"
              className="w-full bg-[#0B1120] border border-[#1E293B] focus:border-[#3B82F6] focus:outline-none rounded-lg px-3.5 py-2.5 text-sm text-white"
            />
          </label>
        </div>

        <div>
          <span className="text-xs font-medium text-[#CBD5E1] block mb-2">Travel Interests</span>
          <div className="flex flex-wrap gap-2">
            {INTEREST_OPTIONS.map((tag) => {
              const selected = interests.includes(tag);
              return (
                <button
                  key={tag}
                  type="button"
                  onClick={() => toggleInterest(tag)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md border transition-colors cursor-pointer whitespace-nowrap ${
                    selected
                      ? 'bg-[#3B82F6]/20 border-[#3B82F6] text-white'
                      : 'bg-[#0B1120] border-[#1E293B] text-[#94A3B8] hover:text-white'
                  }`}
                >
                  {tag}
                </button>
              );
            })}
          </div>
        </div>

        {error && (
          <div className="p-3.5 rounded-lg border border-red-900/60 bg-red-950/35 text-xs text-red-200">
            {error}
          </div>
        )}

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={loading}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#3B82F6] hover:bg-[#2563EB] disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <CalendarRange className="h-4 w-4" />}
            <span>{loading ? 'Building Itinerary…' : 'Generate & Save Trip'}</span>
          </button>
        </div>
      </form>

      {/* Generated Itinerary Display */}
      {activeTrip && it && (
        <div className="space-y-6">
          <div className="bg-[#111827] border border-[#1E293B] rounded-xl p-6">
            <div className="flex flex-wrap items-start justify-between gap-4 mb-4">
              <div>
                <h2 className="font-display text-xl font-bold text-white">{activeTrip.title}</h2>
                <p className="text-xs text-[#94A3B8] mt-1 tabular-nums">
                  {activeTrip.origin} to {activeTrip.destination} · {activeTrip.durationDays} days ·{' '}
                  {activeTrip.travelers} travelers · Version {it.version}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleRegenerate}
                  disabled={regenerating}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#E2E8F0] bg-[#161F33] hover:bg-[#1E293B] border border-[#334155] rounded-lg cursor-pointer disabled:opacity-50"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${regenerating ? 'animate-spin' : ''}`} />
                  <span>Regenerate</span>
                </button>
                <button
                  type="button"
                  onClick={() => onOpenBudget(activeTrip.id)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#E2E8F0] bg-[#161F33] hover:bg-[#1E293B] border border-[#334155] rounded-lg cursor-pointer"
                >
                  <span>Open Budget</span>
                </button>
                <button
                  type="button"
                  onClick={() => exportTripMarkdown(activeTrip)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-[#3B82F6] hover:bg-[#2563EB] rounded-lg cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Export Markdown</span>
                </button>
              </div>
            </div>
            <p className="text-sm text-[#CBD5E1] leading-relaxed">{it.summary}</p>
            <p className="text-xs text-[#94A3B8] mt-3 pt-3 border-t border-[#1E293B]">
              {it.budgetBreakdownJson.disclaimer}
            </p>
          </div>

          {/* Day-by-Day Schedule */}
          <div className="space-y-4">
            {it.daysJson.map((day) => (
              <section
                key={day.day}
                className="bg-[#111827] border border-[#1E293B] rounded-xl overflow-hidden"
              >
                <div className="px-6 py-4 border-b border-[#1E293B] flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="font-display text-base font-semibold text-white">
                      Day {day.day}: {day.title}
                    </h3>
                    <p className="text-xs text-[#94A3B8] mt-0.5">
                      {day.theme}
                      {day.weatherNote ? ` · ${day.weatherNote}` : ''}
                    </p>
                  </div>
                  <span className="font-mono text-xs text-[#CBD5E1] tabular-nums">
                    Est. {activeTrip.currency} {Math.round(day.estimatedDayCost).toLocaleString()}
                  </span>
                </div>

                <div className="divide-y divide-[#1E293B]">
                  {(['morning', 'afternoon', 'evening'] as const).map((slotKey) => {
                    const slot = day[slotKey];
                    if (!slot) return null;
                    return (
                      <div key={slotKey} className="px-6 py-4 grid md:grid-cols-12 gap-4">
                        <div className="md:col-span-2">
                          <p className="text-xs font-semibold text-[#93C5FD] capitalize">{slotKey}</p>
                          <p className="text-xs text-[#64748B] mt-0.5 tabular-nums">
                            {slot.durationHours} hr
                          </p>
                        </div>
                        <div className="md:col-span-7 space-y-1">
                          <p className="text-sm font-medium text-white">{slot.activity}</p>
                          <p className="text-xs text-[#94A3B8]">
                            {slot.location} · Transit: {slot.transportTip}
                          </p>
                          <p className="text-xs text-[#64748B]">Backup: {slot.alternative}</p>
                        </div>
                        <div className="md:col-span-3 md:text-right">
                          <p className="font-mono text-sm text-[#E2E8F0] tabular-nums">
                            {activeTrip.currency} {Math.round(slot.estimatedCost).toLocaleString()}
                          </p>
                          <p className="text-[11px] text-[#64748B]">
                            {slot.isVerifiedPrice ? 'Verified price' : 'Estimate'}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="px-6 py-3 bg-[#0F172A] border-t border-[#1E293B] text-xs text-[#94A3B8]">
                  Meals — Breakfast: {day.meals.breakfast} · Lunch: {day.meals.lunch} · Dinner:{' '}
                  {day.meals.dinner}
                </div>
              </section>
            ))}
          </div>

          {/* Transport & Accommodation Comparisons */}
          <div className="grid lg:grid-cols-2 gap-6">
            <section className="bg-[#111827] border border-[#1E293B] rounded-xl p-5">
              <h3 className="font-display text-base font-semibold text-white mb-4">
                Transport Options (Estimates)
              </h3>
              <div className="divide-y divide-[#1E293B]">
                {it.transportOptionsJson.map((opt, idx) => (
                  <div key={`${opt.mode}-${idx}`} className="py-3 flex items-start justify-between gap-3">
                    <div>
                      <p className="text-sm font-medium text-white">{opt.mode}</p>
                      <p className="text-xs text-[#94A3B8] mt-0.5">{opt.providerNote}</p>
                      <p className="text-xs text-[#64748B] mt-0.5 tabular-nums">
                        {opt.duration} · {opt.estimatedCost}
                      </p>
                    </div>
                    {opt.bookingSearchUrl && (
                      <a
                        href={opt.bookingSearchUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-xs text-[#60A5FA] hover:text-[#93C5FD] whitespace-nowrap shrink-0"
                      >
                        <span>Check</span>
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                  </div>
                ))}
              </div>
            </section>

            <section className="bg-[#111827] border border-[#1E293B] rounded-xl p-5">
              <h3 className="font-display text-base font-semibold text-white mb-4">
                Stay Categories (Estimates)
              </h3>
              <div className="divide-y divide-[#1E293B]">
                {it.accommodationOptionsJson.map((stay, idx) => (
                  <div key={`${stay.category}-${idx}`} className="py-3 flex items-start justify-between gap-3">
                    <div>
                      <p className="text-sm font-medium text-white">
                        {stay.category} · {stay.area}
                      </p>
                      <p className="text-xs text-[#94A3B8] mt-0.5">{stay.highlights}</p>
                      <p className="text-xs text-[#64748B] mt-0.5 tabular-nums">
                        {stay.priceRangePerNight}
                      </p>
                    </div>
                    {stay.bookingSearchUrl && (
                      <a
                        href={stay.bookingSearchUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-xs text-[#60A5FA] hover:text-[#93C5FD] whitespace-nowrap shrink-0"
                      >
                        <span>Check</span>
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                  </div>
                ))}
              </div>
            </section>
          </div>
        </div>
      )}
    </div>
  );
}
