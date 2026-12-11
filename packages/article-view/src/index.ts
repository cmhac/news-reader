import { registerPlugin } from '@capacitor/core';
import type { ArticleViewPlugin } from './definitions';

export type { ArticleState, ArticleViewPlugin, FrameRect } from './definitions';

/** The name the Swift and Java classes register under. */
export const PLUGIN_NAME = 'ArticleView';

/** The article view on Android and iOS. It has no web implementation: the web opens a new tab. */
export const ArticleView = registerPlugin<ArticleViewPlugin>(PLUGIN_NAME);
