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
export type VariantResolutionOptions = {
    /** Set to false for registries where "+" always separates feature names. */
    preferExact?: boolean;
    onMissingFeature?: (key: string, feature: string) => void;
};
/** Resolve one variant without running a block router or traversing its children. */
export declare function resolveVariant<T extends object>(variants: Readonly<Record<string, T>>, variantFeatures: Readonly<Record<string, (variant: T) => T>> | undefined, key: string, options?: VariantResolutionOptions): T | undefined;
//# sourceMappingURL=variantKey.d.ts.map