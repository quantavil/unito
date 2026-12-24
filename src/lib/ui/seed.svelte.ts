/** The last fast-path conversion typed into the smart bar. The unit grid follows it. */
export const seed = $state<{
	current: { categoryId: string; unitId: string; value: number } | null;
}>({ current: null });

/** Bumped after live rates land in the registry, which is not itself reactive. */
export const rates = $state({ version: 0 });
