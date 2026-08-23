import { useMemo } from "react"

import { type ModelInfo, reasoningEfforts, reasoningEffortSettingValues } from "@roo-code/types"

/**
 * A selectable reasoning level. "disable" turns reasoning off entirely, while
 * "none" is a real reasoning level that the request builders still send.
 */
export type ReasoningEffortOption = (typeof reasoningEffortSettingValues)[number]

export interface ReasoningEffortOptions {
	/** True when the model exposes discrete effort levels (rather than a thinking budget). */
	isSupported: boolean
	/** The exact levels to offer, in display order. */
	availableOptions: ReadonlyArray<ReasoningEffortOption>
	/** What the model falls back to when nothing is stored. */
	defaultReasoningEffort: ReasoningEffortOption
	/** The stored level, or the default when unset. */
	currentReasoningEffort: ReasoningEffortOption
}

/**
 * Derive the reasoning-effort choices for a model.
 *
 * Shared by the Settings panel (ThinkingBudget) and the chat input toolbar
 * (EffortSelector) so the two surfaces can never disagree about which levels a
 * model supports or which one is currently active.
 */
export function useReasoningEffortOptions(
	modelInfo: ModelInfo | undefined,
	storedReasoningEffort: ReasoningEffortOption | undefined,
): ReasoningEffortOptions {
	return useMemo(() => {
		const isSupported = !!modelInfo && !!modelInfo.supportsReasoningEffort

		// Build available reasoning efforts list from capability.
		const supports = modelInfo?.supportsReasoningEffort
		const baseAvailableOptions: ReadonlyArray<ReasoningEffortOption> = Array.isArray(supports)
			? (supports as ReadonlyArray<ReasoningEffortOption>)
			: (reasoningEfforts as ReadonlyArray<ReasoningEffortOption>)

		// "disable" turns off reasoning entirely; "none" is a valid reasoning level.
		// Both display as "None" in the UI but behave differently.
		// Add "disable" only when reasoning is optional AND the model didn't give an
		// explicit array - when it did, respect those exact values.
		const shouldAutoAddDisable =
			!modelInfo?.requiredReasoningEffort && supports === true && !baseAvailableOptions.includes("disable")
		const availableOptions: ReadonlyArray<ReasoningEffortOption> = shouldAutoAddDisable
			? ["disable", ...baseAvailableOptions]
			: baseAvailableOptions

		// Default reasoning effort - use the model's own default when it has one.
		const modelDefaultReasoningEffort = modelInfo?.reasoningEffort as ReasoningEffortOption | undefined
		const defaultReasoningEffort: ReasoningEffortOption = modelInfo?.requiredReasoningEffort
			? modelDefaultReasoningEffort || "medium"
			: "disable"

		return {
			isSupported,
			availableOptions,
			defaultReasoningEffort,
			currentReasoningEffort: storedReasoningEffort || defaultReasoningEffort,
		}
	}, [modelInfo, storedReasoningEffort])
}

/**
 * The two fields a reasoning-level change must write. "disable" is the only
 * value that turns reasoning off; every other level enables it.
 */
export function reasoningEffortFields(value: ReasoningEffortOption): {
	enableReasoningEffort: boolean
	reasoningEffort: ReasoningEffortOption
} {
	return value === "disable"
		? { enableReasoningEffort: false, reasoningEffort: "disable" }
		: { enableReasoningEffort: true, reasoningEffort: value }
}

/** i18n key for a level's label. "disable" and "none" both display as "None". */
export function reasoningEffortLabelKey(value: ReasoningEffortOption): string {
	return value === "none" || value === "disable"
		? "settings:providers.reasoningEffort.none"
		: `settings:providers.reasoningEffort.${value}`
}
