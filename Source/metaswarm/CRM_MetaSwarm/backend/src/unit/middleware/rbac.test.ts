import { Request, Response, NextFunction } from "express";
import { requirePermission } from "../../middleware/rbac";

function makeReq(user?: { userId: string; role: string }): Request {
  return { user } as unknown as Request;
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

describe("requirePermission middleware factory", () => {
  it("calls next() when the user has the required permission", () => {
    const req = makeReq({ userId: "u1", role: "admin" });
    const { res } = makeRes();
    const next: NextFunction = jest.fn();

    requirePermission("leads:create")(req, res, next);

    expect(next).toHaveBeenCalledTimes(1);
    expect(next).toHaveBeenCalledWith();
  });

  it("returns 403 when the user lacks the required permission", () => {
    // 'viewer' role should not have leads:delete
    const req = makeReq({ userId: "u2", role: "viewer" });
    const ctx = makeRes();
    const next: NextFunction = jest.fn();

    requirePermission("leads:delete")(req, ctx.res, next);

    expect(next).not.toHaveBeenCalled();
    expect(ctx.statusCode).toBe(403);
  });

  it("returns 403 when req.user is undefined (unauthenticated call bypassed auth)", () => {
    const req = makeReq(undefined);
    const ctx = makeRes();
    const next: NextFunction = jest.fn();

    requirePermission("leads:read")(req, ctx.res, next);

    expect(next).not.toHaveBeenCalled();
    expect(ctx.statusCode).toBe(403);
  });

  it("returns 403 for an unknown role", () => {
    const req = makeReq({ userId: "u3", role: "ghost" });
    const ctx = makeRes();
    const next: NextFunction = jest.fn();

    requirePermission("leads:read")(req, ctx.res, next);

    expect(next).not.toHaveBeenCalled();
    expect(ctx.statusCode).toBe(403);
  });

  it("sales_rep can leads:create and leads:read but not leads:delete", () => {
    const next: NextFunction = jest.fn();

    const reqCreate = makeReq({ userId: "u4", role: "sales_rep" });
    const ctxCreate = makeRes();
    requirePermission("leads:create")(reqCreate, ctxCreate.res, next);
    expect(next).toHaveBeenCalledTimes(1);

    const reqRead = makeReq({ userId: "u4", role: "sales_rep" });
    const ctxRead = makeRes();
    requirePermission("leads:read")(reqRead, ctxRead.res, next);
    expect(next).toHaveBeenCalledTimes(2);

    const reqDelete = makeReq({ userId: "u4", role: "sales_rep" });
    const ctxDelete = makeRes();
    requirePermission("leads:delete")(reqDelete, ctxDelete.res, next);
    expect(next).toHaveBeenCalledTimes(2); // no new call
    expect(ctxDelete.statusCode).toBe(403);
  });

  it("manager can leads:admin", () => {
    const req = makeReq({ userId: "u5", role: "manager" });
    const ctx = makeRes();
    const next: NextFunction = jest.fn();

    requirePermission("leads:admin")(req, ctx.res, next);

    expect(next).toHaveBeenCalledTimes(1);
  });

  it("returns 403 when permission is not in the known set", () => {
    const req = makeReq({ userId: "u6", role: "admin" });
    const ctx = makeRes();
    const next: NextFunction = jest.fn();

    requirePermission("leads:unknown_permission")(req, ctx.res, next);

    expect(next).not.toHaveBeenCalled();
    expect(ctx.statusCode).toBe(403);
  });
});
