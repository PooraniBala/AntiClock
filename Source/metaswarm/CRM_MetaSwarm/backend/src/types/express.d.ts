/**
 * Express Request type augmentation.
 * Adds `user` property populated by the auth middleware after JWT verification.
 */
declare namespace Express {
  interface Request {
    user?: {
      userId: string;
      role: string;
    };
  }
}
