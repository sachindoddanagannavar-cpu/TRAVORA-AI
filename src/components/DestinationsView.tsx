import { useState } from 'react';
import {
  Bookmark,
  CloudSun,
  Loader2,
  MapPin,
  Search,
  X,
} from 'lucide-react';
import { CURATED_DESTINATIONS } from '../data/destinations.ts';
import { authFetch } from '../lib/firebase.ts';
import type { DestinationCard, WeatherResult } from '../types/travel.ts';
import { SafeImage } from './SafeImage.tsx';

interface DestinationsViewProps {
  savedSlugs: Set<string>;
  onSavedChanged: () => void;
  onPlanDestination: (dest: DestinationCard) => void;
}

const CATEGORIES = [
  'All',
  'Mountains',
  'Cultural',
  'Beaches',
  'Historical',
  'Adventure',
  'Hidden Gems',
  'Family',
  'Budget',
];

export function DestinationsView({
  savedSlugs,
  onSavedChanged,
  onPlanDestination,
}: DestinationsViewProps) {
  const [category, setCategory] = useState('All');
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<DestinationCard | null>(null);
  const [weather, setWeather] = useState<WeatherResult | null>(null);
  const [weatherLoading, setWeatherLoading] = useState(false);
  const [weatherError, setWeatherError] = useState<string | null>(null);
  const [busySlug, setBusySlug] = useState<string | null>(null);

  const filtered = CURATED_DESTINATIONS.filter((d) => {
    const matchesCat = category === 'All' || d.category === category;
    const q = query.trim().toLowerCase();
    const matchesQ =
      !q ||
      d.name.toLowerCase().includes(q) ||
      d.country.toLowerCase().includes(q) ||
      d.region.toLowerCase().includes(q) ||
      d.summary.toLowerCase().includes(q);
    return matchesCat && matchesQ;
  });

  async function openDetail(dest: DestinationCard) {
    setSelected(dest);
    setWeather(null);
    setWeatherError(null);
    setWeatherLoading(true);
    try {
      const res = await fetch(`/api/v1/weather?location=${encodeURIComponent(dest.name)}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Weather unavailable');
      setWeather(data.weather);
    } catch (err) {
      setWeatherError(err instanceof Error ? err.message : 'Unable to fetch live weather.');
    } finally {
      setWeatherLoading(false);
    }
  }

  async function handleToggleSave(dest: DestinationCard, e: React.MouseEvent) {
    e.stopPropagation();
    setBusySlug(dest.slug);
    try {
      const res = await authFetch('/api/v1/saved-destinations/toggle', {
        method: 'POST',
        body: JSON.stringify({
          slug: dest.slug,
          name: dest.name,
          country: dest.country,
          category: dest.category,
          summary: dest.summary,
          bestSeason: dest.bestSeason,
          estimatedBudget: dest.approxBudgetPerPerson,
          imageUrl: dest.imageUrl,
        }),
      });
      if (res.ok) onSavedChanged();
    } finally {
      setBusySlug(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-5 border-b border-[#1E293B]">
        <div>
          <h1 className="font-display text-2xl font-bold text-white tracking-tight">
            Destination Explorer
          </h1>
          <p className="text-sm text-[#94A3B8] mt-1">
            Browse curated guides with live Open-Meteo weather checks and realistic budget ranges.
          </p>
        </div>
        <div className="relative w-full md:w-72">
          <Search className="h-4 w-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search destinations…"
            className="w-full bg-[#111827] border border-[#1E293B] focus:border-[#3B82F6] focus:outline-none rounded-lg pl-9 pr-3 py-2 text-sm text-white placeholder-[#64748B]"
          />
        </div>
      </div>

      {/* Category Filter Buttons */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {CATEGORIES.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setCategory(cat)}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              category === cat
                ? 'bg-[#3B82F6] text-white'
                : 'bg-[#111827] text-[#94A3B8] hover:text-white border border-[#1E293B]'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* Grid */}
      {filtered.length === 0 ? (
        <div className="p-10 text-center bg-[#111827] border border-[#1E293B] rounded-xl text-sm text-[#94A3B8]">
          No curated destinations matched that search. Try clearing the filter.
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {filtered.map((dest) => {
            const isSaved = savedSlugs.has(dest.slug);
            return (
              <article
                key={dest.slug}
                onClick={() => openDetail(dest)}
                className="group bg-[#111827] border border-[#1E293B] hover:border-[#334155] rounded-xl overflow-hidden flex flex-col cursor-pointer transition-colors"
              >
                <div className="aspect-[4/3] overflow-hidden bg-[#161F33]">
                  <SafeImage
                    src={dest.imageUrl}
                    alt={`${dest.name}, ${dest.country}`}
                    className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                    fallbackTitle={`${dest.name} · ${dest.region}`}
                  />
                </div>
                <div className="p-5 flex-1 flex flex-col">
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <div className="flex items-center gap-1.5 text-xs text-[#94A3B8]">
                      <MapPin className="h-3.5 w-3.5 text-[#3B82F6]" />
                      <span>{dest.country}</span>
                      <span aria-hidden="true">·</span>
                      <span>{dest.category}</span>
                    </div>
                    <button
                      type="button"
                      disabled={busySlug === dest.slug}
                      onClick={(e) => handleToggleSave(dest, e)}
                      aria-label={isSaved ? 'Remove bookmark' : 'Save destination'}
                      className={`p-1.5 rounded-md transition-colors cursor-pointer ${
                        isSaved ? 'text-[#60A5FA]' : 'text-[#64748B] hover:text-white'
                      }`}
                    >
                      <Bookmark className="h-4 w-4" fill={isSaved ? 'currentColor' : 'none'} />
                    </button>
                  </div>
                  <h2 className="font-display text-lg font-semibold text-white mb-1">{dest.name}</h2>
                  <p className="text-sm text-[#94A3B8] line-clamp-2 flex-1 mb-4">{dest.summary}</p>
                  <div className="pt-3 border-t border-[#1E293B] text-xs text-[#CBD5E1] flex items-center justify-between gap-2">
                    <span className="truncate">{dest.bestSeason}</span>
                    <span className="tabular-nums shrink-0">{dest.approxBudgetPerPerson.split('(')[0].trim()}</span>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Detail Modal */}
      {selected && (
        <div
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setSelected(null)}
        >
          <div
            className="bg-[#111827] border border-[#1E293B] rounded-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="aspect-[16/8] relative overflow-hidden bg-[#161F33]">
              <SafeImage
                src={selected.imageUrl}
                alt={selected.name}
                className="w-full h-full object-cover"
                fallbackTitle={selected.name}
              />
              <button
                type="button"
                onClick={() => setSelected(null)}
                aria-label="Close detail"
                className="absolute top-3 right-3 p-2 bg-[#0B1120]/80 text-white rounded-lg hover:bg-[#0B1120] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="p-6 space-y-5">
              <div>
                <p className="text-xs text-[#94A3B8] mb-1">
                  {selected.region}, {selected.country} · {selected.category}
                </p>
                <h2 className="font-display text-2xl font-bold text-white">{selected.name}</h2>
                <p className="text-sm text-[#CBD5E1] mt-2 leading-relaxed">{selected.summary}</p>
              </div>

              <div className="grid sm:grid-cols-2 gap-4 pt-4 border-t border-[#1E293B] text-xs">
                <div>
                  <p className="text-[#64748B] mb-1">Best visiting season</p>
                  <p className="text-white font-medium">{selected.bestSeason}</p>
                </div>
                <div>
                  <p className="text-[#64748B] mb-1">Approximate budget</p>
                  <p className="text-white font-medium tabular-nums">{selected.approxBudgetPerPerson}</p>
                </div>
              </div>

              <div className="pt-4 border-t border-[#1E293B]">
                <h3 className="text-xs font-semibold text-[#94A3B8] mb-2">Live Weather (Open-Meteo)</h3>
                {weatherLoading && (
                  <div className="flex items-center gap-2 text-xs text-[#94A3B8]">
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-[#3B82F6]" />
                    <span>Fetching live conditions…</span>
                  </div>
                )}
                {weatherError && <p className="text-xs text-[#94A3B8]">{weatherError}</p>}
                {weather && (
                  <div className="flex items-start gap-3 text-sm text-[#E2E8F0]">
                    <CloudSun className="h-5 w-5 text-[#60A5FA] shrink-0 mt-0.5" />
                    <div>
                      <p className="font-medium tabular-nums">
                        {weather.current.temperatureC}°C · {weather.current.conditionLabel} · Humidity{' '}
                        {weather.current.humidityPct}% · Wind {weather.current.windKmh} km/h
                      </p>
                      <p className="text-xs text-[#94A3B8] mt-1">{weather.travelGuidance}</p>
                    </div>
                  </div>
                )}
              </div>

              <div className="grid sm:grid-cols-2 gap-4 pt-4 border-t border-[#1E293B]">
                <div>
                  <h3 className="text-xs font-semibold text-[#94A3B8] mb-2">Top attractions</h3>
                  <ul className="space-y-1 text-sm text-[#E2E8F0]">
                    {selected.highlights.map((h) => (
                      <li key={h}>· {h}</li>
                    ))}
                  </ul>
                </div>
                <div>
                  <h3 className="text-xs font-semibold text-[#94A3B8] mb-2">Nearby places</h3>
                  <ul className="space-y-1 text-sm text-[#E2E8F0]">
                    {selected.nearbyPlaces.map((p) => (
                      <li key={p}>· {p}</li>
                    ))}
                  </ul>
                </div>
              </div>

              <div className="pt-4 border-t border-[#1E293B]">
                <h3 className="text-xs font-semibold text-[#94A3B8] mb-2">Travel tips</h3>
                <ul className="space-y-1.5 text-xs text-[#CBD5E1] leading-relaxed">
                  {selected.travelTips.map((tip) => (
                    <li key={tip}>— {tip}</li>
                  ))}
                </ul>
              </div>

              <div className="pt-4 border-t border-[#1E293B] flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setSelected(null)}
                  className="px-4 py-2 text-sm font-medium text-[#CBD5E1] hover:text-white border border-[#334155] rounded-lg cursor-pointer"
                >
                  Close
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onPlanDestination(selected);
                    setSelected(null);
                  }}
                  className="px-4 py-2 text-sm font-semibold text-white bg-[#3B82F6] hover:bg-[#2563EB] rounded-lg cursor-pointer"
                >
                  Plan Trip to {selected.name}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
