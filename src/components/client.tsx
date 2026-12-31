'use client';
import { useActionState, useRef, useEffect, useState, startTransition, type ReactNode } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { State } from '@/lib/actions';

type Action = (state: State, form: FormData) => Promise<State>;

export function ActionForm({ action, children, className, confirm, onDone }: { action: Action; children: ReactNode; className?: string; confirm?: string; onDone?: () => void }) {
  const [state, run, pending] = useActionState(action, {});
  const done = useRef(onDone);
  done.current = onDone;
  useEffect(() => { if (state.ok) done.current?.(); }, [state.ok]);
  return (
    <form
      className={className}
      // Submitting through onSubmit keeps typed values when validation fails.
      onSubmit={(e) => {
        e.preventDefault();
        if (confirm && !window.confirm(confirm)) return;
        const submitter = (e.nativeEvent as SubmitEvent).submitter;
        const data = new FormData(e.currentTarget, submitter);
        startTransition(() => run(data));
      }}
    >
      <fieldset disabled={pending} className="contents">{children}</fieldset>
      {state.error && <p role="alert" className="error">{state.error}</p>}
    </form>
  );
}

export function Modal({ label, title, action, submit, cancel, children, secondary }: { label: string; title: string; action: Action; submit: string; cancel: string; children: ReactNode; secondary?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  // A new key on each open rebuilds the fields from the latest saved values.
  const [opened, setOpened] = useState(0);
  return (
    <>
      <button type="button" className={secondary ? 'btn-light' : 'btn'} onClick={() => { setOpened((n) => n + 1); ref.current?.showModal(); }}>{label}</button>
      <dialog ref={ref} aria-label={title}>
        <ActionForm action={action} onDone={() => ref.current?.close()}>
          <h2 className="mb-4 text-lg font-semibold text-navy">{title}</h2>
          <div key={opened} className="grid gap-3 sm:grid-cols-2">{children}</div>
          <div className="mt-5 flex justify-end gap-2">
            <button type="button" className="btn-light" onClick={() => ref.current?.close()}>{cancel}</button>
            <button type="submit" className="btn">{submit}</button>
          </div>
        </ActionForm>
      </dialog>
    </>
  );
}

export function Nav({ items }: { items: { href: string; label: string }[] }) {
  const path = usePathname();
  return (
    <nav className="flex gap-1 overflow-x-auto md:flex-col">
      {items.map((i) => {
        const on = i.href === '/' ? path === '/' : path.startsWith(i.href);
        return <Link key={i.href} href={i.href} aria-current={on ? 'page' : undefined}
          className={`whitespace-nowrap rounded px-3 py-2 text-sm ${on ? 'bg-white/10 text-gold' : 'text-white/80 hover:bg-white/5'}`}>{i.label}</Link>;
      })}
    </nav>
  );
}
