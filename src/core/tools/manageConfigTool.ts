import type { GlobalSettings, McpServer } from "@roo-code/types"

import { Task } from "../task/Task"
import { formatResponse } from "../prompts/responses"
import { BaseTool, ToolCallbacks } from "./BaseTool"
import type { ToolUse } from "../../shared/tools"
import { safeWriteJson } from "../../utils/safeWriteJson"
import { getProjectRooDirectoryForCwd } from "../../services/roo-config"

import * as fs from "fs/promises"
import * as path from "path"

/**
 * Settings `manage_config` is allowed to read and write.
 *
 * Deliberately excludes:
 * - every credential field (`apiKey`, `anthropicHeaders`, tokens, …) - those live
 *   in provider profiles and are never reachable here;
 * - `autoApprovalEnabled` and every `alwaysAllow*` key, including
 *   `alwaysAllowConfigChanges` - the model must not be able to widen its own
 *   permissions or make its approval gate permanent.
 */
export const SETTING_SAFELIST = [
	"autoCondenseContext",
	"autoCondenseContextPercent",
	"commandExecutionTimeout",
	"diagnosticsEnabled",
	"enableSubfolderRules",
	"includeCurrentTime",
	"includeDiagnosticMessages",
	"includeTaskHistoryInEnhance",
	"maxDiagnosticMessages",
	"maxOpenTabsContext",
	"maxWorkspaceFiles",
	"mcpEnabled",
	"preventCompletionWithOpenTodos",
	"requestDelaySeconds",
	"showRooIgnoredFiles",
	"soundEnabled",
	"soundVolume",
	"terminalOutputPreviewSize",
	"ttsEnabled",
	"ttsSpeed",
	"writeDelayMs",
] as const satisfies ReadonlyArray<keyof GlobalSettings>

export type SafelistedSetting = (typeof SETTING_SAFELIST)[number]

/** Substrings that mark a key or env var as credential-bearing. */
const CREDENTIAL_PATTERNS = ["key", "token", "secret", "password", "passwd", "credential", "auth", "bearer", "cookie"]

function looksLikeCredential(name: string): boolean {
	const lowered = name.toLowerCase()
	return CREDENTIAL_PATTERNS.some((pattern) => lowered.includes(pattern))
}

const MUTATING_ACTIONS = new Set(["mcp.add", "mcp.update", "mcp.remove", "mcp.restart", "skill.create", "setting.set"])

/** The provider instance a task holds a weak reference to. */
type ProviderLike = NonNullable<ReturnType<Task["providerRef"]["deref"]>>
type McpHubLike = NonNullable<ReturnType<ProviderLike["getMcpHub"]>>
type SkillsManagerLike = NonNullable<ReturnType<ProviderLike["getSkillsManager"]>>

export interface ManageConfigParams {
	action: string
	server_name?: string | null
	server_config?: string | null
	scope?: string | null
	skill_name?: string | null
	skill_description?: string | null
	skill_modes?: string | null
	setting_key?: string | null
	setting_value?: string | null
}

/** Trim a nullable native arg down to a defined, non-empty string. */
function str(value: string | null | undefined): string | undefined {
	const trimmed = typeof value === "string" ? value.trim() : ""
	return trimmed.length > 0 ? trimmed : undefined
}

/** Project MCP servers only differ from global ones by which file they live in. */
function resolveScope(scope: string | null | undefined): "global" | "project" {
	return str(scope) === "project" ? "project" : "global"
}

function projectServerSummary(server: McpServer) {
	return {
		name: server.name,
		source: server.source ?? "global",
		status: server.status,
		disabled: !!server.disabled,
		tools: server.tools?.length ?? 0,
		resources: (server.resources?.length ?? 0) + (server.resourceTemplates?.length ?? 0),
		error: server.error || undefined,
	}
}

export class ManageConfigTool extends BaseTool<"manage_config"> {
	readonly name = "manage_config" as const

