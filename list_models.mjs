import fs from 'fs';

const env = fs.readFileSync('.env', 'utf-8');
const apiKey = env.match(/GEMINI_API_KEY=(.*)/)[1].trim();

fetch(`https://generativelanguage.googleapis.com/v1beta/models?key=${apiKey}`)
  .then(r => r.json())
  .then(data => {
     console.log(data.models?.map(m => m.name));
  });
