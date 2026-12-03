const { createClient } = require('@supabase/supabase-js');
const url = process.env.SUPABASE_URL;
const anon = process.env.SUPABASE_ANON_KEY;
const service = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !anon || !service) throw new Error('Missing Supabase environment variables. Check .env.');
const supabaseAdmin = createClient(url, service, { auth: { persistSession: false, autoRefreshToken: false } });
const supabaseAuth = createClient(url, anon, { auth: { persistSession: false, autoRefreshToken: false } });
module.exports = { supabaseAdmin, supabaseAuth };
