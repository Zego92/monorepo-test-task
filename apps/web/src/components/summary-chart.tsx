'use client';

import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { LimitCode } from '@nt/contracts';

const shortLabel: Record<string, string> = {
  [LimitCode.ThreeUserDeletions]: '3× delete',
  [LimitCode.TopSecretRead]: 'top-secret.read',
  [LimitCode.TwoUserUpdatedIn1Minute]: '2× update/1m',
};

export function SummaryChart({ summary }: { summary: Record<string, number> }) {
  const data = Object.entries(summary).map(([code, count]) => ({
    name: shortLabel[code] ?? code,
    count,
  }));

  return (
    <div className="card h-72">
      <h2 className="mb-4 text-sm uppercase tracking-wider text-slate-400">Breakdown by limit</h2>
      <ResponsiveContainer width="100%" height="85%">
        <BarChart data={data}>
          <XAxis dataKey="name" stroke="#94a3b8" fontSize={12} />
          <YAxis allowDecimals={false} stroke="#94a3b8" fontSize={12} />
          <Tooltip
            contentStyle={{
              background: '#121832',
              border: '1px solid #1f2747',
              borderRadius: '0.5rem',
            }}
          />
          <Bar dataKey="count" fill="#818cf8" radius={[6, 6, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
