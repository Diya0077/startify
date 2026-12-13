export const ROLES = ["OWNER", "ADMIN", "MANAGER", "STAFF"] as const;
export type Role = (typeof ROLES)[number];

export const PERMISSIONS = [
  "workspace:read",
  "workspace:manage",
  "team:read",
  "team:manage",
  "crm:read",
  "crm:write",
  "crm:delete",
  "services:read",
  "services:write",
  "bookings:read",
  "bookings:write",
  "invoices:read",
  "invoices:write",
  "payments:read",
  "payments:write",
  "website:read",
  "website:write",
  "media:read",
  "media:write",
  "analytics:read",
  "ai:use",
  "billing:manage",
] as const;

export type Permission = (typeof PERMISSIONS)[number];

export const ROLE_DEFAULT_PERMISSIONS: Record<Role, readonly Permission[]> = {
  OWNER: PERMISSIONS,
  ADMIN: [
    "workspace:read",
    "workspace:manage",
    "team:read",
    "team:manage",
    "crm:read",
    "crm:write",
    "crm:delete",
    "services:read",
    "services:write",
    "bookings:read",
    "bookings:write",
    "invoices:read",
    "invoices:write",
    "payments:read",
    "payments:write",
    "website:read",
    "website:write",
    "media:read",
    "media:write",
    "analytics:read",
    "ai:use",
  ],
  MANAGER: [
    "workspace:read",
    "team:read",
    "crm:read",
    "crm:write",
    "services:read",
    "services:write",
    "bookings:read",
    "bookings:write",
    "invoices:read",
    "invoices:write",
    "payments:read",
    "payments:write",
    "website:read",
    "website:write",
    "media:read",
    "media:write",
    "analytics:read",
    "ai:use",
  ],
  STAFF: [
    "workspace:read",
    "crm:read",
    "services:read",
    "bookings:read",
    "bookings:write",
    "invoices:read",
    "media:read",
  ],
};

export function getEffectivePermissions(role: Role, customPermissions?: string[]): Set<Permission> {
  if (role === "OWNER") {
    return new Set(PERMISSIONS);
  }
  const base = new Set<Permission>(ROLE_DEFAULT_PERMISSIONS[role] ?? []);
  if (customPermissions && customPermissions.length > 0) {
    for (const perm of customPermissions) {
      if ((PERMISSIONS as readonly string[]).includes(perm)) {
        base.add(perm as Permission);
      }
    }
  }
  return base;
}

export function hasPermission(
  role: Role,
  customPermissions: string[] | undefined,
  required: Permission
): boolean {
  return getEffectivePermissions(role, customPermissions).has(required);
}
