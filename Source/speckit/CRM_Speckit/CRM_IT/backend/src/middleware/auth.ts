import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';

export interface AuthUser {
  id: string;
  role: string;
  email: string;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

// Test tokens accepted in non-production environments
const TEST_TOKENS: Record<string, AuthUser> = {
  'test-sales-executive-token': { id: '00000000-0000-0000-0000-000000000001', role: 'SALES_EXECUTIVE', email: 'sales@test.com' },
  'test-account-manager-token': { id: '00000000-0000-0000-0000-000000000002', role: 'ACCOUNT_MANAGER', email: 'am@test.com' },
  'test-admin-token':           { id: '00000000-0000-0000-0000-000000000003', role: 'CRM_ADMIN',       email: 'admin@test.com' },
};

export function authenticate(req: Request, res: Response, next: NextFunction): void {
  const header = req.headers.authorization;
  if (!header?.startsWith('Bearer ')) {
    res.status(401).json({ error: 'UNAUTHORIZED', message: 'Bearer token required' });
    return;
  }
  const token = header.slice(7);

  // Allow static test tokens outside production
  if (process.env.NODE_ENV !== 'production' && TEST_TOKENS[token]) {
    req.user = TEST_TOKENS[token];
    return next();
  }

  try {
    const secret = process.env.JWT_SECRET ?? 'dev-secret';
    const payload = jwt.verify(token, secret) as AuthUser;
    req.user = payload;
    next();
  } catch {
    res.status(401).json({ error: 'UNAUTHORIZED', message: 'Invalid or expired token' });
  }
}
