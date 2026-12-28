import fs from 'fs';
import path from 'path';
import { describe, expect, it } from 'vitest';

const ROOT = process.cwd();

describe('PWA manifest and assets', () => {
  it('defines a complete installable Web App Manifest with warm khadi/indigo palette and separated icons', () => {
    const raw = fs.readFileSync(path.join(ROOT, 'public/manifest.webmanifest'), 'utf8');
    const manifest = JSON.parse(raw) as {
      id: string;
      name: string;
      short_name: string;
      start_url: string;
      scope: string;
      display: string;
      theme_color: string;
      background_color: string;
      icons: Array<{ src: string; sizes: string; type: string; purpose: string }>;
    };

    expect(manifest.id).toBe('/');
    expect(manifest.name).toBe('KalasanskritiBazar');
    expect(manifest.short_name).toBe('KalaSanskriti');
    expect(manifest.start_url).toBe('/');
    expect(manifest.scope).toBe('/');
    expect(manifest.display).toBe('standalone');
    expect(manifest.theme_color.toUpperCase()).toBe('#1E2852');
    expect(manifest.background_color.toUpperCase()).toBe('#F6F1E7');

    const purposes = manifest.icons.map((i) => `${i.sizes}:${i.purpose}`);
    expect(purposes).toContain('192x192:any');
    expect(purposes).toContain('512x512:any');
    expect(purposes).toContain('512x512:maskable');

    for (const icon of manifest.icons) {
      expect(icon.type).toBe('image/png');
      const filePath = path.join(ROOT, 'public', icon.src.replace(/^\//, ''));
      expect(fs.existsSync(filePath)).toBe(true);
      expect(fs.statSync(filePath).size).toBeGreaterThan(1000);
    }

    const appleIcon = path.join(ROOT, 'public/apple-touch-icon.png');
    expect(fs.existsSync(appleIcon)).toBe(true);
    expect(fs.statSync(appleIcon).size).toBeGreaterThan(1000);
  });

  it('links manifest and PNG apple-touch-icon in index.html', () => {
    const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
    expect(html).toContain('rel="manifest" href="/manifest.webmanifest"');
    expect(html).toContain('rel="apple-touch-icon"');
    expect(html).toContain('/apple-touch-icon.png');
    expect(html).toContain('name="theme-color" content="#1E2852"');
  });

  it('keeps service worker safe by excluding /api/, auth tokens, and mutating requests', () => {
    const sw = fs.readFileSync(path.join(ROOT, 'public/sw.js'), 'utf8');
    expect(sw).toContain("request.method !== 'GET'");
    expect(sw).toContain("'/api/'");
    expect(sw).toContain("request.headers.get('authorization')");
    expect(sw).toContain("text/event-stream");
    expect(sw).toContain('identitytoolkit.googleapis.com');
    expect(sw).toContain('SKIP_WAITING');
    expect(sw).toContain('/offline.html');
    expect(fs.existsSync(path.join(ROOT, 'public/offline.html'))).toBe(true);
  });
});
