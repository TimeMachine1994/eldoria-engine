import { passwordSignUp, socialSignIn } from '#lib/server/authForms.ts';
import type { Actions } from './$types';

export const actions: Actions = { create: passwordSignUp, social: socialSignIn };
