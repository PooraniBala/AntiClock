import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import { authenticateToken } from "../../middleware/auth";

// Helper to create a minimal mock Request
function makeReq(authHeader?: string): Request {
  return {
    headers: authHeader !== undefined ? { authorization: authHeader } : {},
  } as unknown as Request;
}

function makeRes(): { res: Response; readonly statusCode: number; readonly body: unknown } {
  const ctx = { statusCode: 200, body: undefined as unknown };
  const res = {
    status(code: number) {
      ctx.statusCode = code;
      return res;
    },
    json(data: unknown) {
      ctx.body = data;
      return res;
    },
  } as unknown as Response;
  return {
    res,
    get statusCode() { return ctx.statusCode; },
    get body() { return ctx.body; },
  };
}

const JWT_SECRET = "test-secret";

describe("authenticateToken middleware", () => {
  const OLD_ENV = process.env["JWT_SECRET"];

  beforeEach(() => {
    process.env["JWT_SECRET"] = JWT_SECRET;
  });

  afterEach(() => {
    if (OLD_ENV === undefined) {
      delete process.env["JWT_SECRET"];
    } else {
      process.env["JWT_SECRET"] = OLD_ENV;
    }
  });

  it("calls next() and sets req.user for a valid token", () => {
    const token = jwt.sign({ userId: "u1", role: "admin" }, JWT_SECRET, {
      expiresIn: "1h",
    });
    const req = makeReq(`Bearer ${token}`);
    const { res } = makeRes();
    const next: NextFunction = jest.fn();

    authenticateToken(req, res, next);

    expect(next).toHaveBeenCalledTimes(1);
    expect(next).toHaveBeenCalledWith(); // called with no error
    expect(req.user).toEqual({ userId: "u1", role: "admin" });
  });

  it("returns 401 when Authorization header is missing", () => {
    const req = makeReq(undefined);
    const ctx = makeRes();
    const next: NextFunction = jest.fn();

    authenticateToken(req, ctx.res, next);

    expect(next).not.toHaveBeenCalled();
    expect(ctx.statusCode).toBe(401);
  });

  it("returns 401 when Authorization header does not start with Bearer", () => {
    const req = makeReq("Basic abc123");
    const ctx = makeRes();
    const next: NextFunction = jest.fn();

    authenticateToken(req, ctx.res, next);

    expect(next).not.toHaveBeenCalled();
    expect(ctx.statusCode).toBe(401);
  });

  it("returns 401 for an expired token", () => {
    const token = jwt.sign({ userId: "u1", role: "user" }, JWT_SECRET, {
      expiresIn: -1, // already expired
    });
    const req = makeReq(`Bearer ${token}`);
    const ctx = makeRes();
    const next: NextFunction = jest.fn();

    authenticateToken(req, ctx.res, next);

    expect(next).not.toHaveBeenCalled();
    expect(ctx.statusCode).toBe(401);
  });

  it("returns 401 for a token signed with the wrong secret", () => {
    const token = jwt.sign({ userId: "u1", role: "user" }, "wrong-secret");
    const req = makeReq(`Bearer ${token}`);
    const ctx = makeRes();
    const next: NextFunction = jest.fn();

    authenticateToken(req, ctx.res, next);

    expect(next).not.toHaveBeenCalled();
    expect(ctx.statusCode).toBe(401);
  });

  it("returns 401 for a completely invalid token string", () => {
    const req = makeReq("Bearer not.a.token");
    const ctx = makeRes();
    const next: NextFunction = jest.fn();

    authenticateToken(req, ctx.res, next);

    expect(next).not.toHaveBeenCalled();
    expect(ctx.statusCode).toBe(401);
  });

  it("returns 401 for a token with missing userId/role in payload", () => {
    const token = jwt.sign({ sub: "u1" }, JWT_SECRET); // no userId or role
    const req = makeReq(`Bearer ${token}`);
    const ctx = makeRes();
    const next: NextFunction = jest.fn();

    authenticateToken(req, ctx.res, next);

    expect(next).not.toHaveBeenCalled();
    expect(ctx.statusCode).toBe(401);
  });

  it("returns 401 when JWT_SECRET env var is not set", () => {
    delete process.env["JWT_SECRET"];
    const token = jwt.sign({ userId: "u1", role: "user" }, JWT_SECRET);
    const req = makeReq(`Bearer ${token}`);
    const ctx = makeRes();
    const next: NextFunction = jest.fn();

    authenticateToken(req, ctx.res, next);

    expect(next).not.toHaveBeenCalled();
    expect(ctx.statusCode).toBe(401);
  });
});
