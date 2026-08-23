import type { ModelInfo } from "@roo-code/types"

/**
 * Settings passed to system prompt generation functions
 */
export interface SystemPromptSettings {
	todoListEnabled: boolean
	useAgentRules: boolean
	/** When true, recursively discover and load .lightcoder/rules from subdirectories */
	enableSubfolderRules?: boolean
	newTaskRequireTodos: boolean
	/** When true, model should hide vendor/company identity in responses */
	isStealthModel?: boolean
	/** Live capability flags for the model handling this request. */
	modelInfo?: ModelInfo
	/** Provider id backing the current API profile (e.g. "anthropic", "ollama"). */
	providerName?: string
	/** The reasoning level currently configured for the active API profile. */
	reasoningEffort?: string
	/** True when `manage_config` may change configuration without asking. */
	configChangesAutoApproved?: boolean
}
