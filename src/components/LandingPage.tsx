import { useState } from 'react';
import { motion } from 'framer-motion';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {
  ArrowRight,
  CalendarRange,
  CloudSun,
  Compass,
  ExternalLink,
  Loader2,
  MapPin,
  MessageSquare,
  Send,
  Wallet,
} from 'lucide-react';
import { CURATED_DESTINATIONS, HERO_IMAGE_URL } from '../data/destinations.ts';
import type { CitationSource, DestinationCard } from '../types/travel.ts';
import { SafeImage } from './SafeImage.tsx';

interface LandingPageProps {
  isAuthenticated: boolean;
  authLoading: boolean;
  onSignIn: () => void;
  onEnterWorkspace: (view?: 'dashboard' | 'chat' | 'planner' | 'destinations') => void;
  onSelectDestinationForPlan: (dest: DestinationCard) => void;
}

const SAMPLE_PROMPTS = [
  'Plan a 5-day trip to Manali from Bengaluru with a budget of ₹25,000',
  'Best 4-day cultural itinerary for Kyoto in autumn with daily estimates',
  'Weekend budget coastal escape from Bengaluru under ₹12,000',
];

export function LandingPage({
  isAuthenticated,
  authLoading,
  onSignIn,
  onEnterWorkspace,
  onSelectDestinationForPlan,
}: LandingPageProps) {
  const [previewInput, setPreviewInput] = useState(SAMPLE_PROMPTS[0]);
  const [previewReply, setPreviewReply] = useState<string | null>(null);
  const [previewSources, setPreviewSources] = useState<CitationSource[]>([]);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewError, setPreviewError] = useState<string | null>(null);

  const featuredDestinations = CURATED_DESTINATIONS.filter((d) => d.imageUrl).slice(0, 4);

  async function runPreview(promptText?: string) {
    const query = (promptText ?? previewInput).trim();
    if (!query || previewLoading) return;
    setPreviewInput(query);
    setPreviewLoading(true);
    setPreviewError(null);
    try {
      const res = await fetch('/api/v1/chat/preview', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: query }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Unable to reach TRAVORA AI right now.');
      }
      setPreviewReply(data.reply);
      setPreviewSources(data.sources ?? []);
    } catch (err) {
      setPreviewError(err instanceof Error ? err.message : 'Preview request failed.');
    } finally {
      setPreviewLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#0B1120] text-[#F8FAFC] flex flex-col">
      {/* Top Bar Contract: exactly 3 zones separated by gap-8 */}
      <header className="sticky top-0 z-40 bg-[#0B1120]/90 backdrop-blur-md border-b border-[#1E293B]">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            className="font-display text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0 cursor-pointer"
          >
            TRAVORA AI
          </button>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-[#94A3B8]">
            <a
              href="#assistant-preview"
              className="hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Assistant
            </a>
            <a
              href="#capabilities"
              className="hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Capabilities
            </a>
            <a
              href="#destinations"
              className="hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Destinations
            </a>
            <a
              href="#workflow"
              className="hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              How It Works
            </a>
          </nav>

          <div className="flex items-center shrink-0">
            <button
              type="button"
              disabled={authLoading}
              onClick={() => (isAuthenticated ? onEnterWorkspace('dashboard') : onSignIn())}
              className="px-4 py-2 text-sm font-semibold text-white bg-[#3B82F6] hover:bg-[#2563EB] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
            >
              {isAuthenticated ? 'Open Workspace' : 'Sign In'}
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* Hero Section */}
        <section className="relative overflow-hidden border-b border-[#1E293B]">
          <div className="absolute inset-0">
            <SafeImage
              src={HERO_IMAGE_URL}
              alt="Snow-capped Himalayan peaks above a misty pine valley at twilight"
              className="w-full h-full object-cover object-center opacity-55"
              fallbackTitle="TRAVORA AI"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#0B1120] via-[#0B1120]/70 to-[#0B1120]/45" />
            <div className="absolute inset-0 bg-gradient-to-r from-[#0B1120]/90 via-[#0B1120]/40 to-transparent" />
          </div>

          <div className="relative max-w-7xl mx-auto px-6 py-24 md:py-32">
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
              className="max-w-2xl"
            >
              <p className="text-sm font-medium text-[#93C5FD] mb-4 tracking-wide">
                Intelligent Travel Companion
              </p>
              <h1
                className="font-display font-bold tracking-tight text-white leading-[1.08] mb-6"
                style={{ fontSize: 'clamp(2.25rem, 4.4vw, 3.85rem)', textWrap: 'balance' }}
              >
                Plan every journey from first question to daily route
              </h1>
              <p className="text-base md:text-lg text-[#CBD5E1] leading-relaxed mb-8 max-w-xl">
                Stop juggling dozens of tabs. Converse naturally to build personalized
                itineraries, compare estimated budgets against live spending, check real
                weather forecasts, and organize trips in one calm workspace.
              </p>
              <div className="flex flex-wrap items-center gap-4">
                <button
                  type="button"
                  onClick={() => (isAuthenticated ? onEnterWorkspace('planner') : onSignIn())}
                  className="inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold text-white bg-[#3B82F6] hover:bg-[#2563EB] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span>Start Planning</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
                <a
                  href="#assistant-preview"
                  className="inline-flex items-center gap-2 px-5 py-3 text-sm font-medium text-[#E2E8F0] hover:text-white border border-[#334155] hover:border-[#475569] bg-[#111827]/70 rounded-lg transition-colors whitespace-nowrap shrink-0"
                >
                  Try Live Assistant
                </a>
              </div>
              <div className="mt-10 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-[#94A3B8]">
                <span>Grounded web &amp; place citations</span>
                <span aria-hidden="true">·</span>
                <span>Live Open-Meteo forecasts</span>
                <span aria-hidden="true">·</span>
                <span>Persistent PostgreSQL trip workspace</span>
              </div>
            </motion.div>
          </div>
        </section>

        {/* Interactive Live AI Assistant Preview */}
        <section id="assistant-preview" className="max-w-7xl mx-auto px-6 py-20 border-b border-[#1E293B]">
          <div className="grid lg:grid-cols-12 gap-12 items-start">
            <div className="lg:col-span-5">
              <h2 className="font-display text-2xl md:text-3xl font-bold tracking-tight text-white mb-4" style={{ textWrap: 'balance' }}>
                Ask in plain language. Get structured answers with clear estimates.
              </h2>
              <p className="text-[#94A3B8] leading-relaxed mb-6">
                Every response separates cited facts from cost estimates. Never claims a
                booking exists without confirmation, and pulls live weather when conditions matter.
              </p>
              <div className="space-y-2.5">
                <p className="text-xs font-medium text-[#64748B]">Sample travel briefs</p>
                {SAMPLE_PROMPTS.map((sample) => (
                  <button
                    key={sample}
                    type="button"
                    onClick={() => runPreview(sample)}
                    className="block w-full text-left px-4 py-3 text-sm text-[#CBD5E1] hover:text-white bg-[#111827] hover:bg-[#161F33] border border-[#1E293B] rounded-lg transition-colors cursor-pointer"
                  >
                    {sample}
                  </button>
                ))}
              </div>
            </div>

            <div className="lg:col-span-7 bg-[#111827] border border-[#1E293B] rounded-xl overflow-hidden">
              <div className="px-5 py-3.5 border-b border-[#1E293B] flex items-center justify-between gap-4">
                <div className="flex items-center gap-2.5 text-sm font-medium text-[#E2E8F0]">
                  <MessageSquare className="h-4 w-4 text-[#818CF8]" />
                  <span>TRAVORA Coordinator Preview</span>
                </div>
                <span className="text-xs text-[#64748B]">Non-saved guest preview</span>
              </div>

              <div className="p-5 min-h-[260px] max-h-[420px] overflow-y-auto">
                {previewLoading && (
                  <div className="flex items-center gap-3 text-sm text-[#94A3B8] py-10 justify-center">
                    <Loader2 className="h-4 w-4 animate-spin text-[#3B82F6]" />
                    <span>Coordinating research, budget estimates, and route notes…</span>
                  </div>
                )}

                {!previewLoading && previewError && (
                  <div className="p-4 rounded-lg border border-red-900/60 bg-red-950/30 text-sm text-red-200">
                    {previewError}
                  </div>
                )}

                {!previewLoading && !previewError && previewReply && (
                  <div className="space-y-4">
                    <div className="travora-prose">
                      <ReactMarkdown remarkPlugins={[remarkGfm]}>{previewReply}</ReactMarkdown>
                    </div>
                    {previewSources.length > 0 && (
                      <div className="pt-3 border-t border-[#1E293B]">
                        <p className="text-xs font-medium text-[#94A3B8] mb-2">Referenced sources</p>
                        <div className="flex flex-wrap gap-3">
                          {previewSources.slice(0, 5).map((src) => (
                            <a
                              key={src.url}
                              href={src.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1.5 text-xs text-[#60A5FA] hover:text-[#93C5FD] underline underline-offset-2"
                            >
                              <span className="truncate max-w-[200px]">{src.title || src.url}</span>
                              <ExternalLink className="h-3 w-3 shrink-0" />
                            </a>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {!previewLoading && !previewError && !previewReply && (
                  <div className="py-12 text-center space-y-2">
                    <Compass className="h-7 w-7 text-[#3B82F6]/70 mx-auto" />
                    <p className="text-sm text-[#CBD5E1]">
                      Send a question below to see how TRAVORA AI structures a real trip brief.
                    </p>
                    <p className="text-xs text-[#64748B]">
                      Sign in afterwards to save full chat threads, itineraries, expenses, and documents.
                    </p>
                  </div>
                )}
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  runPreview();
                }}
                className="p-4 border-t border-[#1E293B] bg-[#0F172A] flex items-center gap-3"
              >
                <input
                  type="text"
                  value={previewInput}
                  onChange={(e) => setPreviewInput(e.target.value)}
                  placeholder="Ask about destinations, itineraries, or budgets…"
                  className="flex-1 bg-[#111827] border border-[#1E293B] focus:border-[#3B82F6] focus:outline-none rounded-lg px-4 py-2.5 text-sm text-white placeholder-[#64748B]"
                />
                <button
                  type="submit"
                  disabled={previewLoading || !previewInput.trim()}
                  className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-[#3B82F6] hover:bg-[#2563EB] disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Send className="h-4 w-4" />
                  <span>Ask</span>
                </button>
              </form>
            </div>
          </div>
        </section>

        {/* Capabilities — Asymmetric Editorial Layout */}
        <section id="capabilities" className="max-w-7xl mx-auto px-6 py-20 border-b border-[#1E293B]">
          <div className="max-w-2xl mb-12">
            <h2 className="font-display text-2xl md:text-3xl font-bold tracking-tight text-white mb-3">
              Coordinated planning in one workspace
            </h2>
            <p className="text-[#94A3B8]">
              Four focused modules share your saved preferences, currency, and trip context.
            </p>
          </div>

          <div className="grid md:grid-cols-12 gap-6">
            <div className="md:col-span-7 bg-[#111827] border border-[#1E293B] rounded-xl p-7 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between text-xs text-[#64748B] mb-5">
                  <span>01. Multi-Turn Coordinator</span>
                  <MessageSquare className="h-4 w-4 text-[#818CF8]" />
                </div>
                <h3 className="font-display text-xl font-semibold text-white mb-2">
                  Context-aware travel assistant with voice &amp; document support
                </h3>
                <p className="text-sm text-[#94A3B8] leading-relaxed">
                  Maintain persistent conversation sessions, speak queries aloud in your
                  preferred language, attach destination photos or PDF tickets, and review
                  approved personal travel memories anytime.
                </p>
              </div>
              <div className="mt-6 pt-4 border-t border-[#1E293B] text-xs text-[#CBD5E1]">
                Google Search &amp; Maps grounding · Multilingual responses · Approved memory controls
              </div>
            </div>

            <div className="md:col-span-5 bg-[#111827] border border-[#1E293B] rounded-xl p-7 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between text-xs text-[#64748B] mb-5">
                  <span>02. Structured Planner</span>
                  <CalendarRange className="h-4 w-4 text-[#3B82F6]" />
                </div>
                <h3 className="font-display text-xl font-semibold text-white mb-2">
                  Day-wise itineraries tailored to pace and budget
                </h3>
                <p className="text-sm text-[#94A3B8] leading-relaxed">
                  Generate morning, afternoon, and evening schedules complete with transit tips,
                  meal ideas, rain backups, transport comparisons, and exportable Markdown summaries.
                </p>
              </div>
              <div className="mt-6 pt-4 border-t border-[#1E293B] text-xs text-[#CBD5E1]">
                Regenerate versions · Save to PostgreSQL · Export itinerary
              </div>
            </div>

            <div className="md:col-span-5 bg-[#111827] border border-[#1E293B] rounded-xl p-7 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between text-xs text-[#64748B] mb-5">
                  <span>03. Budget Intelligence</span>
                  <Wallet className="h-4 w-4 text-[#3B82F6]" />
                </div>
                <h3 className="font-display text-xl font-semibold text-white mb-2">
                  Estimated versus actual group expense tracking
                </h3>
                <p className="text-sm text-[#94A3B8] leading-relaxed">
                  Split costs across travelers, compare initial planner estimates against real
                  logged expenses, and inspect category breakdowns with tabular precision.
                </p>
              </div>
              <div className="mt-6 pt-4 border-t border-[#1E293B] text-xs text-[#CBD5E1]">
                Per-person splits · Estimate vs verified labels
              </div>
            </div>

            <div className="md:col-span-7 bg-[#111827] border border-[#1E293B] rounded-xl p-7 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between text-xs text-[#64748B] mb-5">
                  <span>04. Weather &amp; Places</span>
                  <CloudSun className="h-4 w-4 text-[#818CF8]" />
                </div>
                <h3 className="font-display text-xl font-semibold text-white mb-2">
                  Live forecasts paired with practical indoor alternatives
                </h3>
                <p className="text-sm text-[#94A3B8] leading-relaxed">
                  Check 7-day temperature swings and rain probability from Open-Meteo before
                  committing outdoor hikes, and surface grounded neighborhood places with direct
                  map links.
                </p>
              </div>
              <div className="mt-6 pt-4 border-t border-[#1E293B] text-xs text-[#CBD5E1]">
                Open-Meteo live data · Grounded place links · Route guidance
              </div>
            </div>
          </div>
        </section>

        {/* Featured Destinations */}
        <section id="destinations" className="max-w-7xl mx-auto px-6 py-20 border-b border-[#1E293B]">
          <div className="flex flex-wrap items-end justify-between gap-4 mb-10">
            <div>
              <h2 className="font-display text-2xl md:text-3xl font-bold tracking-tight text-white mb-2">
                Featured destinations
              </h2>
              <p className="text-[#94A3B8]">
                Start from a curated guide and tailor the duration, route, and budget to your group.
              </p>
            </div>
            <button
              type="button"
              onClick={() => (isAuthenticated ? onEnterWorkspace('destinations') : onSignIn())}
              className="text-sm font-medium text-[#60A5FA] hover:text-[#93C5FD] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Explore all guides
            </button>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {featuredDestinations.map((dest) => (
              <article
                key={dest.slug}
                onClick={() => onSelectDestinationForPlan(dest)}
                className="group bg-[#111827] border border-[#1E293B] hover:border-[#334155] rounded-xl overflow-hidden flex flex-col cursor-pointer transition-colors"
              >
                <div className="aspect-[4/3] overflow-hidden bg-[#161F33]">
                  <SafeImage
                    src={dest.imageUrl}
                    alt={`${dest.name}, ${dest.country}`}
                    className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                    fallbackTitle={dest.name}
                  />
                </div>
                <div className="p-5 flex-1 flex flex-col">
                  <div className="flex items-center gap-1.5 text-xs text-[#94A3B8] mb-2">
                    <MapPin className="h-3.5 w-3.5 text-[#3B82F6]" />
                    <span>{dest.country}</span>
                    <span aria-hidden="true">·</span>
                    <span>{dest.category}</span>
                  </div>
                  <h3 className="font-display text-lg font-semibold text-white mb-1.5">
                    {dest.name}
                  </h3>
                  <p className="text-sm text-[#94A3B8] line-clamp-2 mb-4 flex-1">
                    {dest.summary}
                  </p>
                  <div className="pt-3 border-t border-[#1E293B] text-xs text-[#CBD5E1] tabular-nums">
                    {dest.approxBudgetPerPerson}
                  </div>
                </div>
              </article>
            ))}
          </div>
        </section>

        {/* How It Works */}
        <section id="workflow" className="max-w-7xl mx-auto px-6 py-20">
          <div className="grid md:grid-cols-3 gap-10">
            <div>
              <p className="font-mono text-xs text-[#60A5FA] mb-3 tabular-nums">01</p>
              <h3 className="font-display text-lg font-semibold text-white mb-2">
                Share your constraints
              </h3>
              <p className="text-sm text-[#94A3B8] leading-relaxed">
                Enter origin, destination, traveler count, target budget, dietary notes, and
                mobility needs — either conversationally or in the structured trip planner.
              </p>
            </div>
            <div>
              <p className="font-mono text-xs text-[#818CF8] mb-3 tabular-nums">02</p>
              <h3 className="font-display text-lg font-semibold text-white mb-2">
                Coordinate real signals
              </h3>
              <p className="text-sm text-[#94A3B8] leading-relaxed">
                TRAVORA AI blends live weather forecasts, web and Maps grounding, and your
                approved preferences into a single coherent schedule with labeled estimates.
              </p>
            </div>
            <div>
              <p className="font-mono text-xs text-[#60A5FA] mb-3 tabular-nums">03</p>
              <h3 className="font-display text-lg font-semibold text-white mb-2">
                Track every trip end-to-end
              </h3>
              <p className="text-sm text-[#94A3B8] leading-relaxed">
                Save trips, log actual expenses as you book, upload tickets for instant summary
                extraction, and revisit past journeys across sessions.
              </p>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-[#1E293B] bg-[#0B1120]">
        <div className="max-w-7xl mx-auto px-6 py-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-[#64748B]">
          <div>
            <span className="font-display font-semibold text-[#CBD5E1] mr-3">TRAVORA AI</span>
            <span>Intelligent Travel Companion</span>
          </div>
          <div className="flex flex-wrap items-center gap-4">
            <span>All budget figures labeled as estimates unless cited</span>
            <span aria-hidden="true">·</span>
            <span>Forecasts via Open-Meteo</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