	private validateActionParams(action: string, params: ManageConfigParams): string | null {
		const serverName = str(params.server_name)
		const rawConfig = str(params.server_config)
		const skillName = str(params.skill_name)
		const skillDescription = str(params.skill_description)
		const settingKey = str(params.setting_key)
		const settingValue = str(params.setting_value)

		switch (action) {
			case "mcp.add":
			case "mcp.update": {
				if (!serverName) {
					return `${action} requires server_name.`
				}
				if (!rawConfig) {
					return `${action} requires server_config (a JSON object as a string).`
				}
				return null
			}
			case "mcp.remove":
				if (!serverName) {
					return "mcp.remove requires server_name."
				}
				return null
			case "mcp.diagnose":
				if (!serverName) {
					return "mcp.diagnose requires server_name."
				}
				return null
			case "skill.create": {
				if (!skillName) {
					return "skill.create requires skill_name."
				}
				if (!skillDescription) {
					return "skill.create requires skill_description."
				}
				return null
			}
			case "setting.set": {
				if (!settingKey) {
					return "setting.set requires setting_key."
				}
				if (settingValue === undefined) {
					return "setting.set requires setting_value (JSON-encoded)."
				}
				return null
			}
			case "mcp.list":
			case "mcp.restart":
			case "skill.list":
			case "setting.get":
				return null
			default:
				return `Unknown action "${action}". Valid actions: mcp.list, mcp.add, mcp.update, mcp.remove, mcp.restart, mcp.diagnose, skill.list, skill.create, setting.get, setting.set.`
		}
	}

	async execute(params: ManageConfigParams, task: Task, callbacks: ToolCallbacks): Promise<void> {
		const { askApproval, handleError, pushToolResult } = callbacks
		const normalizedParams: ManageConfigParams = {
			action: params.action,
			server_name: params.server_name ?? null,
			server_config: params.server_config ?? null,
			scope: params.scope ?? null,
			skill_name: params.skill_name ?? null,
			skill_description: params.skill_description ?? null,
			skill_modes: params.skill_modes ?? null,
			setting_key: params.setting_key ?? null,
			setting_value: params.setting_value ?? null,
		}
		const action = str(normalizedParams.action)

		try {
			if (!action) {
				task.consecutiveMistakeCount++
				task.recordToolError("manage_config")
				task.didToolFailInCurrentTurn = true
				pushToolResult(await task.sayAndCreateMissingParamError("manage_config", "action"))
				return
			}

			const validationError = this.validateActionParams(action, normalizedParams)
			if (validationError) {
				task.consecutiveMistakeCount++
				task.recordToolError("manage_config")
				task.didToolFailInCurrentTurn = true
				pushToolResult(formatResponse.toolError(validationError))
				return
			}

			task.consecutiveMistakeCount = 0

			const provider = task.providerRef.deref()

			if (!provider) {
				task.recordToolError("manage_config")
				task.didToolFailInCurrentTurn = true
				pushToolResult(formatResponse.toolError("Configuration is not available right now."))
				return
			}

			// Every action goes through the same approval gate. Auto-approval only
			// happens when the user has enabled "Configuration changes".
			const approvalMessage = JSON.stringify({
				tool: "manageConfig",
				action,
				content: this.describe(normalizedParams),
				isMutating: MUTATING_ACTIONS.has(action),
			})

			if (!(await askApproval("tool", approvalMessage))) {
				return
			}

			const result = await this.run(action, normalizedParams, task, provider)
			pushToolResult(result)
		} catch (error) {
			task.recordToolError("manage_config")
			task.didToolFailInCurrentTurn = true
			await handleError("managing configuration", error as Error)
		} finally {
			this.resetPartialState()
		}
	}

	/** One-line human summary shown in the approval prompt. */
	private describe(params: ManageConfigParams): string {
		const action = str(params.action) ?? "(no action)"
		const scope = resolveScope(params.scope)

		switch (action) {
			case "mcp.list":
				return "List configured MCP servers"
			case "mcp.add":
				return `Add ${scope} MCP server "${str(params.server_name) ?? "?"}"`
			case "mcp.update":
				return `Update ${scope} MCP server "${str(params.server_name) ?? "?"}"`
			case "mcp.remove":
				return `Remove ${scope} MCP server "${str(params.server_name) ?? "?"}"`
			case "mcp.restart":
				return str(params.server_name)
					? `Restart MCP server "${str(params.server_name)}"`
					: "Restart all MCP servers"
			case "mcp.diagnose":
				return `Diagnose MCP server "${str(params.server_name) ?? "?"}"`
			case "skill.list":
				return "List installed skills"
			case "skill.create":
				return `Create ${scope} skill "${str(params.skill_name) ?? "?"}"`
			case "setting.get":
				return str(params.setting_key) ? `Read setting "${str(params.setting_key)}"` : "List settable settings"
			case "setting.set":
				return `Set "${str(params.setting_key) ?? "?"}" to ${str(params.setting_value) ?? "?"}`
			default:
				return action
		}
	}

