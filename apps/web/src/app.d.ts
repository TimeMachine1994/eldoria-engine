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
