import { cpSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';

const config = {};
for (const [field, variable] of Object.entries({
  apiKey: 'FIREBASE_WEB_API_KEY',
  projectId: 'FIREBASE_PROJECT_ID',
  authDomain: 'FIREBASE_AUTH_DOMAIN',
  databaseURL: 'FIREBASE_DATABASE_URL'
})) {
  const value = process.env[variable]?.trim();
  if (!value) throw new Error('Missing environment variable ' + variable);
  config[field] = value;
}
mkdirSync('dist', { recursive: true });
for (const entry of readdirSync('.', { withFileTypes: true })) {
  if (entry.isFile() && /\.(html|js|css)$/.test(entry.name) && entry.name !== 'firebase-client.js') {
    cpSync(entry.name, 'dist/' + entry.name);
  }
}
for (const file of ['robots.txt', 'sitemap.xml']) cpSync(file, 'dist/' + file);
for (const directory of ['assets', 'ui-kit']) cpSync(directory, 'dist/' + directory, { recursive: true });
writeFileSync('dist/firebase-client.js', 'window.studentFirebaseConfig = ' + JSON.stringify(config) + ';\n');
