import type { ReactNode } from 'react';
import '@fontsource/noto-sans-khmer/400.css';
import '@fontsource/noto-sans-khmer/600.css';
import './globals.css';
import { getT } from '@/lib/i18n';

export const metadata = { title: 'Capri Architecture · AI Construction Agency OS', robots: { index: false, follow: false } };

export default async function RootLayout({ children }: { children: ReactNode }) {
  const { lang } = await getT();
  return <html lang={lang}><body>{children}</body></html>;
}
