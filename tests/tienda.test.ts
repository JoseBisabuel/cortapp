import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { normalizeMobile } from "../lib/phone.ts";
import { groupProducts, UNCATEGORIZED } from "../lib/store-groups.ts";
import { pickFeatured, type PublicProduct } from "../lib/store-catalog.ts";

describe("celulares argentinos", () => {
  const esperado = "+5493456544511";
  for (const entrada of [
    "3456 54-4511",
    "3456544511",
    "03456 15 544511",
    "+54 9 3456 54 4511",
    "549 3456 544511",
    "0054 9 3456 544511",
    "+54 3456 544511",
  ]) {
    it(`acepta «${entrada}»`, () => assert.equal(normalizeMobile(entrada), esperado));
  }

  it("acepta Buenos Aires con el 15 (11 15 2345-6789)", () => {
    assert.equal(normalizeMobile("011 15 2345-6789"), "+5491123456789");
  });

  it("rechaza números incompletos o vacíos", () => {
    assert.equal(normalizeMobile("12345"), null);
    assert.equal(normalizeMobile(""), null);
    assert.equal(normalizeMobile("0 1234567890"), null);
  });
});

const producto = (over: Partial<PublicProduct>): PublicProduct => ({
  id: crypto.randomUUID(),
  categoryId: null,
  name: "Producto",
  description: null,
  price: 1000,
  photos: [],
  featured: false,
  soldOut: false,
  fewLeft: null,
  ...over,
});

describe("categorías de la tienda", () => {
  const maquinas = { id: "c1", name: "Máquinas" };
  const cuchillas = { id: "c2", name: "Cuchillas" };

  it("con una sola categoría hay un solo grupo con su nombre", () => {
    const groups = groupProducts([maquinas, cuchillas], [producto({ categoryId: "c1" }), producto({ categoryId: "c1" })]);
    assert.equal(groups.length, 1);
    assert.equal(groups[0].name, "Máquinas");
  });

  it("con varias categorías respeta su orden y omite las vacías", () => {
    const groups = groupProducts(
      [maquinas, { id: "c3", name: "Vacía" }, cuchillas],
      [producto({ categoryId: "c2" }), producto({ categoryId: "c1" })]
    );
    assert.deepEqual(groups.map((g) => g.name), ["Máquinas", "Cuchillas"]);
  });

  it("los productos sin categoría van a «Otros» (o «Productos» si no hay más)", () => {
    const mixed = groupProducts([maquinas], [producto({ categoryId: "c1" }), producto({})]);
    assert.equal(mixed.at(-1)?.id, UNCATEGORIZED);
    assert.equal(mixed.at(-1)?.name, "Otros");
    const solo = groupProducts([], [producto({})]);
    assert.equal(solo[0].name, "Productos");
  });
});

describe("destacados de la portada", () => {
  it("prefiere los destacados disponibles", () => {
    const a = producto({ featured: true });
    const b = producto({ featured: true, soldOut: true });
    const c = producto({});
    assert.deepEqual(pickFeatured([a, b, c]).map((p) => p.id), [a.id]);
  });

  it("sin destacados muestra los primeros disponibles", () => {
    const list = Array.from({ length: 8 }, () => producto({}));
    assert.equal(pickFeatured(list).length, 6);
  });
});

import { pickSuggestions, slugifyName, usernameCandidates } from "../lib/username-suggest.ts";

describe("sugerencias de usuario", () => {
  it("quita tildes y espacios del nombre", () => {
    assert.equal(slugifyName("José Pérez Ñandú"), "jose.perez.nandu");
  });

  it("sugiere usuarios válidos distintos del pedido", () => {
    const list = usernameCandidates("juan", "Juan Gómez", 42);
    assert.ok(list.length >= 3);
    for (const u of list) {
      assert.match(u, /^[a-z0-9._]{4,20}$/);
      assert.notEqual(u, "juan");
    }
    assert.ok(list.includes("juan.gomez"));
  });

  it("descarta los ya tomados", () => {
    const list = usernameCandidates("juan", "Juan Gómez", 42);
    const picked = pickSuggestions(list, new Set([list[0], list[1]]));
    assert.ok(!picked.includes(list[0]) && !picked.includes(list[1]));
    assert.equal(picked.length, 3);
  });

  it("funciona con nombres cortos o raros", () => {
    for (const u of usernameCandidates("al", "Al", 7)) assert.match(u, /^[a-z0-9._]{4,20}$/);
  });
});
