export interface ShareContent {
  title: string;
  text?: string;
  url: string;
}

/**
 * Shares with the system sheet where there is one, otherwise copies the link. Returns what
 * happened, so the screen can confirm a copy.
 */
export async function shareItem(content: ShareContent): Promise<'shared' | 'copied' | 'failed'> {
  if (typeof navigator.share === 'function') {
    try {
      await navigator.share(content);
      return 'shared';
    } catch (error) {
      if ((error as Error).name === 'AbortError') return 'shared';
    }
  }
  try {
    await navigator.clipboard.writeText(content.url);
    return 'copied';
  } catch {
    return 'failed';
  }
}
