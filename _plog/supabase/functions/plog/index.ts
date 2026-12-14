import postgres from 'npm:postgres@3.4.7';
import { servePlog } from './app.mjs';
import { createMedia } from './storage.mjs';

const sql = postgres(Deno.env.get('SUPABASE_DB_URL')!, {
  prepare: false,
  max: 1,
  idle_timeout: 20,
  connect_timeout: 8,
  fetch_types: false
});
const secret = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') || '{}').default
  || Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
const media = createMedia(Deno.env.get('SUPABASE_URL')!, secret);
Deno.serve((request: Request) => servePlog(request, { sql, media }));