	private async run(action: string, params: ManageConfigParams, task: Task, provider: ProviderLike): Promise<string> {
		switch (action) {
			case "mcp.list":
				return this.mcpList(provider)
			case "mcp.add":
			case "mcp.update":
				return this.mcpWrite(action, params, provider, task.cwd)
			case "mcp.remove":
				return this.mcpRemove(params, provider)
			case "mcp.restart":
				return this.mcpRestart(params, provider)
			case "mcp.diagnose":
				return this.mcpDiagnose(params, provider)
			case "skill.list":
				return this.skillList(provider)
			case "skill.create":
				return this.skillCreate(params, provider)
			case "setting.get":
				return this.settingGet(params, provider)
			case "setting.set":
				return this.settingSet(params, provider)
			default:
				task.recordToolError("manage_config")
				return formatResponse.toolError(
					`Unknown action "${action}". Valid actions: mcp.list, mcp.add, mcp.update, mcp.remove, mcp.restart, mcp.diagnose, skill.list, skill.create, setting.get, setting.set.`,
				)
		}
	}

	// -- MCP ----------------------------------------------------------------

	private getMcpHub(provider: ProviderLike): McpHubLike {
		const mcpHub = provider.getMcpHub()

		if (!mcpHub) {
			throw new Error("MCP is not enabled. Turn on MCP support in settings first.")
		}

		return mcpHub
	}

	private async mcpList(provider: ProviderLike): Promise<string> {
		const mcpHub = this.getMcpHub(provider)
		const servers = mcpHub.getAllServers().map(projectServerSummary)

		return JSON.stringify({ servers }, null, 2)
	}

	/** Resolve the settings file an MCP write should target. */
	private async mcpConfigPath(mcpHub: McpHubLike, scope: "global" | "project", cwd: string): Promise<string> {
		// `McpHub.getProjectMcpPath()` is private and returns null when the file is
		// absent, so compute the path here - `mcp.add` has to be able to create it.
		return scope === "project"
			? path.join(getProjectRooDirectoryForCwd(cwd), "mcp.json")
			: await mcpHub.getMcpSettingsFilePath()
	}

	private async readMcpConfig(configPath: string): Promise<{ mcpServers: Record<string, unknown> }> {
		try {
			const content = await fs.readFile(configPath, "utf-8")
			const parsed = JSON.parse(content)

			if (!parsed || typeof parsed !== "object") {
				return { mcpServers: {} }
			}

			if (!parsed.mcpServers || typeof parsed.mcpServers !== "object") {
				parsed.mcpServers = {}
			}

			return parsed
		} catch {
			return { mcpServers: {} }
		}
	}

	private async mcpWrite(
		action: string,
		params: ManageConfigParams,
		provider: ProviderLike,
		cwd: string,
	): Promise<string> {
		const mcpHub = this.getMcpHub(provider)
		const serverName = str(params.server_name)
		const rawConfig = str(params.server_config)
		const scope = resolveScope(params.scope)

		if (!serverName) {
			return formatResponse.toolError(`${action} requires server_name.`)
		}

		if (!rawConfig) {
			return formatResponse.toolError(`${action} requires server_config (a JSON object as a string).`)
		}

		let serverConfig: Record<string, unknown>

		try {
			const parsed = JSON.parse(rawConfig)

			if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
				throw new Error("server_config must be a JSON object")
			}

			serverConfig = parsed as Record<string, unknown>
		} catch (error) {
			return formatResponse.toolError(
				`server_config is not valid JSON: ${error instanceof Error ? error.message : String(error)}`,
			)
		}

		// Refuse credential-shaped env values. The model must not be able to
		// invent, guess or copy a secret into a server config.
		const env = serverConfig.env

