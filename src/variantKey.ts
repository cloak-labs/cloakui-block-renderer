/**
 * A variants router may append content features to the variant it picks:
 * `base+feature+feature`. Each feature adds an optional part (eg. a carousel or
 * lightbox) to the base variant only for blocks whose content uses it.
 */
export const VARIANT_FEATURE_SEPARATOR = "+";

export function splitVariantKey(key: string): {
  base: string;
  features: string[];
} {
  const [base = "", ...features] = key.split(VARIANT_FEATURE_SEPARATOR);
  return { base, features };
}

export function joinVariantKey(base: string, features: Iterable<string>) {
  return [base, ...features].join(VARIANT_FEATURE_SEPARATOR);
}

export type VariantResolutionOptions = {
  /** Set to false for registries where "+" always separates feature names. */
  preferExact?: boolean;
  onMissingFeature?: (key: string, feature: string) => void;
};

type Composition = { transforms: readonly object[]; value: object };

// A merged registry may reuse a base but replace, add or remove a feature.
const compositions = new WeakMap<object, Map<string, Composition>>();

function lookup<T>(
  table: Readonly<Record<string, T>> | undefined,
  key: string,
) {
  return table && Object.prototype.hasOwnProperty.call(table, key)
    ? table[key]
    : undefined;
}

/** Resolve one variant without running a block router or traversing its children. */
export function resolveVariant<T extends object>(
  variants: Readonly<Record<string, T>>,
  variantFeatures: Readonly<Record<string, (variant: T) => T>> | undefined,
  key: string,
  options: VariantResolutionOptions = {},
): T | undefined {
  if (options.preferExact !== false) {
    const exact = lookup(variants, key);
    if (exact) return exact;
  }
  const { base, features } = splitVariantKey(key);
  const initial = lookup(variants, base);
  if (!initial || !features.length) return initial;

  const transforms: Array<(variant: T) => T> = [];
  for (const name of features) {
    const transform = lookup(variantFeatures, name);
    if (transform) transforms.push(transform);
    else options.onMissingFeature?.(key, name);
  }
  if (!transforms.length) return initial;

  let cache = compositions.get(initial);
  if (!cache) compositions.set(initial, (cache = new Map()));
  const cached = cache.get(key);
  if (
    cached &&
    cached.transforms.length === transforms.length &&
    cached.transforms.every((fn, i) => fn === transforms[i])
  )
    return cached.value as T;

  const value = transforms.reduce((variant, apply) => apply(variant), initial);
  cache.set(key, { transforms, value });
  return value;
}
