import type { Settings } from '@eldoria/engine/rpg/types';

/** Apply the look settings to <html> (tokens.css reads these attributes). */
export function applySettings(s: Pick<Settings, 'textScale' | 'reducedMotion' | 'highContrast'>): void {
	const root = document.documentElement;
	root.dataset.text = s.textScale >= 1.5 ? 'xl' : s.textScale >= 1.25 ? 'lg' : '';
	root.dataset.motion = s.reducedMotion ? 'reduced' : '';
	root.dataset.contrast = s.highContrast ? 'high' : '';
}
