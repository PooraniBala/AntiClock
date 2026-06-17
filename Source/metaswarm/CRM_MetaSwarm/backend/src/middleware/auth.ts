import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";

/** Shape of the JWT payload we sign / verify. */
interface JwtPayload {
  userId: string;
  role: string;
}

/** Type-guard: narrows an unknown decoded value to JwtPayload. */
function isJwtPayload(value: unknown): value is JwtPayload {
  return (
    typeof value === "object" &&
    value !== null &&
    typeof (value as Record<string, unknown>)["userId"] === "string" &&
    typeof (value as Record<string, unknown>)["role"] === "string"
  );
}

/**
 * Express middleware that validates a Bearer JWT token from the
 * Authorization header, extracts `userId` and `role` into `req.user`,
 * and returns 401 for missing / invalid / expired tokens.
 */
export function authenticateToken(
  req: Request,
  res: Response,
  next: NextFunction
): void {
  const secret = process.env["JWT_SECRET"];

  if (secret === undefined || secret === "") {
    res.status(401).json({ error: "Unauthorized", message: "JWT secret not configured" });
    return;
  }

  const authHeader = req.headers["authorization"];

  if (typeof authHeader !== "string" || !authHeader.startsWith("Bearer ")) {
    res.status(401).json({ error: "Unauthorized", message: "Missing or malformed Authorization header" });
    return;
  }

  const token = authHeader.slice(7); // remove "Bearer "

  try {
    const decoded = jwt.verify(token, secret);

    if (!isJwtPayload(decoded)) {
      res.status(401).json({ error: "Unauthorized", message: "Invalid token payload" });
      return;
    }

    req.user = { userId: decoded.userId, role: decoded.role };
    next();
  } catch (_err) {
    res.status(401).json({ error: "Unauthorized", message: "Invalid or expired token" });
  }
}
