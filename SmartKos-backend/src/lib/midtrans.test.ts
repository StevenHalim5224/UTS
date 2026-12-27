import assert from "node:assert/strict";
import { test } from "node:test";

process.env.DATABASE_URL ??= "postgresql://test:test@localhost:5432/test";

const { klasifikasiStatus } = await import("./midtrans.js");

test("settlement dan capture accept dianggap LUNAS", () => {
  assert.equal(klasifikasiStatus({ transactionStatus: "settlement" }), "LUNAS");
  assert.equal(
    klasifikasiStatus({ transactionStatus: "capture", fraudStatus: "accept" }),
    "LUNAS",
  );
});

test("capture challenge, pending, dan authorize dianggap PENDING", () => {
  assert.equal(
    klasifikasiStatus({ transactionStatus: "capture", fraudStatus: "challenge" }),
    "PENDING",
  );
  assert.equal(klasifikasiStatus({ transactionStatus: "pending" }), "PENDING");
  assert.equal(klasifikasiStatus({ transactionStatus: "authorize" }), "PENDING");
});

test("capture deny dan status gagal dianggap GAGAL", () => {
  assert.equal(
    klasifikasiStatus({ transactionStatus: "capture", fraudStatus: "deny" }),
    "GAGAL",
  );
  assert.equal(klasifikasiStatus({ transactionStatus: "expire" }), "GAGAL");
  assert.equal(klasifikasiStatus({ transactionStatus: "cancel" }), "GAGAL");
  assert.equal(klasifikasiStatus({ transactionStatus: "deny" }), "GAGAL");
  assert.equal(klasifikasiStatus({ transactionStatus: "" }), "GAGAL");
});
