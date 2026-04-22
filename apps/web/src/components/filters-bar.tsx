'use client';

import type { LimitDescriptor } from '@nt/contracts';

interface Props {
  limits: LimitDescriptor[];
  value: { userId: string; limit: string };
  onChange: (next: { userId: string; limit: string }) => void;
  onReset: () => void;
}

export function FiltersBar({ limits, value, onChange, onReset }: Props) {
  return (
    <div className="card flex flex-wrap items-end gap-4">
      <label className="flex flex-col text-xs uppercase tracking-wide text-slate-400">
        User ID
        <input
          type="number"
          min={1}
          className="mt-1 rounded-md border border-white/10 bg-black/30 px-3 py-2 text-sm text-slate-100 focus:border-indigo-400 focus:outline-none"
          value={value.userId}
          onChange={(e) => onChange({ ...value, userId: e.target.value })}
          placeholder="all"
        />
      </label>

      <label className="flex flex-col text-xs uppercase tracking-wide text-slate-400">
        Limit
        <select
          className="mt-1 rounded-md border border-white/10 bg-black/30 px-3 py-2 text-sm text-slate-100 focus:border-indigo-400 focus:outline-none"
          value={value.limit}
          onChange={(e) => onChange({ ...value, limit: e.target.value })}
        >
          <option value="">All limits</option>
          {limits.map((l) => (
            <option key={l.code} value={l.code}>
              {l.description}
            </option>
          ))}
        </select>
      </label>

      <button
        type="button"
        onClick={onReset}
        className="rounded-md border border-white/10 bg-white/5 px-3 py-2 text-sm text-slate-200 transition hover:bg-white/10"
      >
        Reset
      </button>
    </div>
  );
}
