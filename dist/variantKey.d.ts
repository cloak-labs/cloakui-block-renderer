/**
 * A variants router may append content features to the variant it picks:
 * `base+feature+feature`. Each feature adds an optional part (eg. a carousel or
 * lightbox) to the base variant only for blocks whose content uses it.
 */
export declare const VARIANT_FEATURE_SEPARATOR = "+";
export declare function splitVariantKey(key: string): {
    base: string;
    features: string[];
};
export declare function joinVariantKey(base: string, features: Iterable<string>): string;
//# sourceMappingURL=variantKey.d.ts.map