/**
 * A variants router may append content features to the variant it picks:
 * `base+feature+feature`. Each feature adds an optional part (eg. a carousel or
 * lightbox) to the base variant only for blocks whose content uses it.
 */
export const VARIANT_FEATURE_SEPARATOR = "+";
export function splitVariantKey(key) {
    const [base = "", ...features] = key.split(VARIANT_FEATURE_SEPARATOR);
    return { base, features };
}
export function joinVariantKey(base, features) {
    return [base, ...features].join(VARIANT_FEATURE_SEPARATOR);
}
// A merged registry may reuse a base but replace, add or remove a feature.
const compositions = new WeakMap();
function lookup(table, key) {
    return table && Object.prototype.hasOwnProperty.call(table, key)
        ? table[key]
        : undefined;
}
/** Resolve one variant without running a block router or traversing its children. */
export function resolveVariant(variants, variantFeatures, key, options = {}) {
    if (options.preferExact !== false) {
        const exact = lookup(variants, key);
        if (exact)
            return exact;
    }
    const { base, features } = splitVariantKey(key);
    const initial = lookup(variants, base);
    if (!initial || !features.length)
        return initial;
    const transforms = [];
    for (const name of features) {
        const transform = lookup(variantFeatures, name);
        if (transform)
            transforms.push(transform);
        else
            options.onMissingFeature?.(key, name);
    }
    if (!transforms.length)
        return initial;
    let cache = compositions.get(initial);
    if (!cache)
        compositions.set(initial, (cache = new Map()));
    const cached = cache.get(key);
    if (cached &&
        cached.transforms.length === transforms.length &&
        cached.transforms.every((fn, i) => fn === transforms[i]))
        return cached.value;
    const value = transforms.reduce((variant, apply) => apply(variant), initial);
    cache.set(key, { transforms, value });
    return value;
}
/** Resolve imports without executing them. A literal key takes priority over composition. */
export function planVariant(entry, key) {
    const exact = lookup(entry.variantLoaders, key);
    const { base, features } = exact
        ? { base: key, features: [] }
        : splitVariantKey(key);
    const direct = exact ?? lookup(entry.variantLoaders, base);
    const groups = direct ? [] : Object.values(entry.variantGroups ?? {});
    if (!direct && !groups.length)
        return undefined;
    async function loadBase() {
        if (direct)
            return direct();
        for (const group of groups) {
            const variant = lookup(await group(), base);
            if (variant)
                return variant;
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
                    return load ? [feature, await load()] : undefined;
                }),
            ]);
            const entries = loaded.filter((pair) => !!pair);
            return {
                variantConfig,
                ...(entries.length
                    ? { variantFeatures: Object.fromEntries(entries) }
                    : {}),
            };
        },
    };
}
