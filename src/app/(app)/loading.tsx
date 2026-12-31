import { getT } from '@/lib/i18n';
export default async function Loading() {
  const { t } = await getT();
  return <p role="status" className="animate-pulse p-8 text-center text-slate-500">{t('Loading')}…</p>;
}
