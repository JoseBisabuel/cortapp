import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { formatCuit, isValidCuit, receiptNumber } from "../lib/fiscal-ar.ts";

describe("CUIT", () => {
  it("acepta un CUIT con dígito verificador correcto, con o sin guiones", () => {
    assert.equal(isValidCuit("20-12345678-6"), true);
    assert.equal(isValidCuit("20123456786"), true);
  });

  it("rechaza dígito verificador incorrecto o largo inválido", () => {
    assert.equal(isValidCuit("20-12345678-5"), false);
    assert.equal(isValidCuit("2012345678"), false);
    assert.equal(isValidCuit(""), false);
  });

  it("da formato XX-XXXXXXXX-X", () => {
    assert.equal(formatCuit("20123456786"), "20-12345678-6");
  });
});

describe("número de comprobante", () => {
  it("punto de venta de 5 dígitos y número de 8", () => {
    assert.equal(receiptNumber(1, 12), "00001-00000012");
    assert.equal(receiptNumber(3, 123456), "00003-00123456");
  });
});
