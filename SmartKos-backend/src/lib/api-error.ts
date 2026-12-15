/** Kesalahan yang disengaja dengan status HTTP, dikirim apa adanya ke klien. */
export class ApiError extends Error {
  readonly status: number;
  readonly details?: unknown;

  constructor(status: number, message: string, details?: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.details = details;
  }

  static badRequest(message: string, details?: unknown) {
    return new ApiError(400, message, details);
  }

  static unauthorized(message = "Sesi login tidak valid. Silakan login ulang.") {
    return new ApiError(401, message);
  }

  static forbidden(message = "Anda tidak punya akses ke data ini.") {
    return new ApiError(403, message);
  }

  static notFound(message = "Data tidak ditemukan.") {
    return new ApiError(404, message);
  }

  static conflict(message: string) {
    return new ApiError(409, message);
  }

  static tooManyRequests(message = "Terlalu banyak permintaan. Coba lagi beberapa saat lagi.") {
    return new ApiError(429, message);
  }
}
