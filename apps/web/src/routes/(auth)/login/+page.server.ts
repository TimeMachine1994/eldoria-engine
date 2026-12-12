import { magicLinkSignIn, passwordSignIn, socialSignIn } from '#lib/server/authForms.ts';
import type { Actions } from './$types';

export const actions: Actions = { password: passwordSignIn, magic: magicLinkSignIn, social: socialSignIn };
