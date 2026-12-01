import { cpSync, mkdirSync, writeFileSync } from 'node:fs';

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
const output = process.argv[2] || 'dist';
mkdirSync(output, { recursive: true });
// Keep the published URLs stable while grouping source files by purpose.
for (const directory of ['pages', 'js', 'css', 'public']) {
  cpSync('site/' + directory, output, { recursive: true });
}
for (const directory of ['assets', 'ui-kit']) {
  cpSync('site/' + directory, output + '/' + directory, { recursive: true });
}
writeFileSync(output + '/firebase-client.js', 'window.studentFirebaseConfig = ' + JSON.stringify(config) + ';\n');
