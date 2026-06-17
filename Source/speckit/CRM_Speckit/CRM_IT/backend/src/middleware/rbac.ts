import { Request, Response, NextFunction } from 'express';

export type Role = 'SALES_EXECUTIVE' | 'ACCOUNT_MANAGER' | 'SUPPORT_ENGINEER' |
  'PROJECT_MANAGER' | 'FINANCE' | 'MARKETING' | 'CRM_ADMIN' | 'MANAGEMENT';

export function requireRoles(...roles: Role[]) {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({ error: 'UNAUTHORIZED', message: 'Authentication required' });
      return;
    }
    if (!roles.includes(req.user.role as Role)) {
      res.status(403).json({ error: 'FORBIDDEN', message: 'Insufficient permissions' });
      return;
    }
    next();
  };
}

export function requireAnyRole(...roles: Role[]) {
  return requireRoles(...roles);
}
