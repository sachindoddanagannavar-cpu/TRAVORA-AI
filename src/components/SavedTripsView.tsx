import { CalendarRange, Trash2, Wallet } from 'lucide-react';
import { authFetch } from '../lib/firebase.ts';
import type { TripDTO } from '../types/travel.ts';

interface SavedTripsViewProps {
  trips: TripDTO[];
  onTripsChanged: () => void;
  onOpenTrip: (trip: TripDTO) => void;
  onOpenBudget: (tripId: number) => void;
  onCreateNew: () => void;
}

export function SavedTripsView({
  trips,
  onTripsChanged,
  onOpenTrip,
  onOpenBudget,
  onCreateNew,
}: SavedTripsViewProps) {
  async function handleStatusChange(tripId: number, status: 'planned' | 'active' | 'completed') {
    const res = await authFetch(`/api/v1/trips/${tripId}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
    if (res.ok) onTripsChanged();
  }

  async function handleDelete(tripId: number) {
    const res = await authFetch(`/api/v1/trips/${tripId}`, { method: 'DELETE' });
    if (res.ok) onTripsChanged();
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 pb-5 border-b border-[#1E293B]">
        <div>
          <h1 className="font-display text-2xl font-bold text-white tracking-tight">
            Saved Trips &amp; History
          </h1>
          <p className="text-sm text-[#94A3B8] mt-1">
            Review generated itineraries, track trip status, and jump straight to expenses.
          </p>
        </div>
        <button
          type="button"
          onClick={onCreateNew}
          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-[#3B82F6] hover:bg-[#2563EB] rounded-lg cursor-pointer"
        >
          <CalendarRange className="h-4 w-4" />
          <span>New Trip</span>
        </button>
      </div>

      {trips.length === 0 ? (
        <div className="bg-[#111827] border border-[#1E293B] rounded-xl p-12 text-center">
          <p className="text-sm text-[#CBD5E1] mb-2">You have not saved any trips yet.</p>
          <p className="text-xs text-[#64748B] mb-5">
            Plan your first journey to store schedules and expenses across devices.
          </p>
          <button
            type="button"
            onClick={onCreateNew}
            className="px-5 py-2.5 text-sm font-semibold text-white bg-[#3B82F6] hover:bg-[#2563EB] rounded-lg cursor-pointer"
          >
            Open Trip Planner
          </button>
        </div>
      ) : (
        <div className="grid md:grid-cols-2 gap-5">
          {trips.map((trip) => (
            <article
              key={trip.id}
              className="bg-[#111827] border border-[#1E293B] rounded-xl p-5 flex flex-col justify-between gap-4"
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h2 className="font-display text-lg font-semibold text-white">{trip.title}</h2>
                    <p className="text-xs text-[#94A3B8] mt-1 tabular-nums">
                      {trip.origin} to {trip.destination} · {trip.durationDays} days ·{' '}
                      {trip.travelers} travelers
                    </p>
                  </div>
                  <select
                    value={trip.status}
                    onChange={(e) =>
                      handleStatusChange(
                        trip.id,
                        e.target.value as 'planned' | 'active' | 'completed'
                      )
                    }
                    className="bg-[#0B1120] border border-[#1E293B] rounded-md px-2 py-1 text-xs text-[#E2E8F0] capitalize"
                  >
                    <option value="planned">planned</option>
                    <option value="active">active</option>
                    <option value="completed">completed</option>
                  </select>
                </div>

                {trip.latestItinerary && (
                  <p className="text-xs text-[#CBD5E1] mt-3 line-clamp-3 leading-relaxed">
                    {trip.latestItinerary.summary}
                  </p>
                )}
              </div>

              <div className="pt-3 border-t border-[#1E293B] flex flex-wrap items-center justify-between gap-3">
                <span className="font-mono text-sm text-white tabular-nums">
                  {trip.currency} {Number(trip.totalBudget).toLocaleString()}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onOpenBudget(trip.id)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs text-[#CBD5E1] hover:text-white border border-[#334155] rounded-md cursor-pointer"
                  >
                    <Wallet className="h-3.5 w-3.5" />
                    <span>Budget</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenTrip(trip)}
                    className="px-3 py-1.5 text-xs font-semibold text-white bg-[#3B82F6] hover:bg-[#2563EB] rounded-md cursor-pointer"
                  >
                    View Plan
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(trip.id)}
                    aria-label="Delete trip"
                    className="p-1.5 text-[#64748B] hover:text-red-400 cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
