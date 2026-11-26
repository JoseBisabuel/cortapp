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

import { parsePolicy, parseRules, policyToText } from "../lib/legal-format.ts";

describe("textos legales editables", () => {
  it("una regla por línea, sin viñetas ni números ni líneas vacías", () => {
    assert.deepEqual(parseRules("1. Llegar a tiempo\n\n- Avisar si no vienes\n• Pagar en efectivo"), [
      "Llegar a tiempo",
      "Avisar si no vienes",
      "Pagar en efectivo",
    ]);
  });

  it("la política separa títulos (##) y párrafos, y vuelve igual al texto", () => {
    const text = policyToText([{ title: "Responsable", body: ["Barbería X.", "Contacto: WhatsApp."] }]);
    assert.deepEqual(parsePolicy(text), [
      { type: "heading", text: "Responsable" },
      { type: "paragraph", text: "Barbería X." },
      { type: "paragraph", text: "Contacto: WhatsApp." },
    ]);
  });

  it("no interpreta HTML: queda como texto", () => {
    assert.deepEqual(parsePolicy("<script>x</script>"), [{ type: "paragraph", text: "<script>x</script>" }]);
  });
});
