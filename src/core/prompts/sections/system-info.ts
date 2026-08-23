import os from "os"
import osName from "os-name"

import type { McpHub } from "../../../services/mcp/McpHub"
import { getShell } from "../../../utils/shell"
import type { SystemPromptSettings } from "../types"

export function getSystemInfoSection(cwd: string): string {
	// Try to get detailed OS name, fall back to basic info if it fails
	let osInfo: string
	try {
		osInfo = osName()
	} catch (error) {
		// Fallback when os-name fails (e.g., PowerShell not available on Windows)
		const platform = os.platform()
		const release = os.release()
		osInfo = `${platform} ${release}`
	}

	let details = `====

SYSTEM INFORMATION

Operating System: ${osInfo}
Default Shell: ${getShell()}
Home Directory: ${os.homedir().toPosix()}
Current Workspace Directory: ${cwd.toPosix()}

The Current Workspace Directory is the active VS Code project directory, and is therefore the default directory for all tool operations. New terminals will be created in the current workspace directory, however if you change directories in a terminal it will then have a different working directory; changing directories in a terminal does not modify the workspace directory, because you do not have access to change the workspace directory. When the user initially gives you a task, a recursive list of all filepaths in the current workspace directory ('${cwd.toPosix()}') will be included in environment_details. This provides an overview of the project's file structure, offering key insights into the project from directory/file names (how developers conceptualize and organize their code) and file extensions (the language used). This can also guide decision-making on which files to explore further. If you need to further explore directories such as outside the current workspace directory, you can use the list_files tool. If you pass 'true' for the recursive parameter, it will list files recursively. Otherwise, it will list files at the top level, which is better suited for generic directories where you don't necessarily need the nested structure, like the Desktop.`

	return details
}

/**
 * Describe the model handling this request and what it can actually do here.
 *
 * Everything is read from live state — the resolved `ModelInfo`, the active API
 * profile and the MCP hub — so it cannot go stale as models change. Lines whose
 * data is unavailable are omitted rather than printed as "unknown", because a
 * missing line is honest whereas a wrong one changes how the model behaves.
 */
export function getModelCapabilitiesSection({
	modelId,
	settings,
	mcpHub,
}: {
	modelId?: string
	settings?: SystemPromptSettings
	mcpHub?: McpHub
}): string {
	const info = settings?.modelInfo

	if (!info && !modelId) {
		return ""
	}

	const lines: string[] = []

	if (modelId) {
		lines.push(
			settings?.providerName ? `Model: ${modelId} (provider: ${settings.providerName})` : `Model: ${modelId}`,
		)
	} else if (settings?.providerName) {
		lines.push(`Provider: ${settings.providerName}`)
	}

	if (info) {
		const window: string[] = [`Context window: ${info.contextWindow.toLocaleString("en-US")} tokens`]

		if (typeof info.maxTokens === "number" && info.maxTokens > 0) {
			window.push(`Max output: ${info.maxTokens.toLocaleString("en-US")} tokens`)
		}

		lines.push(window.join(" · "))

		lines.push(
			[
				`Images: ${info.supportsImages ? "supported" : "not supported"}`,
				`Prompt caching: ${info.supportsPromptCache ? "enabled" : "unavailable"}`,
			].join(" · "),
		)

		const reasoning: string[] = []

		if (info.supportsAdaptiveThinking) {
			reasoning.push("adaptive thinking")
		} else if (info.supportsReasoningBudget) {
			reasoning.push("configurable thinking budget")
		}

		if (Array.isArray(info.supportsReasoningEffort)) {
			reasoning.push(`effort levels ${info.supportsReasoningEffort.join("|")}`)
		} else if (info.supportsReasoningEffort) {
			reasoning.push("effort levels low|medium|high")
		}

		const currentEffort = settings?.reasoningEffort ?? info.reasoningEffort

		if (reasoning.length > 0) {
			lines.push(`Reasoning: ${reasoning.join(", ")}${currentEffort ? ` (current: ${currentEffort})` : ""}`)
		} else if (info.supportsReasoningBinary) {
			lines.push("Reasoning: on/off only")
		}

		if (info.supportsTemperature === false) {
			lines.push("Temperature: not adjustable on this model")
		}
	}

	// MCP servers the model can actually reach right now, not what is configured.
	const connected = mcpHub?.getServers().filter((server) => server.status === "connected" && !server.disabled)

	if (connected) {
		lines.push(
			connected.length > 0
				? `MCP servers connected: ${connected.length} (${connected.map((server) => server.name).join(", ")})`
				: "MCP servers connected: none",
		)
	}

	if (settings?.configChangesAutoApproved !== undefined) {
		lines.push(
			settings.configChangesAutoApproved
				? "Configuration changes: allowed without approval (manage_config applies changes immediately)"
				: "Configuration changes: each manage_config call requires the user's approval",
		)
	}

	if (lines.length === 0) {
		return ""
	}

	return `====

MODEL AND ENVIRONMENT CAPABILITIES

${lines.join("\n")}

Treat the above as the ground truth for this request. Do not attempt capabilities it does not list, and do not claim a limit it does not state.`
}
