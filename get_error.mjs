import fs from 'fs';

const env = fs.readFileSync('.env', 'utf-8');
const supabaseUrl = env.match(/VITE_SUPABASE_URL=(.*)/)[1].trim();
const supabaseKey = env.match(/VITE_SUPABASE_ANON_KEY=(.*)/)[1].trim();

fetch(`${supabaseUrl}/rest/v1/advances?select=id,title,status,last_pipeline_error&status=eq.error_ia&order=created_at.desc&limit=1`, {
  headers: {
    'apikey': supabaseKey,
    'Authorization': `Bearer ${supabaseKey}`
  }
}).then(r => r.json()).then(data => console.log(JSON.stringify(data, null, 2)));
