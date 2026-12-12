import type { NextFunction, Request, RequestHandler, Response } from "express";
import jwt from "jsonwebtoken";
import type { Role } from "@prisma/client";
import { env } from "../config/env.js";
import { ApiError } from "../lib/api-error.js";

export interface AuthUser {
  id: string;
  role: Role;
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      authUser?: AuthUser;
    }
  }
}

interface TokenPayload extends jwt.JwtPayload {
  sub: string;
  role: Role;
}

/** Wajib header "Authorization: Bearer <token>". */
export const authenticate: RequestHandler = (req: Request, _res: Response, next: NextFunction) => {
  const header = req.headers.authorization;
  if (!header || !header.startsWith("Bearer ")) {
    next(ApiError.unauthorized("Token login tidak ditemukan. Silakan login."));
    return;
  }

  const token = header.slice("Bearer ".length).trim();
  try {
    const payload = jwt.verify(token, env.jwtSecret) as TokenPayload;
    if (!payload.sub || !payload.role) {
      next(ApiError.unauthorized());
      return;
    }
    req.authUser = { id: payload.sub, role: payload.role };
    next();
  } catch {
    next(ApiError.unauthorized("Token login sudah kedaluwarsa. Silakan login ulang."));
  }
};

export const requireAdmin: RequestHandler = (req, _res, next) => {
  if (req.authUser?.role !== "ADMIN") {
    next(ApiError.forbidden("Hanya admin yang dapat melakukan aksi ini."));
    return;
  }
  next();
};

export const requirePenghuni: RequestHandler = (req, _res, next) => {
  if (req.authUser?.role !== "PENGHUNI") {
    next(ApiError.forbidden("Aksi ini khusus akun penghuni."));
    return;
  }
  next();
};

/** Mengambil id user yang sudah dipastikan ada oleh `authenticate`. */
export function authUserId(req: Request): string {
  if (!req.authUser) throw ApiError.unauthorized();
  return req.authUser.id;
}