		if (env && typeof env === "object" && !Array.isArray(env)) {
			const offending = Object.entries(env as Record<string, unknown>)
				.filter(([key, value]) => looksLikeCredential(key) && typeof value === "string" && value.length > 0)
				.map(([key]) => key)

			if (offending.length > 0) {
				return formatResponse.toolError(
					`Refusing to write credential values for env ${offending.join(", ")}. Ask the user to add the secret themselves in the MCP settings file, or reference an existing environment variable instead of a literal value.`,
				)
			}
		}

		const configPath = await this.mcpConfigPath(mcpHub, scope, cwd)
		const config = await this.readMcpConfig(configPath)
		const exists = Object.prototype.hasOwnProperty.call(config.mcpServers, serverName)

		if (action === "mcp.add" && exists) {
			return formatResponse.toolError(
				`MCP server "${serverName}" already exists in ${scope} config. Use mcp.update to change it.`,
			)
		}

		if (action === "mcp.update" && !exists) {
			return formatResponse.toolError(
				`MCP server "${serverName}" is not in the ${scope} config. Use mcp.add to create it.`,
			)
		}

		config.mcpServers[serverName] = serverConfig
		await safeWriteJson(configPath, config)

		// Restart rather than waiting on the file watcher so the result below is
		// the real post-write state.
		let restartError: string | undefined

		try {
			await mcpHub.restartConnection(serverName, scope)
		} catch (error) {
			restartError = error instanceof Error ? error.message : String(error)
		}

		const server = mcpHub.getAllServers().find((candidate) => candidate.name === serverName)

