// Development only. Every record is flagged is_demo and shows a DEMO badge.
import { createClient } from '@supabase/supabase-js';

if (process.env.ALLOW_DEMO_DATA !== 'yes') {
  console.error('Demo data is for a development database. Run: ALLOW_DEMO_DATA=yes npm run seed');
  process.exit(1);
}
const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
const ok = ({ data, error }) => { if (error) throw error; return data; };

if (ok(await db.from('projects').select('id').eq('is_demo', true).limit(1)).length) {
  console.log('Demo data already exists.');
  process.exit(0);
}
const [c1, c2] = ok(await db.from('clients').insert([{ name: 'Demo Client A', is_demo: true }, { name: 'Demo Client B', is_demo: true }]).select());
const [p1, p2] = ok(await db.from('projects').insert([
  { name: 'Demo Villa, Sen Sok', client_id: c1.id, location: 'Sen Sok, Phnom Penh', site_dimensions: '12 m × 25 m', site_orientation: 'East facing', land_area_m2: '300', building_type: 'Villa', currency: 'USD', requirements: '4 bedrooms, parking for 2 cars', estimated_budget: '180000', status: 'ACTIVE', stage: 'CONCEPT', is_demo: true },
  { name: 'Demo Shophouse, Siem Reap', client_id: c2.id, location: 'Siem Reap', building_type: 'Shophouse', currency: 'KHR', estimated_budget: '400000000', is_demo: true },
], { defaultToNull: false }).select());
const agents = ok(await db.from('ai_agents').select('id, code'));
const id = (code) => agents.find((a) => a.code === code).id;
ok(await db.from('tasks').insert([
  { project_id: p1.id, title: 'Site analysis', agent_id: id('AI-04'), status: 'ASSIGNED', priority: 'HIGH', deadline: '2027-01-08', is_demo: true },
  { project_id: p1.id, title: 'Concept layout options', agent_id: id('AI-05'), status: 'BACKLOG', deadline: '2027-01-20', is_demo: true },
  { project_id: p2.id, title: 'Prepare project brief', agent_id: id('AI-02'), status: 'ASSIGNED', deadline: '2027-01-12', is_demo: true },
], { defaultToNull: false }));
ok(await db.from('approvals').insert({ project_id: p1.id, type: 'PROJECT_BUDGET', title: 'Demo budget for villa', amount: '175000', currency: 'USD', is_demo: true }));
console.log('Demo data added.');
