import type { NextFunction, Request, RequestHandler, Response } from "express";
import { ApiError } from "./api-error.js";

/** Express 5 mengetik req.params sebagai string | string[], jadi disempitkan di sini. */
export function param(req: Request, name: string): string {
  const raw = req.params[name];
  const value = Array.isArray(raw) ? raw[0] : raw;
  if (!value) throw ApiError.badRequest(`Parameter "${name}" tidak valid.`);
  return value;
}

/** Meneruskan error dari handler async ke error handler Express. */
export const asyncHandler =
  (handler: (req: Request, res: Response, next: NextFunction) => Promise<unknown>): RequestHandler =>
  (req, res, next) => {
    handler(req, res, next).catch(next);
  };

/** Membuang field password sebelum objek user dikirim ke klien. */
export const tanpaPassword = <T extends { password: string }>(
  user: T,
): Omit<T, "password"> => {
  const { password: _password, ...aman } = user;
  return aman;
};
