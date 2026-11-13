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
