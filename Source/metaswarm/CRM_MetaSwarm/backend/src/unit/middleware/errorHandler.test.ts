import { Request, Response, NextFunction } from "express";
import {
  AppError,
  ValidationError,
  AuthError,
  ForbiddenError,
  NotFoundError,
  ConflictError,
  UnprocessableError,
  errorHandler,
} from "../../middleware/errorHandler";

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

const req = {} as Request;
const next: NextFunction = jest.fn();

describe("errorHandler middleware", () => {
  const OLD_NODE_ENV = process.env["NODE_ENV"];

  afterEach(() => {
    process.env["NODE_ENV"] = OLD_NODE_ENV;
  });

  it("maps ValidationError to 400", () => {
    const ctx = makeRes();
    errorHandler(new ValidationError("bad input"), req, ctx.res, next);
    expect(ctx.statusCode).toBe(400);
    expect(ctx.body).toMatchObject({ error: "ValidationError" });
  });

  it("maps AuthError to 401", () => {
    const ctx = makeRes();
    errorHandler(new AuthError("unauthorized"), req, ctx.res, next);
    expect(ctx.statusCode).toBe(401);
    expect(ctx.body).toMatchObject({ error: "AuthError" });
  });

  it("maps ForbiddenError to 403", () => {
    const ctx = makeRes();
    errorHandler(new ForbiddenError("forbidden"), req, ctx.res, next);
    expect(ctx.statusCode).toBe(403);
  });

  it("maps NotFoundError to 404", () => {
    const ctx = makeRes();
    errorHandler(new NotFoundError("not found"), req, ctx.res, next);
    expect(ctx.statusCode).toBe(404);
  });

  it("maps ConflictError to 409", () => {
    const ctx = makeRes();
    errorHandler(new ConflictError("conflict"), req, ctx.res, next);
    expect(ctx.statusCode).toBe(409);
  });

  it("maps UnprocessableError to 422", () => {
    const ctx = makeRes();
    errorHandler(new UnprocessableError("unprocessable"), req, ctx.res, next);
    expect(ctx.statusCode).toBe(422);
  });

  it("maps unknown errors to 500", () => {
    const ctx = makeRes();
    errorHandler(new Error("boom"), req, ctx.res, next);
    expect(ctx.statusCode).toBe(500);
    expect(ctx.body).toMatchObject({ error: "InternalServerError" });
  });

  it("maps AppError with a custom status code", () => {
    const ctx = makeRes();
    const err = new AppError("CustomError", "custom message", 418);
    errorHandler(err, req, ctx.res, next);
    expect(ctx.statusCode).toBe(418);
    expect(ctx.body).toMatchObject({ error: "CustomError", message: "custom message" });
  });

  it("does NOT leak stack traces in production", () => {
    process.env["NODE_ENV"] = "production";
    const ctx = makeRes();
    errorHandler(new Error("internal error"), req, ctx.res, next);
    const body = ctx.body as Record<string, unknown>;
    expect(body["stack"]).toBeUndefined();
    expect(body["details"]).toBeUndefined();
  });

  it("includes details in non-production when AppError provides them", () => {
    process.env["NODE_ENV"] = "development";
    const ctx = makeRes();
    const err = new ValidationError("bad", { field: "email" });
    errorHandler(err, req, ctx.res, next);
    const body = ctx.body as Record<string, unknown>;
    expect(body["details"]).toEqual({ field: "email" });
  });

  it("response body always has error and message fields", () => {
    const ctx = makeRes();
    errorHandler(new NotFoundError("missing"), req, ctx.res, next);
    const body = ctx.body as Record<string, unknown>;
    expect(typeof body["error"]).toBe("string");
    expect(typeof body["message"]).toBe("string");
  });
});
