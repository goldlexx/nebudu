import { readFile, readdir } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const scriptDir = dirname(fileURLToPath(import.meta.url));
const websiteDir = resolve(scriptDir, '..');
const publicDir = resolve(websiteDir, 'public');
const distDir = resolve(websiteDir, 'dist');

const DEFAULT_HOST = 'xn--90agb5a6ab.xn--p1ai';
const DEFAULT_ENDPOINTS = [
  'https://api.indexnow.org/indexnow',
  'https://yandex.com/indexnow',
];

async function resolveKey() {
  const envKey = process.env.INDEXNOW_KEY?.trim();
  if (envKey) {
    if (!/^[a-zA-Z0-9-]{8,128}$/.test(envKey)) {
      throw new Error(`Invalid INDEXNOW_KEY format`);
    }
    return envKey;
  }
  const files = await readdir(publicDir);
  const keyFile = files.find((name) => /^[a-f0-9]{32}\.txt$/.test(name));
  if (!keyFile) {
    throw new Error('No 32-char hex IndexNow key file found in website/public/');
  }
  const expected = keyFile.slice(0, -4);
  const content = (await readFile(resolve(publicDir, keyFile), 'utf8')).trim();
  if (content !== expected) {
    throw new Error(`IndexNow key file ${keyFile} content does not match filename`);
  }
  return expected;
}

async function resolveUrls() {
  const candidates = [resolve(distDir, 'sitemap.xml'), resolve(publicDir, 'sitemap.xml')];
  let xml = '';
  for (const candidate of candidates) {
    try {
      xml = await readFile(candidate, 'utf8');
      break;
    } catch {
      // try next
    }
  }
  if (!xml) throw new Error('Unable to read sitemap.xml from dist/ or public/');
  const urls = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1].trim()).filter(Boolean);
  if (!urls.length) throw new Error('No <loc> URLs found in sitemap.xml');
  return [...new Set(urls)];
}

async function waitForKeyLive(keyLocation, expectedKey) {
  const attempts = 6;
  for (let i = 1; i <= attempts; i++) {
    try {
      const response = await fetch(keyLocation, {
        headers: { 'Cache-Control': 'no-cache', 'User-Agent': 'nebudu-indexnow/1.0' },
      });
      const text = (await response.text()).trim();
      if (response.ok && text === expectedKey) {
        console.log(`Verified live key file (${response.status}) at ${keyLocation}`);
        return true;
      }
      console.log(`Attempt ${i}/${attempts}: ${keyLocation} returned ${response.status} (body length ${text.length})`);
    } catch (error) {
      console.log(`Attempt ${i}/${attempts}: fetch failed (${error instanceof Error ? error.message : String(error)})`);
    }
    if (i < attempts) await new Promise((r) => setTimeout(r, 10_000));
  }
  return false;
}

async function main() {
  const args = new Set(process.argv.slice(2));
  const dryRun = args.has('--dry-run');
  const waitLive = args.has('--wait-live');

  const key = await resolveKey();
  const urlList = await resolveUrls();
  const host = new URL(urlList[0]).hostname || DEFAULT_HOST;
  const keyLocation = `https://${host}/${key}.txt`;

  const payload = { host, key, keyLocation, urlList };

  if (dryRun) {
    console.log('IndexNow dry-run payload:');
    console.log(JSON.stringify(payload, null, 2));
    return;
  }

  if (waitLive) {
    const ready = await waitForKeyLive(keyLocation, key);
    if (!ready) {
      console.warn(`Key file ${keyLocation} is not live yet; skipping submission.`);
      process.exitCode = 1;
      return;
    }
  }

  let anyFailed = false;
  for (const endpoint of DEFAULT_ENDPOINTS) {
    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json; charset=utf-8' },
        body: JSON.stringify(payload),
      });
      const body = await response.text();
      console.log(`IndexNow ${endpoint} => HTTP ${response.status}${body ? ` | ${body.slice(0, 300)}` : ''}`);
      if (response.status < 200 || response.status >= 300) {
        anyFailed = true;
      }
    } catch (error) {
      anyFailed = true;
      console.error(`IndexNow ${endpoint} => ERR: ${error instanceof Error ? error.message : String(error)}`);
    }
  }
  if (anyFailed) process.exitCode = 1;
}

main();
