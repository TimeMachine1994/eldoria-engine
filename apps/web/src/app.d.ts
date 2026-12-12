import type { Session, User } from 'better-auth';

declare global {
	namespace App {
		interface Locals {
			user?: User & { role: 'player' | 'gm' | 'admin' };
			session?: Session;
		}
	}
}

export {};

declare global {
	/** Files in the built-in Eldoria art pack (vite.config.ts). */
	const __ELDORIA_PACK__: import('@eldoria/renderer/assets').AssetManifest;
}
