/** Play time as h:mm (same as the engine's formatPlayTime). */
export function playTime(seconds: number): string {
	const total = Math.max(0, Math.floor(seconds / 60));
	return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
}

/** "just now", "5 min ago", "3 h ago", "2 days ago", or a date. */
export function ago(date: Date, now = new Date()): string {
	const s = Math.round((now.getTime() - date.getTime()) / 1000);
	if (s < 60) return 'just now';
	if (s < 3600) return `${Math.floor(s / 60)} min ago`;
	if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
	if (s < 86400 * 7) return `${Math.floor(s / 86400)} day${s < 172800 ? '' : 's'} ago`;
	return date.toLocaleDateString();
}
