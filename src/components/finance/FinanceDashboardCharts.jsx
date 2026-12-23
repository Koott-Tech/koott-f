'use client';

/**
 * The finance dashboard's charts (story 14.2, CH-15). Moved out of
 * app/finance/page.js unchanged so the page can load recharts only when the
 * charts are shown (next/dynamic there, with a skeleton in each chart's box).
 */
import { PieChart, Pie, Cell, BarChart, Bar, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import { signedRupees } from '@/lib/signedRupees';


/** One of the three pies (Revenue by type, Commission breakdown, Expenses by category). */
export function FinancePie({ data, dataKey = 'value', nameKey, labelKey = 'name', colors, tooltip }) {
  return (
    <ResponsiveContainer width="100%" height={220} minHeight={220} className="overflow-visible">
      <PieChart margin={{ top: 10, right: 60, bottom: 10, left: 60 }}>
        <Pie
          data={data}
          cx="50%"
          cy="50%"
          labelLine={{ strokeWidth: 1 }}
          label={(entry) => `${entry[labelKey]}: ${(entry.percent * 100).toFixed(0)}%`}
          outerRadius={70}
          fill="var(--color-chart-1)"
          dataKey={dataKey}
          {...(nameKey ? { nameKey } : {})}
        >
          {data.map((entry, index) => (
            <Cell key={`cell-${index}`} fill={colors[index % colors.length]} />
          ))}
        </Pie>
        <Tooltip {...tooltip} formatter={signedRupees} />
      </PieChart>
    </ResponsiveContainer>
  );
}

/** Revenue vs Expenses trend (lines). */
export function FinanceTrendLines({ data, tick, tooltip }) {
  return (
    <ResponsiveContainer width="100%" height={250} className="sm:h-[300px]">
      <LineChart data={data}>
        <CartesianGrid strokeDasharray="3 3" stroke="var(--color-separator-border)" vertical={false} />
        <XAxis dataKey="month" tick={tick} tickLine={false} axisLine={false} />
        <YAxis tick={tick} tickLine={false} axisLine={false} />
        <Tooltip {...tooltip} formatter={signedRupees} />
        <Legend wrapperStyle={{ fontSize: 12 }} />
        <Line type="monotone" dataKey="revenue" stroke="var(--color-accent-700)" strokeWidth={2} name="Revenue" />
        <Line type="monotone" dataKey="expenses" stroke="var(--color-rose-500)" strokeWidth={2} name="Expenses" />
      </LineChart>
    </ResponsiveContainer>
  );
}

/** Commission vs therapist wallet (bars). */
export function FinanceCommissionBars({ data, tick, tooltip }) {
  return (
    <ResponsiveContainer width="100%" height={250} className="sm:h-[300px]">
      <BarChart data={data}>
        <CartesianGrid strokeDasharray="3 3" stroke="var(--color-separator-border)" vertical={false} />
        <XAxis dataKey="month" tick={tick} tickLine={false} axisLine={false} />
        <YAxis tick={tick} tickLine={false} axisLine={false} />
        <Tooltip {...tooltip} formatter={signedRupees} />
        <Legend wrapperStyle={{ fontSize: 12 }} />
        <Bar dataKey="commission" fill="var(--color-accent-700)" radius={[3, 3, 0, 0]} name="Company Commission" />
        <Bar dataKey="doctorWallet" fill="var(--color-chart-1)" radius={[3, 3, 0, 0]} name="Therapist wallet" />
      </BarChart>
    </ResponsiveContainer>
  );
}
