import { describe, expect, it, vi } from 'vitest';
import { PUBLIC_SHELL, serviceWorker, shellManifest, SW_FILE } from './swPlugin';

type Hook = (this: unknown, ...args: unknown[]) => void;

describe('service worker build (spec 053 research R6)', () => {
  it('keeps built scripts and styles plus the public shell files, in a stable order', () => {
    const m = shellManifest([
      'assets/index-b.js',
      'assets/index-a.css',
      'assets/index-b.js.map',
      'assets/literata-latin.woff2',
      'index.html',
    ]);
    expect(m.files).toEqual(['/assets/index-a.css', '/assets/index-b.js', ...PUBLIC_SHELL]);
    expect(m.version).toMatch(/^[0-9a-f]{12}$/);
  });

  it('changes the version whenever a built file changes', () => {
    const a = shellManifest(['assets/index-1.js']).version;
    expect(shellManifest(['assets/index-1.js']).version).toBe(a);
    expect(shellManifest(['assets/index-2.js']).version).not.toBe(a);
  });

  it('builds the worker at /sw.js and stamps the manifest in front of it', () => {
    const plugin = serviceWorker();
    expect(plugin.apply).toBe('build');
    const emitFile = vi.fn();
    (plugin.buildStart as Hook).call({ emitFile });
    expect(emitFile).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'chunk', fileName: SW_FILE }),
    );
    const bundle = {
      [SW_FILE]: { type: 'chunk', fileName: SW_FILE, code: 'listen();' },
      'assets/index-x.js': { type: 'chunk', fileName: 'assets/index-x.js', code: '' },
    };
    (plugin.generateBundle as Hook).call({}, {}, bundle);
    const code = bundle[SW_FILE].code;
    expect(code).toMatch(/^self\.__NR_SW_MANIFEST__=\{"version":"[0-9a-f]{12}","files":\[/);
    expect(code).toContain('"/assets/index-x.js"');
    expect(code).not.toContain('"/sw.js"');
    expect(code.endsWith('\nlisten();')).toBe(true);
  });

  it('leaves a bundle without the worker alone', () => {
    const bundle = { 'assets/a.js': { type: 'chunk', fileName: 'assets/a.js', code: 'x' } };
    (serviceWorker().generateBundle as Hook).call({}, {}, bundle);
    expect(bundle['assets/a.js'].code).toBe('x');
    const odd = { [SW_FILE]: { type: 'asset', fileName: SW_FILE } };
    (serviceWorker().generateBundle as Hook).call({}, {}, odd);
    expect(odd[SW_FILE]).toEqual({ type: 'asset', fileName: SW_FILE });
  });

  it('stamps an empty worker body too', () => {
    const bundle = { [SW_FILE]: { type: 'chunk', fileName: SW_FILE } as { code?: string } };
    (serviceWorker().generateBundle as Hook).call({}, {}, bundle);
    expect(bundle[SW_FILE].code?.endsWith('\n')).toBe(true);
  });
});
