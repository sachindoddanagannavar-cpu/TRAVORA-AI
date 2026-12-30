import { useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Loader2, Plus, Trash2 } from 'lucide-react';
import { authFetch } from '../lib/firebase.ts';
import type { ExpenseDTO, TripDTO } from '../types/travel.ts';

interface BudgetViewProps {
  trips: TripDTO[];
  initialTripId?: number | null;
  onGoToPlanner: () => void;
}

const CATEGORIES = [
  'Transportation',
  'Accommodation',
  'Food',
  'Local Transportation',
  'Activities',
  'Shopping',
  'Miscellaneous',
];

export function BudgetView({ trips, initialTripId, onGoToPlanner }: BudgetViewProps) {
  const [selectedTripId, setSelectedTripId] = useState<number | null>(
    initialTripId ?? trips[0]?.id ?? null
  );
  const [expenses, setExpenses] = useState<ExpenseDTO[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [category, setCategory] = useState(CATEGORIES[0]);
  const [label, setLabel] = useState('');
  const [estimatedAmount, setEstimatedAmount] = useState('0');
  const [actualAmount, setActualAmount] = useState('');
  const [isVerified, setIsVerified] = useState(true);
  const [paidBy, setPaidBy] = useState('Self');
  const [splitCount, setSplitCount] = useState('2');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (initialTripId) setSelectedTripId(initialTripId);
    else if (!selectedTripId && trips[0]?.id) setSelectedTripId(trips[0].id);
  }, [initialTripId, trips, selectedTripId]);

  useEffect(() => {
    if (!selectedTripId) {
      setExpenses([]);
      return;
    }
    let cancelled = false;
    setLoading(true);
    setError(null);
    authFetch(`/api/v1/trips/${selectedTripId}/expenses`)
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Could not load expenses.');
        if (!cancelled) setExpenses(data.expenses ?? []);
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Failed to load expenses.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedTripId]);

  const activeTrip = trips.find((t) => t.id === selectedTripId) ?? null;

  async function handleAddExpense(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedTripId || !label.trim() || saving) return;
    setSaving(true);
    setError(null);
    try {
      const res = await authFetch(`/api/v1/trips/${selectedTripId}/expenses`, {
        method: 'POST',
        body: JSON.stringify({
          category,
          label: label.trim(),
          estimatedAmount: Number(estimatedAmount || 0),
          actualAmount: Number(actualAmount || 0),
          isVerified,
          paidBy: paidBy.trim() || 'Self',
          splitCount: Math.max(1, Number(splitCount || 1)),
          expenseDate: new Date().toISOString().slice(0, 10),
          notes: '',
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to add expense.');
      setExpenses((prev) => [data.expense, ...prev]);
      setLabel('');
      setEstimatedAmount('0');
      setActualAmount('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save expense.');
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: number) {
    try {
      const res = await authFetch(`/api/v1/expenses/${id}`, { method: 'DELETE' });
      if (res.ok) setExpenses((prev) => prev.filter((item) => item.id !== id));
    } catch {
      setError('Failed to remove expense item.');
    }
  }

  if (trips.length === 0) {
    return (
      <div className="bg-[#111827] border border-[#1E293B] rounded-xl p-12 text-center">
        <h1 className="font-display text-xl font-bold text-white mb-2">Budget Planner</h1>
        <p className="text-sm text-[#94A3B8] mb-5">
          Create a trip first to compare planner estimates against actual group expenses.
        </p>
        <button
          type="button"
          onClick={onGoToPlanner}
          className="px-5 py-2.5 text-sm font-semibold text-white bg-[#3B82F6] hover:bg-[#2563EB] rounded-lg cursor-pointer"
        >
          Open Trip Planner
        </button>
      </div>
    );
  }

  const totalEstimated = expenses.reduce((sum, e) => sum + Number(e.estimatedAmount), 0);
  const totalActual = expenses.reduce((sum, e) => sum + Number(e.actualAmount), 0);
  const targetBudget = Number(activeTrip?.totalBudget ?? 0);
  const travelers = activeTrip?.travelers ?? 1;
  const currency = activeTrip?.currency ?? 'INR';

  const chartData = CATEGORIES.map((cat) => {
    const items = expenses.filter((e) => e.category.toLowerCase() === cat.toLowerCase());
    return {
      category: cat.replace('Local Transportation', 'Local'),
      Estimated: Math.round(items.reduce((s, e) => s + Number(e.estimatedAmount), 0)),
      Actual: Math.round(items.reduce((s, e) => s + Number(e.actualAmount), 0)),
    };
  }).filter((row) => row.Estimated > 0 || row.Actual > 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-[#1E293B]">
        <div>
          <h1 className="font-display text-2xl font-bold text-white tracking-tight">
            Budget &amp; Group Expenses
          </h1>
          <p className="text-sm text-[#94A3B8] mt-1">
            Compare estimated trip budgets against verified actual spending per traveler.
          </p>
        </div>
        <select
          value={selectedTripId ?? ''}
          onChange={(e) => setSelectedTripId(Number(e.target.value))}
          className="bg-[#111827] border border-[#1E293B] rounded-lg px-3.5 py-2 text-sm text-white focus:outline-none focus:border-[#3B82F6]"
        >
          {trips.map((t) => (
            <option key={t.id} value={t.id}>
              {t.title}
            </option>
          ))}
        </select>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-[#111827] border border-[#1E293B] rounded-xl p-5">
          <p className="text-xs text-[#94A3B8] mb-2">Target Budget</p>
          <p className="font-mono text-xl font-semibold text-white tabular-nums">
            {currency} {targetBudget.toLocaleString()}
          </p>
        </div>
        <div className="bg-[#111827] border border-[#1E293B] rounded-xl p-5">
          <p className="text-xs text-[#94A3B8] mb-2">Total Estimated</p>
          <p className="font-mono text-xl font-semibold text-[#93C5FD] tabular-nums">
            {currency} {Math.round(totalEstimated).toLocaleString()}
          </p>
        </div>
        <div className="bg-[#111827] border border-[#1E293B] rounded-xl p-5">
          <p className="text-xs text-[#94A3B8] mb-2">Logged Actual Spend</p>
          <p className="font-mono text-xl font-semibold text-white tabular-nums">
            {currency} {Math.round(totalActual).toLocaleString()}
          </p>
        </div>
        <div className="bg-[#111827] border border-[#1E293B] rounded-xl p-5">
          <p className="text-xs text-[#94A3B8] mb-2">Per Person (Est.)</p>
          <p className="font-mono text-xl font-semibold text-[#A5B4FC] tabular-nums">
            {currency} {Math.round(totalEstimated / Math.max(1, travelers)).toLocaleString()}
          </p>
        </div>
      </div>

      {/* Chart */}
      {chartData.length > 0 && (
        <section className="bg-[#111827] border border-[#1E293B] rounded-xl p-6">
          <h2 className="font-display text-base font-semibold text-white mb-4">
            Estimated vs. Actual by Category ({currency})
          </h2>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1E293B" />
                <XAxis dataKey="category" stroke="#94A3B8" fontSize={12} />
                <YAxis stroke="#94A3B8" fontSize={12} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0F172A',
                    borderColor: '#334155',
                    borderRadius: '8px',
                    color: '#F8FAFC',
                    fontSize: '12px',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar dataKey="Estimated" fill="#3B82F6" radius={[4, 4, 0, 0]} />
                <Bar dataKey="Actual" fill="#818CF8" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      )}

      {/* Add Expense Form */}
      <form
        onSubmit={handleAddExpense}
        className="bg-[#111827] border border-[#1E293B] rounded-xl p-5 space-y-4"
      >
        <h2 className="font-display text-base font-semibold text-white">Log Actual Expense</h2>
        <div className="grid sm:grid-cols-2 lg:grid-cols-6 gap-3">
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="bg-[#0B1120] border border-[#1E293B] rounded-lg px-3 py-2 text-xs text-white"
          >
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
          <input
            required
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            placeholder="Item (e.g., Volvo bus ticket)"
            className="lg:col-span-2 bg-[#0B1120] border border-[#1E293B] rounded-lg px-3 py-2 text-xs text-white"
          />
          <input
            type="number"
            min={0}
            value={actualAmount}
            onChange={(e) => setActualAmount(e.target.value)}
            placeholder="Actual amount"
            className="bg-[#0B1120] border border-[#1E293B] rounded-lg px-3 py-2 text-xs text-white tabular-nums"
          />
          <input
            value={paidBy}
            onChange={(e) => setPaidBy(e.target.value)}
            placeholder="Paid by"
            className="bg-[#0B1120] border border-[#1E293B] rounded-lg px-3 py-2 text-xs text-white"
          />
          <input
            type="number"
            min={1}
            max={20}
            value={splitCount}
            onChange={(e) => setSplitCount(e.target.value)}
            placeholder="Split count"
            className="bg-[#0B1120] border border-[#1E293B] rounded-lg px-3 py-2 text-xs text-white tabular-nums"
          />
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <label className="inline-flex items-center gap-2 text-xs text-[#CBD5E1] cursor-pointer">
            <input
              type="checkbox"
              checked={isVerified}
              onChange={(e) => setIsVerified(e.target.checked)}
              className="accent-[#3B82F6]"
            />
            <span>Mark as verified receipt / booked price</span>
          </label>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#3B82F6] hover:bg-[#2563EB] rounded-lg cursor-pointer"
          >
            {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Plus className="h-3.5 w-3.5" />}
            <span>Add Expense</span>
          </button>
        </div>
      </form>

      {error && (
        <div className="p-3.5 rounded-lg border border-red-900/60 bg-red-950/35 text-xs text-red-200">
          {error}
        </div>
      )}

      {/* Expense Ledger */}
      <section className="bg-[#111827] border border-[#1E293B] rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[#1E293B]">
          <h2 className="font-display text-base font-semibold text-white">Expense Ledger</h2>
        </div>
        {loading ? (
          <div className="p-8 text-center text-xs text-[#94A3B8]">Loading expenses…</div>
        ) : expenses.length === 0 ? (
          <div className="p-8 text-center text-xs text-[#94A3B8]">
            No expense rows logged for this trip yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="border-b border-[#1E293B] text-[#64748B]">
                <tr>
                  <th className="py-3 px-5 font-medium">Item</th>
                  <th className="py-3 px-4 font-medium">Category</th>
                  <th className="py-3 px-4 font-medium">Type</th>
                  <th className="py-3 px-4 font-medium">Paid By</th>
                  <th className="py-3 px-4 font-medium text-right">Estimated</th>
                  <th className="py-3 px-4 font-medium text-right">Actual</th>
                  <th className="py-3 px-4 font-medium text-right">Split</th>
                  <th className="py-3 px-4 font-medium"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1E293B] text-[#E2E8F0]">
                {expenses.map((exp) => (
                  <tr key={exp.id} className="hover:bg-[#161F33]/60">
                    <td className="py-3 px-5 font-medium">{exp.label}</td>
                    <td className="py-3 px-4 text-[#94A3B8]">{exp.category}</td>
                    <td className="py-3 px-4 text-[#94A3B8]">
                      {exp.isVerified ? 'Verified' : 'Estimate'}
                    </td>
                    <td className="py-3 px-4 text-[#94A3B8]">{exp.paidBy}</td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums">
                      {currency} {Math.round(Number(exp.estimatedAmount)).toLocaleString()}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums">
                      {currency} {Math.round(Number(exp.actualAmount)).toLocaleString()}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-[#94A3B8]">
                      /{exp.splitCount}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => handleDelete(exp.id)}
                        aria-label="Delete expense"
                        className="text-[#64748B] hover:text-red-400 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
