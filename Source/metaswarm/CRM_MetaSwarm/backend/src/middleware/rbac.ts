import { Request, Response, NextFunction } from "express";

/**
 * All permissions recognised by the system (Phase 1).
 * Extend this union as new permissions are added.
 */
export type Permission =
  | "leads:create"
  | "leads:read"
  | "leads:update"
  | "leads:delete"
  | "leads:convert"
  | "leads:import"
  | "leads:admin"
  | "manage:scoring-config";

/**
 * Role → permission map (hardcoded for Phase 1; Phase 2 will load from DB).
 *
 * Roles:
 *   admin       – full access, including admin operations
 *   manager     – all lead operations
 *   sales_rep   – create, read, update, convert, import leads
 *   viewer      – read-only access
 */
const ROLE_PERMISSIONS: Readonly<Record<string, ReadonlySet<Permission>>> = {
  admin: new Set<Permission>([
    "leads:create",
    "leads:read",
    "leads:update",
    "leads:delete",
    "leads:convert",
    "leads:import",
    "leads:admin",
    "manage:scoring-config",
  ]),
  manager: new Set<Permission>([
    "leads:create",
    "leads:read",
    "leads:update",
    "leads:delete",
    "leads:convert",
    "leads:import",
    "leads:admin",
  ]),
  sales_rep: new Set<Permission>([
    "leads:create",
    "leads:read",
    "leads:update",
    "leads:convert",
    "leads:import",
  ]),
  viewer: new Set<Permission>(["leads:read"]),
  // CRM_ADMIN has all permissions including scoring config management
  CRM_ADMIN: new Set<Permission>([
    "leads:create",
    "leads:read",
    "leads:update",
    "leads:delete",
    "leads:convert",
    "leads:import",
    "leads:admin",
    "manage:scoring-config",
  ]),
};

/** All valid permissions as a set for fast look-up. */
const KNOWN_PERMISSIONS = new Set<string>([
  "leads:create",
  "leads:read",
  "leads:update",
  "leads:delete",
  "leads:convert",
  "leads:import",
  "leads:admin",
  "manage:scoring-config",
]);

/**
 * Middleware factory that guards a route by permission.
 *
 * Returns 403 if:
 *   - `req.user` is not set (auth middleware not applied upstream)
 *   - the user's role is unknown
 *   - the user's role does not include the required permission
 *   - the permission string is not in the known set
 *
 * @param permission – the permission required to access the route
 */
export function requirePermission(
  permission: string
): (req: Request, res: Response, next: NextFunction) => void {
  return (req: Request, res: Response, next: NextFunction): void => {
    const user = req.user;

    if (user === undefined) {
      res.status(403).json({ error: "Forbidden", message: "No authenticated user" });
      return;
    }

    if (!KNOWN_PERMISSIONS.has(permission)) {
      res.status(403).json({ error: "Forbidden", message: "Unknown permission" });
      return;
    }

    const rolePerms = ROLE_PERMISSIONS[user.role];

    if (rolePerms === undefined || !rolePerms.has(permission as Permission)) {
      res.status(403).json({ error: "Forbidden", message: "Insufficient permissions" });
      return;
    }

    next();
  };
}
