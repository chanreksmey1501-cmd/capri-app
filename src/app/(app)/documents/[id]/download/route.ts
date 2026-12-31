import { NextResponse } from 'next/server';
import { requireUser } from '@/lib/supabase';

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { db } = await requireUser();
  const { id } = await params;
  const { data: doc } = await db.from('documents').select('storage_path, file_name').eq('id', id).maybeSingle();
  if (!doc) return new NextResponse('Not found', { status: 404 });
  // Short-lived link, always downloaded rather than opened in the browser.
  const { data } = await db.storage.from('documents').createSignedUrl(doc.storage_path, 60, { download: doc.file_name });
  if (!data) return new NextResponse('File unavailable', { status: 502 });
  return NextResponse.redirect(data.signedUrl);
}
