import jwt from "jsonwebtoken";
import request from "supertest";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { prismaUji } = vi.hoisted(() => ({
  prismaUji: {
    $queryRaw: vi.fn(),
    user: {
      findFirst: vi.fn(),
      findUnique: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
    },
  },
}));

vi.mock("../src/lib/prisma.js", () => ({ prisma: prismaUji }));

import { createApp } from "../src/app.js";
import { env } from "../src/config/env.js";
import { currentPeriode } from "../src/lib/dates.js";
import { resetBatasLogin } from "../src/lib/login-limit.js";

const app = createApp();

const tokenUntuk = (role: "ADMIN" | "PENGHUNI") =>
  jwt.sign({ role }, env.jwtSecret, {
    subject: `uji-${role.toLowerCase()}`,
    expiresIn: "1h",
  });

const auth = (role: "ADMIN" | "PENGHUNI") => ({ Authorization: `Bearer ${tokenUntuk(role)}` });

beforeEach(() => {
  vi.clearAllMocks();
  resetBatasLogin();
});

describe("kualitas dasar", () => {
  it("health aktif dan memakai tiga header keamanan", async () => {
    const res = await request(app).get("/api/health");

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.headers["x-content-type-options"]).toBe("nosniff");
    expect(res.headers["x-frame-options"]).toBe("DENY");
    expect(res.headers["referrer-policy"]).toBe("no-referrer");
  });

  it("menolak permintaan tanpa token login", async () => {
    const res = await request(app).get("/api/kamar");

    expect(res.status).toBe(401);
    expect(res.body.message).toContain("Token login");
  });

  it("menolak penghuni yang membuka data khusus admin", async () => {
    const res = await request(app).get("/api/dashboard/summary").set(auth("PENGHUNI"));

    expect(res.status).toBe(403);
    expect(res.body.message).toBe("Hanya admin yang dapat melakukan aksi ini.");
  });

  it("menolak penghuni yang menambah kamar", async () => {
    const res = await request(app)
      .post("/api/kamar")
      .set(auth("PENGHUNI"))
      .send({ nomor: "201", tipe: "Standar", harga: 1000000 });

    expect(res.status).toBe(403);
    expect(prismaUji.user.findUnique).not.toHaveBeenCalled();
  });

  it("menolak penghuni yang menambah data penghuni", async () => {
    const res = await request(app)
      .post("/api/penghuni")
      .set(auth("PENGHUNI"))
      .send({ nama: "Budi", nomorHp: "08123456789", kamarId: "k-101" });

    expect(res.status).toBe(403);
  });

  it("menolak nomor HP dengan awalan 084 saat daftar", async () => {
    const res = await request(app).post("/api/auth/register").send({
      nama: "Amy",
      username: "amy",
      password: "rahasia1",
      nomorHp: "08423654434",
    });

    expect(res.status).toBe(400);
    expect(res.body.message).toContain("Nomor HP tidak valid");
  });

  it("menolak username yang sudah terdaftar", async () => {
    prismaUji.user.findFirst.mockResolvedValueOnce({ id: "u-lama" });

    const res = await request(app).post("/api/auth/register").send({
      nama: "Budi",
      username: "budi",
      password: "rahasia1",
    });

    expect(res.status).toBe(409);
    expect(res.body.message).toBe("Username sudah terdaftar.");
  });

  it("mengembalikan galat JSON yang rusak dalam bahasa Indonesia", async () => {
    const res = await request(app)
      .post("/api/auth/login")
      .set("Content-Type", "application/json")
      .send("{tidak valid");

    expect(res.status).toBe(400);
    expect(res.body.message).toBe("Format data JSON tidak valid.");
  });

  it("mengembalikan 404 JSON untuk endpoint yang tidak ada", async () => {
    const res = await request(app).get("/api/tidak-ada");

    expect(res.status).toBe(404);
    expect(res.body.success).toBe(false);
    expect(res.body.message).toContain("tidak ditemukan");
  });

  it("menolak penghuni yang membuka grafik pemasukan", async () => {
    const res = await request(app).get("/api/dashboard/grafik").set(auth("PENGHUNI"));

    expect(res.status).toBe(403);
  });

  it("mengembalikan grafik pemasukan 12 bulan untuk admin", async () => {
    prismaUji.$queryRaw.mockResolvedValueOnce([
      { periode: currentPeriode(), total: 1500000n },
    ]);

    const res = await request(app).get("/api/dashboard/grafik").set(auth("ADMIN"));

    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(12);
    expect(res.body.data.at(-1).periode).toBe(currentPeriode());
    expect(res.body.data.at(-1).pemasukan).toBe(1500000);
    expect(res.body.data[0].pemasukan).toBe(0);
  });

  it("memblokir login setelah 10 kali gagal", async () => {
    prismaUji.user.findFirst.mockResolvedValue(null);

    for (let ke = 1; ke <= 10; ke += 1) {
      const res = await request(app)
        .post("/api/auth/login")
        .send({ username: "salah", password: "salah123" });
      expect(res.status).toBe(401);
      expect(res.body.message).toBe("Username atau Password salah.");
    }

    const keSebelas = await request(app)
      .post("/api/auth/login")
      .send({ username: "salah", password: "salah123" });

    expect(keSebelas.status).toBe(429);
    expect(keSebelas.body.message).toContain("Terlalu banyak percobaan login");
  });
});
