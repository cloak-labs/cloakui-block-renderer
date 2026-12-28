import assert from "node:assert/strict";
import test from "node:test";
import { resolveVariant } from "../dist/index.js";

test("literal keys win by default and registries can require composition", () => {
  const variants = { card: { label: "a" }, "card+b": { label: "literal" } };
  const features = { b: ({ label }) => ({ label: label + "b" }) };
  assert.equal(
    resolveVariant(variants, features, "card+b"),
    variants["card+b"],
  );
  assert.deepEqual(
    resolveVariant(variants, features, "card+b", { preferExact: false }),
    { label: "ab" },
  );
  assert.equal(resolveVariant(variants, undefined, "card"), variants.card);
});

test("preserves feature order, reports missing features and ignores inherited properties", () => {
  const missing = [];
  const variants = { card: { label: "a" } };
  const features = {
    b: (v) => ({ label: v.label + "b" }),
    c: (v) => ({ label: v.label + "c" }),
  };
  const key = "card+c+constructor+b";
  const result = resolveVariant(variants, features, key, {
    onMissingFeature: (...args) => missing.push(args),
  });
  assert.equal(result.label, "acb");
  assert.deepEqual(missing, [[key, "constructor"]]);
  assert.equal(resolveVariant(variants, features, "toString"), undefined);
  assert.equal(resolveVariant(variants, features, "unknown+b"), undefined);
});

test("cache respects the base and the complete ordered transform list across registry changes", () => {
  const a = { card: { label: "A" } };
  const b = { card: { label: "B" } };
  const add = (v) => ({ label: v.label + "+" });
  const features = { first: add };
  const read = (variants) =>
    resolveVariant(variants, features, "card+first+last");
  const first = read(a);
  assert.equal(read(a), first);
  features.last = add;
  assert.equal(read(a).label, "A++");
  assert.equal(read(b).label, "B++");
  features.first = (v) => ({ label: v.label + "!" });
  assert.equal(read(a).label, "A!+");
  delete features.last;
  assert.equal(read(a).label, "A!");
});
