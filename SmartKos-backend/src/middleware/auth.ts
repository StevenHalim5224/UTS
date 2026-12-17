import type { NextFunction, Request, RequestHandler, Response } from "express";
import jwt from "jsonwebtoken";
import type { Role } from "@prisma/client";
import { env } from "../config/env.js";
import { ApiError } from "../lib/api-error.js";
import { prisma } from "../lib/prisma.js";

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

/** Jalur yang tetap boleh diakses selama penghuni wajib mengganti password. */
const JALUR_WAJIB_GANTI = ["/api/auth/password", "/api/auth/me", "/api/auth/logout"];

/**
 * Wajib header "Authorization: Bearer <token>".
 * Data user diambil ulang dari database supaya reset password dan perubahan
 * status wajib-ganti-password langsung berlaku, termasuk untuk sesi lama.
 */
export const authenticate: RequestHandler = (req: Request, _res: Response, next: NextFunction) => {
  const header = req.headers.authorization;
  if (!header || !header.startsWith("Bearer ")) {
    next(ApiError.unauthorized("Token login tidak ditemukan. Silakan login."));
    return;
  }

  const token = header.slice("Bearer ".length).trim();
  let payload: TokenPayload;
  try {
    payload = jwt.verify(token, env.jwtSecret) as TokenPayload;
  } catch {
    next(ApiError.unauthorized("Token login sudah kedaluwarsa. Silakan login ulang."));
    return;
  }

  if (!payload.sub || !payload.role) {
    next(ApiError.unauthorized());
    return;
  }

  void prisma.user
    .findUnique({
      where: { id: payload.sub },
      select: { id: true, role: true, harusGantiPassword: true },
    })
    .then((user) => {
      if (!user) {
        next(ApiError.unauthorized("Akun tidak ditemukan. Silakan login ulang."));
        return;
      }
      req.authUser = { id: user.id, role: user.role };

      const jalur = req.originalUrl.split("?")[0];
      if (
        user.harusGantiPassword &&
        !JALUR_WAJIB_GANTI.some((boleh) => jalur.startsWith(boleh))
      ) {
        next(
          ApiError.forbidden(
            "Anda wajib mengganti password sementara terlebih dahulu.",
          ),
        );
        return;
      }
      next();
    })
    .catch(next);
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
