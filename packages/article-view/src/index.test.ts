import { describe, expect, it, vi } from 'vitest';

const registerPlugin = vi.fn((name: string) => ({ name }));
vi.mock('@capacitor/core', () => ({ registerPlugin }));

describe('ArticleView plugin', () => {
  it('registers the native plugin under the name both platforms implement', async () => {
    const { ArticleView, PLUGIN_NAME } = await import('./index');
    expect(PLUGIN_NAME).toBe('ArticleView');
    expect(registerPlugin).toHaveBeenCalledWith('ArticleView');
    expect(ArticleView).toEqual({ name: 'ArticleView' });
  });
});
