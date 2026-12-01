import 'server-only';
import { cache } from 'react';
import { serverGet } from './server-api';

/** Mirror of the API's GET /auth/me response (apps/api auth.mapper.ts). */
export interface Me {
  user: {
    id: string;
    email: string;
    name: string;
    language: string | null;
    emailVerified: boolean;
    mfaEnabled: boolean;
    isPlatformAdmin: boolean;
  };
  activeTenant: {
    id: string;
    name: string;
    slug: string;
    countryCode: string;
    timezone: string;
    baseCurrency: string;
    defaultLanguage: string;
  } | null;
  membership: {
    id: string;
    branchId: string | null;
    role: { key: string; name: string };
    permissions: string[];
  } | null;
  memberships: { tenantId: string; tenantName: string; roleName: string }[];
}

/** The signed-in user for this request, or null. Fetched once per request. */
export const getMe = cache(() => serverGet<Me>('/auth/me'));

/** Where a signed-in user starts: field staff go to the staff app. */
export function homeFor(me: Me): string {
  if (!me.activeTenant) return '/login';
  return me.membership?.role.key === 'field_staff' ? '/staff' : '/app/overview';
}
