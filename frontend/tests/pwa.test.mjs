import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const FRONTEND_DIR = path.resolve(import.meta.dirname, '..');
const PUBLIC_DIR = path.join(FRONTEND_DIR, 'public');
const DIST_DIR = path.join(FRONTEND_DIR, 'dist');

test('PWA manifest.webmanifest is valid and meets Android standalone installability requirements', () => {
  const manifestPath = path.join(PUBLIC_DIR, 'manifest.webmanifest');
  assert.ok(fs.existsSync(manifestPath), 'manifest.webmanifest must exist');
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));

  assert.equal(manifest.name, 'LifeOS');
  assert.equal(manifest.short_name, 'LifeOS');
  assert.equal(manifest.display, 'standalone');
  assert.equal(manifest.scope, '/');
  assert.ok(manifest.start_url.startsWith('/'));
  assert.ok(manifest.theme_color);
  assert.ok(manifest.background_color);
  assert.ok(Array.isArray(manifest.icons));

  const sizes = new Set(manifest.icons.map((i) => i.sizes));
  assert.ok(sizes.has('192x192'), 'Must include 192x192 PNG icon');
  assert.ok(sizes.has('512x512'), 'Must include 512x512 PNG icon');
  assert.ok(
    manifest.icons.some((i) => i.purpose === 'maskable'),
    'Must include a maskable icon for Android adaptive launchers',
  );

  for (const icon of manifest.icons) {
    const filePath = path.join(PUBLIC_DIR, icon.src.replace(/^\//, ''));
    assert.ok(fs.existsSync(filePath), `Icon asset missing: ${icon.src}`);
  }
});

test('PWA index.html and offline fallback are configured properly', () => {
  const indexHtml = fs.readFileSync(path.join(FRONTEND_DIR, 'index.html'), 'utf8');
  assert.ok(indexHtml.includes('rel="manifest" href="/manifest.webmanifest"'));
  assert.ok(indexHtml.includes('name="theme-color"'));
  assert.ok(indexHtml.includes('rel="apple-touch-icon"'));
  assert.ok(indexHtml.includes('viewport-fit=cover'));

  const offlinePath = path.join(PUBLIC_DIR, 'offline.html');
  assert.ok(fs.existsSync(offlinePath), 'offline.html fallback must exist');
});

test('PWA service worker excludes /api/ caching, supports SKIP_WAITING, and provides offline fallback', () => {
  const swCode = fs.readFileSync(path.join(PUBLIC_DIR, 'sw.js'), 'utf8');
  assert.ok(swCode.includes("url.pathname.startsWith('/api/')"), 'Must bypass /api/ caching');
  assert.ok(swCode.includes('SKIP_WAITING'), 'Must support user-triggered update activation');
  assert.ok(swCode.includes('/offline.html'), 'Must include offline.html fallback');
});

test('Production dist bundle includes manifest, sw.js, offline.html, and icons', () => {
  assert.ok(fs.existsSync(path.join(DIST_DIR, 'manifest.webmanifest')));
  assert.ok(fs.existsSync(path.join(DIST_DIR, 'sw.js')));
  assert.ok(fs.existsSync(path.join(DIST_DIR, 'offline.html')));
  assert.ok(fs.existsSync(path.join(DIST_DIR, 'icons', 'icon-192.png')));
  assert.ok(fs.existsSync(path.join(DIST_DIR, 'icons', 'icon-512.png')));
});