		return JSON.stringify(
			{
				action,
				server: serverName,
				scope,
				configPath,
				written: true,
				restartError,
				status: server ? projectServerSummary(server) : "not reported by MCP hub",
				next: server?.status === "connected" ? undefined : "Run mcp.diagnose to read the failure detail.",
			},
			null,
			2,
		)
	}

	private async mcpRemove(params: ManageConfigParams, provider: ProviderLike): Promise<string> {
		const mcpHub = this.getMcpHub(provider)
		const serverName = str(params.server_name)

		if (!serverName) {
			return formatResponse.toolError("mcp.remove requires server_name.")
		}

		await mcpHub.deleteServer(serverName, resolveScope(params.scope))

		return JSON.stringify({ action: "mcp.remove", server: serverName, removed: true }, null, 2)
	}

	private async mcpRestart(params: ManageConfigParams, provider: ProviderLike): Promise<string> {
		const mcpHub = this.getMcpHub(provider)
		const serverName = str(params.server_name)

		if (serverName) {
			await mcpHub.restartConnection(serverName, resolveScope(params.scope))
		} else {
			await mcpHub.refreshAllConnections()
		}

		const servers = mcpHub
			.getAllServers()
			.filter((server) => !serverName || server.name === serverName)
			.map(projectServerSummary)

		return JSON.stringify({ action: "mcp.restart", servers }, null, 2)
	}

	private async mcpDiagnose(params: ManageConfigParams, provider: ProviderLike): Promise<string> {
		const mcpHub = this.getMcpHub(provider)
		const serverName = str(params.server_name)

		if (!serverName) {
			return formatResponse.toolError("mcp.diagnose requires server_name.")
		}

		const server = mcpHub.getAllServers().find((candidate) => candidate.name === serverName)

		if (!server) {
			const known = mcpHub.getAllServers().map((candidate) => candidate.name)
			return formatResponse.toolError(
				`No MCP server named "${serverName}". Configured servers: ${known.join(", ") || "(none)"}.`,
			)
		}

		return JSON.stringify(
			{
				action: "mcp.diagnose",
				...projectServerSummary(server),
				config: server.config,
				errorHistory: server.errorHistory ?? [],
				projectPath: server.projectPath,
			},
			null,
			2,
		)
	}

	// -- Skills -------------------------------------------------------------

	private getSkillsManager(provider: ProviderLike): SkillsManagerLike {
		const skillsManager = provider.getSkillsManager()

		if (!skillsManager) {
			throw new Error("Skills are not available right now.")
		}

		return skillsManager
	}

	private async skillList(provider: ProviderLike): Promise<string> {
		const skillsManager = this.getSkillsManager(provider)

		const skills = skillsManager.getAllSkills().map((skill) => ({
			name: skill.name,
			description: skill.description,
			source: skill.source,
			modes: skill.modeSlugs ?? (skill.mode ? [skill.mode] : undefined),
			path: skill.path,
		}))

		return JSON.stringify({ skills }, null, 2)
	}

	private async skillCreate(params: ManageConfigParams, provider: ProviderLike): Promise<string> {
		const skillsManager = this.getSkillsManager(provider)
		const name = str(params.skill_name)
		const description = str(params.skill_description)

		if (!name) {
			return formatResponse.toolError("skill.create requires skill_name.")
		}

		if (!description) {
			return formatResponse.toolError("skill.create requires skill_description.")
		}

		const modeSlugs = str(params.skill_modes)
			?.split(",")
			.map((slug) => slug.trim())
			.filter((slug) => slug.length > 0)

		const skillPath = await skillsManager.createSkill(
			name,
			resolveScope(params.scope),
			description,
			modeSlugs && modeSlugs.length > 0 ? modeSlugs : undefined,
		)

		return JSON.stringify(
			{
				action: "skill.create",
				skill: name,
				path: skillPath,
				created: true,
				next: `The skill body is a template. Use write_to_file or edit on ${path.basename(skillPath)} to fill in the actual instructions.`,
			},
			null,
			2,
		)
	}

	// -- Settings -----------------------------------------------------------

	private isSafelisted(key: string): key is SafelistedSetting {
		return (SETTING_SAFELIST as ReadonlyArray<string>).includes(key)
	}

	private refuseSetting(key: string): string {
		const reason = looksLikeCredential(key)
			? `"${key}" looks like a credential and is never readable or writable through this tool.`
			: `"${key}" is not a settable setting.`

		return formatResponse.toolError(`${reason}\n\nSettable keys: ${SETTING_SAFELIST.join(", ")}.`)
	}

	private async settingGet(params: ManageConfigParams, provider: ProviderLike): Promise<string> {
		const key = str(params.setting_key)

		if (!key) {
			// `null` rather than `undefined` so JSON.stringify keeps unset keys - a bare
			// `setting.get` is how the model learns the full writable surface.
			const settings = Object.fromEntries(
				SETTING_SAFELIST.map((safeKey) => [safeKey, provider.getValue(safeKey) ?? null]),
			)

			return JSON.stringify({ action: "setting.get", settings }, null, 2)
		}

		if (!this.isSafelisted(key)) {
			return this.refuseSetting(key)
		}

		return JSON.stringify({ action: "setting.get", key, value: provider.getValue(key) ?? null }, null, 2)
	}

	private async settingSet(params: ManageConfigParams, provider: ProviderLike): Promise<string> {
		const key = str(params.setting_key)
		const rawValue = str(params.setting_value)

		if (!key) {
			return formatResponse.toolError("setting.set requires setting_key.")
		}

		if (!this.isSafelisted(key)) {
			return this.refuseSetting(key)
		}

		if (rawValue === undefined) {
			return formatResponse.toolError("setting.set requires setting_value (JSON-encoded).")
		}

		let value: unknown

		try {
			value = JSON.parse(rawValue)
		} catch {
			// A bare word like `true` is JSON; anything else is taken as a string.
			value = rawValue
		}

		const previous = provider.getValue(key)

		if (previous !== undefined && typeof previous !== typeof value) {
			return formatResponse.toolError(
				`"${key}" is a ${typeof previous}, but setting_value parsed as ${typeof value}. Send a JSON-encoded ${typeof previous}.`,
			)
		}

		await provider.setValue(key, value as never)
		await provider.postStateToWebview()

		return JSON.stringify({ action: "setting.set", key, previous, value, applied: true }, null, 2)
	}

	override async handlePartial(task: Task, block: ToolUse<"manage_config">): Promise<void> {
		const args = (block.nativeArgs ?? {}) as ManageConfigParams

		const partialMessage = JSON.stringify({
			tool: "manageConfig",
			action: str(args.action),
			content: str(args.action) ? this.describe(args) : undefined,
		})

		await task.ask("tool", partialMessage, block.partial).catch(() => {})
	}
}

export const manageConfigTool = new ManageConfigTool()
