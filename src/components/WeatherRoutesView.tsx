import { useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  CloudSun,
  ExternalLink,
  Loader2,
  MapPin,
  Search,
} from 'lucide-react';
import { authFetch } from '../lib/firebase.ts';
import type { CitationSource, WeatherResult } from '../types/travel.ts';

export function WeatherRoutesView() {
  const [weatherQuery, setWeatherQuery] = useState('Manali');
  const [weather, setWeather] = useState<WeatherResult | null>(null);
  const [weatherLoading, setWeatherLoading] = useState(false);
  const [weatherError, setWeatherError] = useState<string | null>(null);

  const [placeQuery, setPlaceQuery] = useState('Cafes and viewpoints in Old Manali');
  const [placeMarkdown, setPlaceMarkdown] = useState<string | null>(null);
  const [places, setPlaces] = useState<CitationSource[]>([]);
  const [placeLoading, setPlaceLoading] = useState(false);
  const [placeError, setPlaceError] = useState<string | null>(null);

  async function loadWeather(e?: React.FormEvent) {
    if (e) e.preventDefault();
    if (!weatherQuery.trim() || weatherLoading) return;
    setWeatherLoading(true);
    setWeatherError(null);
    try {
      const res = await fetch(`/api/v1/weather?location=${encodeURIComponent(weatherQuery.trim())}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Weather lookup failed.');
      setWeather(data.weather);
    } catch (err) {
      setWeatherError(err instanceof Error ? err.message : 'Unable to fetch forecast.');
    } finally {
      setWeatherLoading(false);
    }
  }

  async function discoverPlaces(e?: React.FormEvent) {
    if (e) e.preventDefault();
    if (!placeQuery.trim() || placeLoading) return;
    setPlaceLoading(true);
    setPlaceError(null);
    try {
      const res = await authFetch('/api/v1/places/discover', {
        method: 'POST',
        body: JSON.stringify({ query: placeQuery.trim() }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Place discovery failed.');
      setPlaceMarkdown(data.markdown);
      setPlaces(data.places ?? []);
    } catch (err) {
      setPlaceError(err instanceof Error ? err.message : 'Unable to search grounded places.');
    } finally {
      setPlaceLoading(false);
    }
  }

  return (
    <div className="space-y-8">
      <div className="pb-5 border-b border-[#1E293B]">
        <h1 className="font-display text-2xl font-bold text-white tracking-tight">
          Weather Intelligence &amp; Place Explorer
        </h1>
        <p className="text-sm text-[#94A3B8] mt-1">
          Live Open-Meteo 7-day forecasts paired with grounded Google Maps place citations.
        </p>
      </div>

      {/* Weather Intelligence */}
      <section className="bg-[#111827] border border-[#1E293B] rounded-xl p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <CloudSun className="h-5 w-5 text-[#60A5FA]" />
            <h2 className="font-display text-lg font-semibold text-white">Live Forecast</h2>
          </div>
          <form onSubmit={loadWeather} className="flex items-center gap-2 w-full sm:w-auto">
            <input
              value={weatherQuery}
              onChange={(e) => setWeatherQuery(e.target.value)}
              placeholder="Enter city (e.g., Kyoto)"
              className="flex-1 sm:w-60 bg-[#0B1120] border border-[#1E293B] focus:border-[#3B82F6] focus:outline-none rounded-lg px-3.5 py-2 text-sm text-white"
            />
            <button
              type="submit"
              disabled={weatherLoading}
              className="px-4 py-2 text-sm font-semibold text-white bg-[#3B82F6] hover:bg-[#2563EB] rounded-lg cursor-pointer whitespace-nowrap"
            >
              {weatherLoading ? 'Loading…' : 'Check Weather'}
            </button>
          </form>
        </div>

        {weatherError && (
          <div className="p-3.5 rounded-lg border border-red-900/60 bg-red-950/35 text-xs text-red-200">
            {weatherError}
          </div>
        )}

        {weather && (
          <div className="space-y-6">
            <div className="grid sm:grid-cols-4 gap-4">
              <div className="bg-[#0B1120] border border-[#1E293B] rounded-lg p-4">
                <p className="text-xs text-[#64748B] mb-1">Location</p>
                <p className="text-sm font-semibold text-white">
                  {weather.locationName}
                  {weather.country ? `, ${weather.country}` : ''}
                </p>
                <p className="text-xs text-[#94A3B8] mt-1">{weather.current.conditionLabel}</p>
              </div>
              <div className="bg-[#0B1120] border border-[#1E293B] rounded-lg p-4">
                <p className="text-xs text-[#64748B] mb-1">Current Temp</p>
                <p className="font-mono text-2xl font-semibold text-white tabular-nums">
                  {weather.current.temperatureC}°C
                </p>
                <p className="text-xs text-[#94A3B8] tabular-nums">
                  Feels like {weather.current.apparentTemperatureC}°C
                </p>
              </div>
              <div className="bg-[#0B1120] border border-[#1E293B] rounded-lg p-4">
                <p className="text-xs text-[#64748B] mb-1">Humidity</p>
                <p className="font-mono text-2xl font-semibold text-[#93C5FD] tabular-nums">
                  {weather.current.humidityPct}%
                </p>
              </div>
              <div className="bg-[#0B1120] border border-[#1E293B] rounded-lg p-4">
                <p className="text-xs text-[#64748B] mb-1">Wind Speed</p>
                <p className="font-mono text-2xl font-semibold text-white tabular-nums">
                  {weather.current.windKmh} km/h
                </p>
              </div>
            </div>

            <div className="h-60 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={weather.daily}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1E293B" />
                  <XAxis dataKey="date" stroke="#94A3B8" fontSize={11} />
                  <YAxis stroke="#94A3B8" fontSize={11} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0F172A',
                      borderColor: '#334155',
                      borderRadius: '8px',
                      fontSize: '12px',
                    }}
                  />
                  <Bar
                    dataKey="precipitationProbPct"
                    name="Rain Probability (%)"
                    fill="#3B82F6"
                    radius={[4, 4, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>

            <div className="grid md:grid-cols-2 gap-4 pt-4 border-t border-[#1E293B]">
              <div>
                <h3 className="text-xs font-semibold text-[#94A3B8] mb-2">Travel guidance</h3>
                <p className="text-sm text-[#CBD5E1] leading-relaxed">{weather.travelGuidance}</p>
              </div>
              <div>
                <h3 className="text-xs font-semibold text-[#94A3B8] mb-2">Indoor alternatives</h3>
                <ul className="space-y-1 text-xs text-[#CBD5E1]">
                  {weather.indoorAlternatives.map((alt) => (
                    <li key={alt}>— {alt}</li>
                  ))}
                </ul>
              </div>
            </div>
            <p className="text-[11px] text-[#64748B]">
              Source: {weather.source} · Coordinates {weather.latitude.toFixed(3)},{' '}
              {weather.longitude.toFixed(3)} · Timezone {weather.timezone}
            </p>
          </div>
        )}
      </section>

      {/* Grounded Place & Route Discovery */}
      <section className="bg-[#111827] border border-[#1E293B] rounded-xl p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <MapPin className="h-5 w-5 text-[#818CF8]" />
            <div>
              <h2 className="font-display text-lg font-semibold text-white">
                Grounded Place &amp; Route Explorer
              </h2>
              <p className="text-xs text-[#64748B]">
                Powered by Gemini Maps Grounding with clickable external map links.
              </p>
            </div>
          </div>
          <form onSubmit={discoverPlaces} className="flex items-center gap-2 w-full sm:w-auto">
            <div className="relative flex-1 sm:w-72">
              <Search className="h-4 w-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                value={placeQuery}
                onChange={(e) => setPlaceQuery(e.target.value)}
                placeholder="Restaurants, attractions, routes…"
                className="w-full bg-[#0B1120] border border-[#1E293B] focus:border-[#3B82F6] focus:outline-none rounded-lg pl-9 pr-3 py-2 text-sm text-white"
              />
            </div>
            <button
              type="submit"
              disabled={placeLoading}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold text-white bg-[#3B82F6] hover:bg-[#2563EB] rounded-lg cursor-pointer whitespace-nowrap"
            >
              {placeLoading && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>Explore</span>
            </button>
          </form>
        </div>

        {placeError && (
          <div className="p-3.5 rounded-lg border border-red-900/60 bg-red-950/35 text-xs text-red-200">
            {placeError}
          </div>
        )}

        {placeMarkdown && (
          <div className="space-y-4">
            <div className="travora-prose bg-[#0B1120] border border-[#1E293B] rounded-lg p-5">
              <ReactMarkdown remarkPlugins={[remarkGfm]}>{placeMarkdown}</ReactMarkdown>
            </div>
            {places.length > 0 && (
              <div>
                <h3 className="text-xs font-semibold text-[#94A3B8] mb-2">
                  Verified Google Maps Links
                </h3>
                <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {places.map((p) => (
                    <a
                      key={p.url}
                      href={p.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="p-3.5 bg-[#0B1120] border border-[#1E293B] hover:border-[#3B82F6] rounded-lg flex items-start justify-between gap-2 transition-colors"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-white truncate">
                          {p.title || 'Open in Google Maps'}
                        </p>
                        {p.reviewSnippet && (
                          <p className="text-xs text-[#94A3B8] mt-1 line-clamp-2">
                            {p.reviewSnippet}
                          </p>
                        )}
                      </div>
                      <ExternalLink className="h-3.5 w-3.5 text-[#60A5FA] shrink-0 mt-0.5" />
                    </a>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
