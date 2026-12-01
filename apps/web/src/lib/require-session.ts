import 'server-only';
import { redirect } from 'next/navigation';
import { getMe, type Me } from './session';

/**
 * For signed-in layouts: returns the session, or sends the visitor to sign in
 * when the cookie is missing, expired or revoked.
 */
export async function requireSession(): Promise<
  Me & { activeTenant: NonNullable<Me['activeTenant']> }
> {
  const me = await getMe();
  if (!me?.activeTenant) redirect('/login');
  return me as Me & { activeTenant: NonNullable<Me['activeTenant']> };
}
