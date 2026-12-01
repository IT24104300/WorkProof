import { isPermission } from '@workproof/shared';
import type { MeRow } from './auth.repository';

/** GET /auth/me response: who is signed in, which company is open, what they may do. */
export function toMeDto(row: MeRow) {
  const { user } = row;
  const active = user.memberships.find((m) => m.tenantId === row.activeTenantId) ?? null;

  return {
    user: {
      id: user.id,
      email: user.email,
      name: user.name,
      language: user.language,
      emailVerified: user.emailVerifiedAt !== null,
      mfaEnabled: user.mfaEnabledAt !== null,
      isPlatformAdmin: user.isPlatformAdmin,
    },
    activeTenant: active
      ? {
          id: active.tenant.id,
          name: active.tenant.name,
          slug: active.tenant.slug,
          countryCode: active.tenant.countryCode,
          timezone: active.tenant.timezone,
          baseCurrency: active.tenant.baseCurrency.trim(),
          defaultLanguage: active.tenant.defaultLanguage,
        }
      : null,
    membership: active
      ? {
          id: active.id,
          branchId: active.branchId,
          role: { key: active.role.key, name: active.role.name },
          permissions: active.role.permissions
            .map((rp) => rp.permission.key)
            .filter(isPermission)
            .sort(),
        }
      : null,
    memberships: user.memberships.map((m) => ({
      tenantId: m.tenantId,
      tenantName: m.tenant.name,
      roleName: m.role.name,
    })),
  };
}
export type MeDto = ReturnType<typeof toMeDto>;
