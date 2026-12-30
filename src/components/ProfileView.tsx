import { useEffect, useState } from 'react';
import { Loader2, Plus, Save, Trash2 } from 'lucide-react';
import { authFetch } from '../lib/firebase.ts';
import type { MemoryDTO, PreferencesDTO, ProfileDTO } from '../types/travel.ts';

interface ProfileViewProps {
  profile: ProfileDTO | null;
  preferences: PreferencesDTO | null;
  memories: MemoryDTO[];
  onProfileUpdated: () => void;
}

const MEMORY_CATEGORIES = [
  'Travel Style',
  'Budget Preference',
  'Accommodation',
  'Destinations',
  'Dietary / Accessibility',
  'Language',
];

export function ProfileView({
  profile,
  preferences,
  memories,
  onProfileUpdated,
}: ProfileViewProps) {
  const [displayName, setDisplayName] = useState(profile?.displayName ?? '');
  const [homeCity, setHomeCity] = useState(profile?.homeCity ?? 'Bengaluru');
  const [preferredCurrency, setPreferredCurrency] = useState(profile?.preferredCurrency ?? 'INR');
  const [preferredLanguage, setPreferredLanguage] = useState(
    profile?.preferredLanguage ?? 'English'
  );

  const [travelStyle, setTravelStyle] = useState(preferences?.travelStyle ?? 'Balanced Explorer');
  const [budgetTier, setBudgetTier] = useState(preferences?.budgetTier ?? 'Mid-range');
  const [accommodationPref, setAccommodationPref] = useState(
    preferences?.accommodationPref ?? 'Boutique Hotels & Homestays'
  );
  const [transportPref, setTransportPref] = useState(
    preferences?.transportPref ?? 'Flights & Trains'
  );
  const [dietaryPref, setDietaryPref] = useState(preferences?.dietaryPref ?? 'No Restrictions');
  const [accessibilityNeeds, setAccessibilityNeeds] = useState(
    preferences?.accessibilityNeeds ?? ''
  );

  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [newMemCategory, setNewMemCategory] = useState(MEMORY_CATEGORIES[0]);
  const [newMemContent, setNewMemContent] = useState('');
  const [addingMem, setAddingMem] = useState(false);

  useEffect(() => {
    if (profile) {
      setDisplayName(profile.displayName ?? '');
      setHomeCity(profile.homeCity ?? 'Bengaluru');
      setPreferredCurrency(profile.preferredCurrency);
      setPreferredLanguage(profile.preferredLanguage);
    }
    if (preferences) {
      setTravelStyle(preferences.travelStyle);
      setBudgetTier(preferences.budgetTier);
      setAccommodationPref(preferences.accommodationPref);
      setTransportPref(preferences.transportPref);
      setDietaryPref(preferences.dietaryPref);
      setAccessibilityNeeds(preferences.accessibilityNeeds);
    }
  }, [profile, preferences]);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setSavedNotice(null);
    setError(null);
    try {
      const res = await authFetch('/api/v1/profile', {
        method: 'PUT',
        body: JSON.stringify({
          profile: {
            displayName: displayName.trim() || null,
            homeCity: homeCity.trim() || null,
            preferredCurrency,
            preferredLanguage,
          },
          preferences: {
            travelStyle,
            budgetTier,
            accommodationPref,
            transportPref,
            dietaryPref,
            accessibilityNeeds,
            interests: preferences?.interests ?? [],
          },
        }),
      });
      if (!res.ok) throw new Error('Could not save preferences.');
      setSavedNotice('Preferences updated.');
      onProfileUpdated();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Save failed.');
    } finally {
      setSaving(false);
    }
  }

  async function handleAddMemory(e: React.FormEvent) {
    e.preventDefault();
    if (!newMemContent.trim() || addingMem) return;
    setAddingMem(true);
    try {
      const res = await authFetch('/api/v1/memories', {
        method: 'POST',
        body: JSON.stringify({
          category: newMemCategory,
          content: newMemContent.trim(),
          approved: true,
        }),
      });
      if (res.ok) {
        setNewMemContent('');
        onProfileUpdated();
      }
    } finally {
      setAddingMem(false);
    }
  }

  async function handleToggleApproved(mem: MemoryDTO) {
    const res = await authFetch(`/api/v1/memories/${mem.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ approved: !mem.approved }),
    });
    if (res.ok) onProfileUpdated();
  }

  async function handleDeleteMemory(id: number) {
    const res = await authFetch(`/api/v1/memories/${id}`, { method: 'DELETE' });
    if (res.ok) onProfileUpdated();
  }

  return (
    <div className="space-y-8">
      <div className="pb-5 border-b border-[#1E293B]">
        <h1 className="font-display text-2xl font-bold text-white tracking-tight">
          Profile, Preferences &amp; Personal Memory
        </h1>
        <p className="text-sm text-[#94A3B8] mt-1">
          Control what TRAVORA AI remembers about your travel style. Only approved entries are shared with the assistant.
        </p>
      </div>

      <form
        onSubmit={handleSave}
        className="bg-[#111827] border border-[#1E293B] rounded-xl p-6 space-y-5"
      >
        <h2 className="font-display text-base font-semibold text-white">Account &amp; Defaults</h2>
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <label className="block">
            <span className="text-xs text-[#94A3B8] block mb-1.5">Display Name</span>
            <input
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full bg-[#0B1120] border border-[#1E293B] rounded-lg px-3.5 py-2 text-sm text-white"
            />
          </label>
          <label className="block">
            <span className="text-xs text-[#94A3B8] block mb-1.5">Home City</span>
            <input
              value={homeCity}
              onChange={(e) => setHomeCity(e.target.value)}
              className="w-full bg-[#0B1120] border border-[#1E293B] rounded-lg px-3.5 py-2 text-sm text-white"
            />
          </label>
          <label className="block">
            <span className="text-xs text-[#94A3B8] block mb-1.5">Default Currency</span>
            <select
              value={preferredCurrency}
              onChange={(e) => setPreferredCurrency(e.target.value)}
              className="w-full bg-[#0B1120] border border-[#1E293B] rounded-lg px-3.5 py-2 text-sm text-white"
            >
              {['INR', 'USD', 'EUR', 'GBP', 'JPY', 'SGD'].map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="text-xs text-[#94A3B8] block mb-1.5">Language</span>
            <select
              value={preferredLanguage}
              onChange={(e) => setPreferredLanguage(e.target.value)}
              className="w-full bg-[#0B1120] border border-[#1E293B] rounded-lg px-3.5 py-2 text-sm text-white"
            >
              {['English', 'Hindi', 'Kannada', 'Tamil', 'Spanish', 'French', 'Japanese', 'German'].map(
                (l) => (
                  <option key={l} value={l}>{l}</option>
                )
              )}
            </select>
          </label>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4 pt-4 border-t border-[#1E293B]">
          <label className="block">
            <span className="text-xs text-[#94A3B8] block mb-1.5">Travel Style</span>
            <input
              value={travelStyle}
              onChange={(e) => setTravelStyle(e.target.value)}
              className="w-full bg-[#0B1120] border border-[#1E293B] rounded-lg px-3.5 py-2 text-sm text-white"
            />
          </label>
          <label className="block">
            <span className="text-xs text-[#94A3B8] block mb-1.5">Budget Tier</span>
            <input
              value={budgetTier}
              onChange={(e) => setBudgetTier(e.target.value)}
              className="w-full bg-[#0B1120] border border-[#1E293B] rounded-lg px-3.5 py-2 text-sm text-white"
            />
          </label>
          <label className="block">
            <span className="text-xs text-[#94A3B8] block mb-1.5">Accommodation Preference</span>
            <input
              value={accommodationPref}
              onChange={(e) => setAccommodationPref(e.target.value)}
              className="w-full bg-[#0B1120] border border-[#1E293B] rounded-lg px-3.5 py-2 text-sm text-white"
            />
          </label>
          <label className="block">
            <span className="text-xs text-[#94A3B8] block mb-1.5">Transport Preference</span>
            <input
              value={transportPref}
              onChange={(e) => setTransportPref(e.target.value)}
              className="w-full bg-[#0B1120] border border-[#1E293B] rounded-lg px-3.5 py-2 text-sm text-white"
            />
          </label>
          <label className="block">
            <span className="text-xs text-[#94A3B8] block mb-1.5">Dietary Preference</span>
            <input
              value={dietaryPref}
              onChange={(e) => setDietaryPref(e.target.value)}
              className="w-full bg-[#0B1120] border border-[#1E293B] rounded-lg px-3.5 py-2 text-sm text-white"
            />
          </label>
          <label className="block">
            <span className="text-xs text-[#94A3B8] block mb-1.5">Accessibility Needs</span>
            <input
              value={accessibilityNeeds}
              onChange={(e) => setAccessibilityNeeds(e.target.value)}
              className="w-full bg-[#0B1120] border border-[#1E293B] rounded-lg px-3.5 py-2 text-sm text-white"
            />
          </label>
        </div>

        <div className="flex items-center justify-between gap-4 pt-2">
          <div className="text-xs">
            {savedNotice && <span className="text-[#60A5FA]">{savedNotice}</span>}
            {error && <span className="text-red-300">{error}</span>}
          </div>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-[#3B82F6] hover:bg-[#2563EB] rounded-lg cursor-pointer"
          >
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            <span>Save Preferences</span>
          </button>
        </div>
      </form>

      {/* Personal AI Memory Controls */}
      <section className="bg-[#111827] border border-[#1E293B] rounded-xl p-6 space-y-5">
        <div>
          <h2 className="font-display text-base font-semibold text-white">Approved AI Memory</h2>
          <p className="text-xs text-[#94A3B8] mt-1">
            Only explicitly approved memories are included when you chat with TRAVORA AI.
          </p>
        </div>

        <form onSubmit={handleAddMemory} className="flex flex-col sm:flex-row gap-3">
          <select
            value={newMemCategory}
            onChange={(e) => setNewMemCategory(e.target.value)}
            className="bg-[#0B1120] border border-[#1E293B] rounded-lg px-3 py-2 text-xs text-white"
          >
            {MEMORY_CATEGORIES.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
          <input
            value={newMemContent}
            onChange={(e) => setNewMemContent(e.target.value)}
            placeholder="e.g., Prefer early morning sightseeing and quiet boutique stays"
            className="flex-1 bg-[#0B1120] border border-[#1E293B] rounded-lg px-3.5 py-2 text-xs text-white"
          />
          <button
            type="submit"
            disabled={addingMem || !newMemContent.trim()}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#3B82F6] hover:bg-[#2563EB] disabled:opacity-50 rounded-lg cursor-pointer whitespace-nowrap"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Add Memory</span>
          </button>
        </form>

        {memories.length === 0 ? (
          <p className="text-xs text-[#64748B]">No saved memories yet.</p>
        ) : (
          <div className="divide-y divide-[#1E293B]">
            {memories.map((mem) => (
              <div key={mem.id} className="py-3 flex items-center justify-between gap-4">
                <div className="min-w-0">
                  <p className="text-xs text-[#64748B] mb-0.5">{mem.category}</p>
                  <p className="text-sm text-[#E2E8F0]">{mem.content}</p>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <label className="inline-flex items-center gap-1.5 text-xs text-[#94A3B8] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={mem.approved}
                      onChange={() => handleToggleApproved(mem)}
                      className="accent-[#3B82F6]"
                    />
                    <span>Active</span>
                  </label>
                  <button
                    type="button"
                    onClick={() => handleDeleteMemory(mem.id)}
                    aria-label="Delete memory"
                    className="p-1.5 text-[#64748B] hover:text-red-400 cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
