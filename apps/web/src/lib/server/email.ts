import { RESEND_API_KEY, AUTH_EMAIL_FROM } from '$app/env/private';

export interface Mail {
	to: string;
	subject: string;
	text: string;
	html: string;
}

/** Sends a transactional email through Resend. Without a key (dev), the mail is printed to the server log. */
export async function sendMail(mail: Mail): Promise<void> {
	if (!RESEND_API_KEY) {
		console.info(`[mail to ${mail.to}] ${mail.subject}\n${mail.text}`);
		return;
	}
	const res = await fetch('https://api.resend.com/emails', {
		method: 'POST',
		headers: { Authorization: `Bearer ${RESEND_API_KEY}`, 'Content-Type': 'application/json' },
		body: JSON.stringify({ from: AUTH_EMAIL_FROM ?? 'Eldoria <onboarding@resend.dev>', ...mail })
	});
	if (!res.ok) throw new Error(`Email failed (${res.status}): ${await res.text()}`);
}

/** A plain email with one button, in the game's light palette. */
export function linkMail(to: string, subject: string, intro: string, label: string, url: string): Mail {
	return {
		to,
		subject,
		text: `${intro}\n\n${label}: ${url}\n\nIf you did not ask for this, ignore this email.`,
		html: `<div style="font-family:Trebuchet MS,Segoe UI,sans-serif;color:#1c2342;background:#fffdf6;padding:24px;border:2px solid #8794c4;border-radius:14px;max-width:480px">
<p>${intro}</p>
<p><a href="${url}" style="display:inline-block;background:#2f6fd6;color:#fff;padding:12px 18px;border-radius:10px;text-decoration:none">${label}</a></p>
<p style="color:#5a6182;font-size:13px">If you did not ask for this, ignore this email.</p></div>`
	};
}
