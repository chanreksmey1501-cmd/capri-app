import type { ReactNode } from 'react';

export const PageHead = ({ title, children }: { title: string; children?: ReactNode }) => (
  <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
    <h1 className="text-2xl font-semibold text-navy">{title}</h1>
    <div className="flex flex-wrap gap-2">{children}</div>
  </div>
);
export const Card = ({ title, children }: { title?: string; children: ReactNode }) => (
  <section className="card">{title && <h2 className="mb-3 font-semibold text-navy">{title}</h2>}{children}</section>
);
export const Badge = ({ value, label }: { value: string; label: string }) => {
  const tone = ['APPROVED', 'COMPLETED', 'ACTIVE'].includes(value) ? 'bg-emerald-50 text-emerald-800'
    : ['REJECTED', 'URGENT', 'CANCELLED', 'OVERDUE'].includes(value) ? 'bg-red-50 text-red-800'
    : ['PENDING', 'IN_REVIEW', 'HIGH', 'CHANGES_REQUESTED', 'DEMO'].includes(value) ? 'bg-amber-50 text-amber-900'
    : 'bg-slate-100 text-slate-700';
  return <span className={`inline-block whitespace-nowrap rounded px-2 py-0.5 text-xs font-medium ${tone}`}>{label}</span>;
};
export const Demo = ({ on }: { on: boolean }) => (on ? <> <Badge value="DEMO" label="DEMO" /></> : null);

export function Table({ head, rows, empty }: { head: string[]; rows: ReactNode[][]; empty: string }) {
  if (!rows.length) return <div className="card py-10 text-center text-sm text-slate-500">{empty}</div>;
  return (
    <div className="card overflow-x-auto !p-0">
      <table className="w-full text-left text-sm">
        <thead className="border-b bg-slate-50 text-xs uppercase text-slate-500">
          <tr>{head.map((h, i) => <th key={i} className="px-3 py-2 font-medium">{h}</th>)}</tr>
        </thead>
        <tbody className="divide-y">
          {rows.map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j} className="px-3 py-2 align-top">{c}</td>)}</tr>)}
        </tbody>
      </table>
    </div>
  );
}

export const Field = ({ label, wide, children }: { label: string; wide?: boolean; children: ReactNode }) => (
  <label className={`block text-sm ${wide ? 'sm:col-span-2' : ''}`}><span className="mb-1 block text-slate-600">{label}</span>{children}</label>
);
export const Select = ({ name, options, value, required = true, blank, labels }: {
  name: string; options: readonly (string | [string, string])[]; value?: string | null; required?: boolean; blank?: string; labels: (k: string) => string;
}) => (
  <select name={name} defaultValue={value ?? undefined} required={required && blank === undefined} className="input">
    {blank !== undefined && <option value="">{blank}</option>}
    {options.map((o) => {
      const [v, l] = typeof o === 'string' ? [o, labels(o)] : o;
      return <option key={v} value={v}>{l}</option>;
    })}
  </select>
);

/** GET form: search and filters live in the URL. */
export function Filters({ q, searchLabel, filterLabel, allLabel, selects = [], labels }: {
  q?: string; searchLabel: string; filterLabel: string; allLabel: string; labels: (k: string) => string;
  selects?: { name: string; value?: string; options: readonly (string | [string, string])[] }[];
}) {
  return (
    <form className="mb-4 flex flex-wrap gap-2">
      <input name="q" defaultValue={q} placeholder={searchLabel} aria-label={searchLabel} className="input !w-56" />
      {selects.map((s) => <span key={s.name} className="w-48"><Select name={s.name} options={s.options} value={s.value} blank={`${allLabel}: ${labels(s.name === 'status' ? 'Status' : s.name === 'category' ? 'Category' : 'Project')}`} labels={labels} /></span>)}
      <button className="btn-light">{filterLabel}</button>
    </form>
  );
}
export const matches = (q: string | undefined, ...values: (string | null | undefined)[]) =>
  !q || values.join(' ').toLowerCase().includes(q.toLowerCase());
