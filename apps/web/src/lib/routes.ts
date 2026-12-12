/** Paths that need a signed-in user. Everything else (landing, gallery, auth pages) is public. */
const PRIVATE = ['/home', '/play', '/runs', '/studio', '/settings', '/admin'];

export function needsLogin(pathname: string): boolean {
	return PRIVATE.some((p) => pathname === p || pathname.startsWith(`${p}/`));
}

/** Only same-site paths are allowed as a post-login destination (no open redirects). */
export function safeNext(next: string | null, fallback = '/home'): string {
	if (!next || !next.startsWith('/') || next.startsWith('//') || next.startsWith('/\\')) return fallback;
	return next;
}
