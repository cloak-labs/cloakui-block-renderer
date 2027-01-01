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

test("variant planning is lazy and literal keys match renderer selection", async () => {
  const { planVariant, resolveVariant: standalone } =
    await import("@cloakui/block-renderer/variants");
  assert.equal(standalone, resolveVariant);
  let loads = 0;
  const entry = {
    variantLoaders: {
      "card+large": async () => {
        loads++;
        return { label: "literal" };
      },
      card: async () => {
        loads++;
        return { label: "base" };
      },
    },
    featureLoaders: {
      large: async () => {
        throw Error("unexpected feature");
      },
    },
  };
  const plan = planVariant(entry, "card+large");
  assert.equal(loads, 0);
  assert.equal(plan.base, "card+large");
  assert.deepEqual(await plan.load(), { variantConfig: { label: "literal" } });
  assert.equal(loads, 1);
  assert.equal(planVariant(entry, "constructor"), undefined);
});

test("group lookup falls through and loads each selected feature once", async () => {
  const { planVariant } = await import("@cloakui/block-renderer/variants");
  const calls = [];
  const groups = {
    first: async () => {
      calls.push("first");
      return {};
    },
    second: async () => {
      calls.push("second");
      return { card: { label: "a" } };
    },
    third: async () => {
      calls.push("third");
      return {};
    },
  };
  const key = "card+b+constructor+b";
  let loads = 0;
  const entry = {
    variantGroups: groups,
    featureLoaders: {
      b: async () => {
        loads++;
        return ({ label }) => ({ label: label + "b" });
      },
    },
  };
  const { variantConfig, variantFeatures } = await planVariant(
    entry,
    key,
  ).load();
  assert.deepEqual(calls, ["first", "second"]);
  assert.equal(loads, 1);
  assert.equal(
    resolveVariant({ card: variantConfig }, variantFeatures, key).label,
    "abb",
  );
  await assert.rejects(
    planVariant(entry, "constructor").load(),
    /missing from variant groups/,
  );
});
