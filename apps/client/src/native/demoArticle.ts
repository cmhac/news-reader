import type { ArticleBridge, ArticleState, BridgeWindow, FrameRect } from './articleBridge';

/**
 * Spec 029: a stand-in for the native article view in the development sample app (`?demo=article`),
 * so recordings and visual QA can show the frame without a phone or Electron. It draws a sample
 * publisher page where the native view would sit, at the rectangle the client asks for; its link
 * goes to a second sample site, as a link in a real page would. Never used in a configured build.
 */
const PAGES = [
  {
    site: 'Sample Publisher',
    headline: 'Sample article headline at the publisher',
    link: 'A link to another story',
  },
  { site: 'Second Sample Site', headline: 'A linked story on another site', link: '' },
] as const;

const LOAD_MS = 900;

/** `offline`: every load fails, to show the "did not load" state. */
export function installDemoArticle(
  win: BridgeWindow & Window,
  loadMs: number = LOAD_MS,
  offline = false,
): void {
  const doc = win.document;
  let listener: ((s: ArticleState) => void) | null = null;
  let visited: string[] = [];
  let at = -1;
  let sheet: HTMLElement | null = null;
  let timer: ReturnType<typeof setTimeout> | undefined;

  const state = (loading: boolean, failed = false): ArticleState => ({
    url: visited[at] as string,
    loading,
    canGoBack: at > 0,
    canGoForward: at < visited.length - 1,
    failed,
  });

  const draw = () => {
    const page = PAGES[Math.min(at, 1)] as (typeof PAGES)[number];
    const host = new URL(visited[at] as string).host;
    const el = sheet as HTMLElement;
    el.innerHTML =
      `<p class="nr-demo-page__site">${page.site}<span>Subscribe · Log in</span></p>` +
      `<p class="nr-demo-page__kicker">Sample publisher page (${host})</p>` +
      `<h2 class="nr-demo-page__headline">${page.headline}</h2>` +
      '<div class="nr-demo-page__image"></div>' +
      '<p>The publisher’s page is shown exactly as the publisher made it, with its own fonts, ads and sign-in.' +
      (page.link ? ` <a href="#next">${page.link}</a> opens here in the same frame.` : '') +
      '</p><p>Sign-ins made here stay after the app is closed.</p>';
  };

  const load = () => {
    clearTimeout(timer);
    if (!sheet) return;
    sheet.innerHTML = '';
    listener?.(state(true));
    timer = setTimeout(() => {
      if (offline) {
        listener?.(state(false, true));
        return;
      }
      draw();
      listener?.(state(false));
    }, loadMs);
  };

  const go = (url: string) => {
    visited = [...visited.slice(0, at + 1), url];
    at = visited.length - 1;
    load();
  };

  const place = (r: FrameRect) => {
    Object.assign((sheet as HTMLElement).style, {
      left: `${r.x}px`,
      top: `${r.y}px`,
      width: `${r.width}px`,
      height: `${r.height}px`,
      display: r.visible ? 'block' : 'none',
    });
  };

  const bridge: ArticleBridge = {
    open: (url, rect) => {
      sheet?.remove();
      sheet = doc.createElement('section');
      sheet.className = 'nr-demo-page';
      sheet.setAttribute('aria-label', 'Sample publisher page');
      sheet.addEventListener('click', (event) => {
        if ((event.target as HTMLElement).closest('a')) {
          event.preventDefault();
          go('https://apnews.com/sample/linked-story');
        }
      });
      doc.body.append(sheet);
      visited = [];
      at = -1;
      place(rect);
      go(url);
      return Promise.resolve();
    },
    setRect: (rect) => {
      if (sheet) place(rect);
      return Promise.resolve();
    },
    reload: () => {
      load();
      return Promise.resolve();
    },
    back: () => {
      if (at > 0) {
        at -= 1;
        load();
      }
      return Promise.resolve();
    },
    forward: () => {
      if (at < visited.length - 1) {
        at += 1;
        load();
      }
      return Promise.resolve();
    },
    close: () => {
      clearTimeout(timer);
      sheet?.remove();
      sheet = null;
      return Promise.resolve();
    },
    openExternal: () => Promise.resolve(),
    onState: (fn) => {
      listener = fn;
      return () => {
        listener = null;
      };
    },
  };
  win.nrDesktop = { article: bridge };
}
