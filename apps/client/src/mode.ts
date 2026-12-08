/** Reads ?mode=eink so layout checks can reach states without a URL of their own. */
export const readMode = (search: string): 'eink' | 'default' =>
  new URLSearchParams(search).get('mode') === 'eink' ? 'eink' : 'default';

export const applyMode = (root: HTMLElement, search: string): void => {
  root.classList.toggle('eink', readMode(search) === 'eink');
};
