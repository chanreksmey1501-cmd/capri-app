import { ActionForm } from '@/components/client';
import { Field } from '@/components/ui';
import { login, logout, setLanguage } from '@/lib/actions';
import { getT } from '@/lib/i18n';

export default async function Login({ searchParams }: { searchParams: Promise<{ denied?: string }> }) {
  const { t, lang } = await getT();
  const { denied } = await searchParams;
  return (
    <main className="grid min-h-screen place-items-center bg-navy p-4">
      <div className="w-full max-w-sm rounded-xl bg-white p-6">
        <p className="text-sm font-semibold tracking-widest text-navy">CAPRI ARCHITECTURE</p>
        <p className="mb-5 text-xs text-slate-500">{t('Private internal system')}</p>
        {denied && (
          <form action={logout} className="mb-4"><p className="error">This account does not have access.</p><button className="link mt-2 text-sm">{t('Sign out')}</button></form>
        )}
        <ActionForm action={login} className="space-y-3">
          <Field label={t('Email')}><input name="email" type="email" required autoComplete="username" className="input" /></Field>
          <Field label={t('Password')}><input name="password" type="password" required autoComplete="current-password" className="input" /></Field>
          <button className="btn w-full">{t('Sign in')}</button>
        </ActionForm>
        <form action={setLanguage} className="mt-4 text-center">
          <button name="lang" value={lang === 'en' ? 'km' : 'en'} className="text-sm underline">{lang === 'en' ? 'ខ្មែរ' : 'English'}</button>
        </form>
      </div>
    </main>
  );
}
