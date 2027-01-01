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

type Feature<T> = (variant: T) => T;
type Loaders<T> = Readonly<Record<string, () => Promise<T>>>;

export type VariantLoaders<T extends object> = {
  variantLoaders?: Loaders<T>;
  variantGroups?: Loaders<Readonly<Record<string, T>>>;
  featureLoaders?: Loaders<Feature<T>>;
};

/** Resolve imports without executing them. A literal key takes priority over composition. */
export function planVariant<T extends object>(
  entry: VariantLoaders<T>,
  key: string,
) {
  const exact = lookup(entry.variantLoaders, key);
  const { base, features } = exact
    ? { base: key, features: [] }
    : splitVariantKey(key);
  const direct = exact ?? lookup(entry.variantLoaders, base);
  const groups = direct ? [] : Object.values(entry.variantGroups ?? {});
  if (!direct && !groups.length) return undefined;

  async function loadBase(): Promise<T> {
    if (direct) return direct();
    for (const group of groups) {
      const variant = lookup(await group(), base);
      if (variant) return variant;
    }
    throw new Error('Variant "' + base + '" missing from variant groups.');
  }

  return {
    base,
    async load() {
      const [variantConfig, ...loaded] = await Promise.all([
        loadBase(),
        ...Array.from(new Set(features), async (feature) => {
          const load = lookup(entry.featureLoaders, feature);
          return load ? ([feature, await load()] as const) : undefined;
        }),
      ]);
      const entries = loaded.filter(
        (pair): pair is readonly [string, Feature<T>] => !!pair,
      );
      return {
        variantConfig,
        ...(entries.length
          ? { variantFeatures: Object.fromEntries(entries) }
          : {}),
      };
    },
  };
}
