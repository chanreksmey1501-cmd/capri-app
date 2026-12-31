// Usage: FOUNDER_EMAIL=.. FOUNDER_PASSWORD=.. FOUNDER_NAME=.. npm run founder
import { createClient } from '@supabase/supabase-js';

const { NEXT_PUBLIC_SUPABASE_URL: url, SUPABASE_SERVICE_ROLE_KEY: key, FOUNDER_EMAIL: email, FOUNDER_PASSWORD: password, FOUNDER_NAME: name = 'Founder' } = process.env;
if (!url || !key || !email || !password || password.length < 12) {
  console.error('Set the Supabase keys in .env.local, plus FOUNDER_EMAIL and FOUNDER_PASSWORD (12+ characters).');
  process.exit(1);
}
const db = createClient(url, key, { auth: { persistSession: false } });
const { data, error } = await db.auth.admin.createUser({ email, password, email_confirm: true });
if (error) throw error;
const { error: profileError } = await db.from('users').insert({ id: data.user.id, full_name: name, role: 'FOUNDER' });
if (profileError) throw profileError;
console.log(`Founder account ready: ${email}`);
