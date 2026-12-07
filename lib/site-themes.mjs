// Shared browser-safe registry; the server imports this same definition.
export {DEFAULT_THEME,THEME_IDS,validTheme,resolveTheme,themeVariables,themeStyles,themeBootstrapScript,previewStyle} from '../server/src/theme-registry.ts';
import {THEME_IDS,resolveTheme} from '../server/src/theme-registry.ts';
export const SITE_THEMES=THEME_IDS.map(id=>resolveTheme(id));
