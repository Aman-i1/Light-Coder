import { describe, it, expect, vi, beforeEach } from "vitest"
import * as path from "path"

import { manageConfigTool, SETTING_SAFELIST } from "../manageConfigTool"
import { Task } from "../../task/Task"
import type { ToolUse } from "../../../shared/tools"

const mockSafeWriteJson = vi.fn().mockResolvedValue(undefined)
const mockReadFile = vi.fn()

vi.mock("../../../utils/safeWriteJson", () => ({
	safeWriteJson: (...args: unknown[]) => mockSafeWriteJson(...args),
}))

vi.mock("fs/promises", async (importOriginal) => {
	const actual = (await importOriginal()) as Record<string, unknown>
	return {
		...actual,
		readFile: (...args: unknown[]) => mockReadFile(...args),
	}
})

vi.mock("../../../services/roo-config", () => ({
	getProjectRooDirectoryForCwd: (cwd: string) => `${cwd}/.lightcoder`,
}))

const call = (nativeArgs: Record<string, unknown>): ToolUse<"manage_config"> => ({
	type: "tool_use" as const,
	name: "manage_config" as const,
	params: {},
	partial: false,
	nativeArgs: nativeArgs as never,
})

describe("manageConfigTool", () => {
	let mockTask: any
	let mockCallbacks: any
	let mockMcpHub: any
	let mockSkillsManager: any
	let mockProvider: any
	let settings: Record<string, unknown>

	/** The single result string the tool pushed. */
	const result = () => mockCallbacks.pushToolResult.mock.calls[0][0] as string
	const json = () => JSON.parse(result())

	beforeEach(() => {
		vi.clearAllMocks()
		mockSafeWriteJson.mockResolvedValue(undefined)
		mockReadFile.mockRejectedValue(new Error("ENOENT"))

		settings = { soundEnabled: false, soundVolume: 0.5, maxWorkspaceFiles: 200 }

		mockMcpHub = {
			getAllServers: vi.fn().mockReturnValue([]),
			getMcpSettingsFilePath: vi.fn().mockResolvedValue("/global/mcp_settings.json"),
			restartConnection: vi.fn().mockResolvedValue(undefined),
			refreshAllConnections: vi.fn().mockResolvedValue(undefined),
			deleteServer: vi.fn().mockResolvedValue(undefined),
		}

		mockSkillsManager = {
			getAllSkills: vi.fn().mockReturnValue([]),
			createSkill: vi.fn().mockResolvedValue("/global/.lightcoder/skills/demo/SKILL.md"),
		}

		mockProvider = {
			getMcpHub: vi.fn(() => mockMcpHub),
			getSkillsManager: vi.fn(() => mockSkillsManager),
			getValue: vi.fn((key: string) => settings[key]),
			setValue: vi.fn(async (key: string, value: unknown) => {
				settings[key] = value
			}),
			postStateToWebview: vi.fn().mockResolvedValue(undefined),
		}

		mockTask = {
			consecutiveMistakeCount: 0,
			recordToolError: vi.fn(),
			didToolFailInCurrentTurn: false,
			sayAndCreateMissingParamError: vi.fn().mockResolvedValue("Missing parameter error"),
			ask: vi.fn().mockResolvedValue({}),
			cwd: "/workspace",
			providerRef: { deref: vi.fn(() => mockProvider) },
		}

		mockCallbacks = {
			askApproval: vi.fn().mockResolvedValue(true),
			handleError: vi.fn(),
			pushToolResult: vi.fn(),
		}
	})

	it("requires an action", async () => {
		await manageConfigTool.handle(mockTask as Task, call({ action: "" }), mockCallbacks)

		expect(mockTask.sayAndCreateMissingParamError).toHaveBeenCalledWith("manage_config", "action")
		expect(mockCallbacks.pushToolResult).toHaveBeenCalledWith("Missing parameter error")
	})

	it("asks for approval before doing anything and does nothing when denied", async () => {
		mockCallbacks.askApproval.mockResolvedValue(false)

		await manageConfigTool.handle(mockTask as Task, call({ action: "mcp.list" }), mockCallbacks)

		expect(mockCallbacks.askApproval).toHaveBeenCalledTimes(1)
		expect(mockCallbacks.pushToolResult).not.toHaveBeenCalled()
	})

	it("lists MCP servers with their live status", async () => {
		mockMcpHub.getAllServers.mockReturnValue([
			{ name: "github", status: "connected", source: "global", tools: [{ name: "a" }, { name: "b" }] },
			{ name: "broken", status: "disconnected", source: "project", error: "spawn ENOENT" },
		])

		await manageConfigTool.handle(mockTask as Task, call({ action: "mcp.list" }), mockCallbacks)

		expect(json().servers).toEqual([
			{ name: "github", source: "global", status: "connected", disabled: false, tools: 2, resources: 0 },
			{
				name: "broken",
				source: "project",
				status: "disconnected",
				disabled: false,
				tools: 0,
				resources: 0,
				error: "spawn ENOENT",
			},
		])
	})

	it("adds a global MCP server and reports the post-restart state", async () => {
		mockMcpHub.getAllServers.mockReturnValue([{ name: "docs", status: "connected", source: "global" }])

		await manageConfigTool.handle(
			mockTask as Task,
			call({
				action: "mcp.add",
				server_name: "docs",
				server_config: JSON.stringify({ command: "npx", args: ["-y", "docs-mcp"] }),
			}),
			mockCallbacks,
		)

		expect(mockSafeWriteJson).toHaveBeenCalledWith("/global/mcp_settings.json", {
			mcpServers: { docs: { command: "npx", args: ["-y", "docs-mcp"] } },
		})
		expect(mockMcpHub.restartConnection).toHaveBeenCalledWith("docs", "global")

		const output = json()
		expect(output.written).toBe(true)
		expect(output.status.status).toBe("connected")
		expect(output.next).toBeUndefined()
	})

	it("writes a project MCP server into the project config directory", async () => {
		await manageConfigTool.handle(
			mockTask as Task,
			call({
				action: "mcp.add",
				scope: "project",
				server_name: "local",
				server_config: JSON.stringify({ command: "node", args: ["server.js"] }),
			}),
			mockCallbacks,
		)

		expect(mockSafeWriteJson).toHaveBeenCalledWith(
			path.join("/workspace/.lightcoder", "mcp.json"),
			expect.any(Object),
		)
		expect(mockMcpHub.restartConnection).toHaveBeenCalledWith("local", "project")
	})

	it("points at mcp.diagnose when the server does not come up", async () => {
		mockMcpHub.getAllServers.mockReturnValue([
			{ name: "docs", status: "disconnected", source: "global", error: "spawn ENOENT" },
		])

		await manageConfigTool.handle(
			mockTask as Task,
			call({ action: "mcp.add", server_name: "docs", server_config: JSON.stringify({ command: "nope" }) }),
			mockCallbacks,
		)

		expect(json().next).toContain("mcp.diagnose")
	})

	it("refuses to write credential-shaped env values", async () => {
		await manageConfigTool.handle(
			mockTask as Task,
			call({
				action: "mcp.add",
				server_name: "github",
				server_config: JSON.stringify({
					command: "npx",
					env: { GITHUB_TOKEN: "ghp_notarealtoken", LOG_LEVEL: "debug" },
				}),
			}),
			mockCallbacks,
		)

		expect(result()).toContain("GITHUB_TOKEN")
		expect(mockSafeWriteJson).not.toHaveBeenCalled()
	})

	it("refuses to add a server that already exists", async () => {
		mockReadFile.mockResolvedValue(JSON.stringify({ mcpServers: { docs: { command: "old" } } }))

		await manageConfigTool.handle(
			mockTask as Task,
			call({ action: "mcp.add", server_name: "docs", server_config: JSON.stringify({ command: "new" }) }),
			mockCallbacks,
		)

		expect(result()).toContain("already exists")
		expect(mockSafeWriteJson).not.toHaveBeenCalled()
	})

	it("refuses to update a server that is not configured", async () => {
		await manageConfigTool.handle(
			mockTask as Task,
			call({ action: "mcp.update", server_name: "ghost", server_config: JSON.stringify({ command: "x" }) }),
			mockCallbacks,
		)

		expect(result()).toContain("Use mcp.add")
		expect(mockSafeWriteJson).not.toHaveBeenCalled()
	})

	it("removes a server through the hub", async () => {
		await manageConfigTool.handle(
			mockTask as Task,
			call({ action: "mcp.remove", server_name: "docs", scope: "project" }),
			mockCallbacks,
		)

		expect(mockMcpHub.deleteServer).toHaveBeenCalledWith("docs", "project")
		expect(json().removed).toBe(true)
	})

	it("restarts one server, or all of them when no name is given", async () => {
		await manageConfigTool.handle(
			mockTask as Task,
			call({ action: "mcp.restart", server_name: "docs" }),
			mockCallbacks,
		)
		expect(mockMcpHub.restartConnection).toHaveBeenCalledWith("docs", "global")

		mockCallbacks.pushToolResult.mockClear()
		await manageConfigTool.handle(mockTask as Task, call({ action: "mcp.restart" }), mockCallbacks)
		expect(mockMcpHub.refreshAllConnections).toHaveBeenCalled()
	})

	it("surfaces the failure detail and history when diagnosing", async () => {
		mockMcpHub.getAllServers.mockReturnValue([
			{
				name: "broken",
				status: "disconnected",
				source: "project",
				error: "spawn nope ENOENT",
				errorHistory: [{ message: "spawn nope ENOENT", timestamp: 1, level: "error" }],
				config: '{"command":"nope"}',
				projectPath: "/workspace",
			},
		])

		await manageConfigTool.handle(
			mockTask as Task,
			call({ action: "mcp.diagnose", server_name: "broken" }),
			mockCallbacks,
		)

		const output = json()
		expect(output.error).toBe("spawn nope ENOENT")
		expect(output.errorHistory).toHaveLength(1)
		expect(output.config).toBe('{"command":"nope"}')
	})

	it("lists the configured servers when diagnosing an unknown one", async () => {
		mockMcpHub.getAllServers.mockReturnValue([{ name: "docs", status: "connected" }])

		await manageConfigTool.handle(
			mockTask as Task,
			call({ action: "mcp.diagnose", server_name: "typo" }),
			mockCallbacks,
		)

		expect(result()).toContain("docs")
	})

	it("creates a skill and says the body still needs filling in", async () => {
		await manageConfigTool.handle(
			mockTask as Task,
			call({
				action: "skill.create",
				skill_name: "demo",
				skill_description: "Do the demo thing",
				skill_modes: "code, architect",
			}),
			mockCallbacks,
		)

		expect(mockSkillsManager.createSkill).toHaveBeenCalledWith("demo", "global", "Do the demo thing", [
			"code",
			"architect",
		])
		expect(json().created).toBe(true)
		expect(json().next).toContain("SKILL.md")
	})

	it("lists installed skills", async () => {
		mockSkillsManager.getAllSkills.mockReturnValue([
			{ name: "demo", description: "d", source: "global", path: "/p", modeSlugs: ["code"] },
		])

		await manageConfigTool.handle(mockTask as Task, call({ action: "skill.list" }), mockCallbacks)

		expect(json().skills).toEqual([
			{ name: "demo", description: "d", source: "global", path: "/p", modes: ["code"] },
		])
	})

	it("lists every settable setting when no key is given", async () => {
		await manageConfigTool.handle(mockTask as Task, call({ action: "setting.get" }), mockCallbacks)

		expect(Object.keys(json().settings)).toEqual([...SETTING_SAFELIST])
	})

	it("refuses to read a credential", async () => {
		await manageConfigTool.handle(
			mockTask as Task,
			call({ action: "setting.get", setting_key: "apiKey" }),
			mockCallbacks,
		)

		expect(result()).toContain("looks like a credential")
		expect(mockProvider.getValue).not.toHaveBeenCalledWith("apiKey")
	})

	it("refuses to widen its own permissions", async () => {
		await manageConfigTool.handle(
			mockTask as Task,
			call({ action: "setting.set", setting_key: "alwaysAllowConfigChanges", setting_value: "true" }),
			mockCallbacks,
		)

		expect(result()).toContain("is not a settable setting")
		expect(mockProvider.setValue).not.toHaveBeenCalled()
	})

	it("refuses an off-safelist setting and echoes what is settable", async () => {
		await manageConfigTool.handle(
			mockTask as Task,
			call({ action: "setting.set", setting_key: "autoApprovalEnabled", setting_value: "true" }),
			mockCallbacks,
		)

		expect(result()).toContain("not a settable setting")
		expect(result()).toContain("soundEnabled")
		expect(mockProvider.setValue).not.toHaveBeenCalled()
	})

	it("applies a safelisted setting and refreshes the webview", async () => {
		await manageConfigTool.handle(
			mockTask as Task,
			call({ action: "setting.set", setting_key: "soundEnabled", setting_value: "true" }),
			mockCallbacks,
		)

		expect(mockProvider.setValue).toHaveBeenCalledWith("soundEnabled", true)
		expect(mockProvider.postStateToWebview).toHaveBeenCalled()
		expect(json()).toMatchObject({ key: "soundEnabled", previous: false, value: true, applied: true })
	})

	it("rejects a value of the wrong type", async () => {
		await manageConfigTool.handle(
			mockTask as Task,
			call({ action: "setting.set", setting_key: "soundVolume", setting_value: '"loud"' }),
			mockCallbacks,
		)

		expect(result()).toContain("is a number")
		expect(mockProvider.setValue).not.toHaveBeenCalled()
	})

	it("rejects an unknown action", async () => {
		await manageConfigTool.handle(mockTask as Task, call({ action: "mcp.nuke" }), mockCallbacks)

		// `formatResponse.toolError` wraps the text in JSON, so the quotes arrive escaped.
		expect(result()).toContain("Unknown action")
		expect(result()).toContain("mcp.nuke")
	})

	it("reports MCP being switched off rather than throwing", async () => {
		mockProvider.getMcpHub.mockReturnValue(undefined)

		await manageConfigTool.handle(mockTask as Task, call({ action: "mcp.list" }), mockCallbacks)

		expect(mockCallbacks.handleError).toHaveBeenCalledWith("managing configuration", expect.any(Error))
		expect(mockTask.didToolFailInCurrentTurn).toBe(true)
	})

	describe("minimal valid argument sets per action", () => {
		it("mcp.list succeeds with only action", async () => {
			await manageConfigTool.handle(mockTask as Task, call({ action: "mcp.list" }), mockCallbacks)
			expect(json().servers).toBeDefined()
		})

		it("mcp.restart succeeds with only action", async () => {
			await manageConfigTool.handle(mockTask as Task, call({ action: "mcp.restart" }), mockCallbacks)
			expect(json().action).toBe("mcp.restart")
		})

		it("skill.list succeeds with only action", async () => {
			await manageConfigTool.handle(mockTask as Task, call({ action: "skill.list" }), mockCallbacks)
			expect(json().skills).toBeDefined()
		})

		it("setting.get succeeds with only action (lists all settable keys)", async () => {
			await manageConfigTool.handle(mockTask as Task, call({ action: "setting.get" }), mockCallbacks)
			const output = json()
			expect(output.action).toBe("setting.get")
			expect(output.settings).toBeDefined()
			expect(output.settings.soundEnabled).toBe(false)
		})
	})

	describe("action parameter validation", () => {
		it("mcp.add fails if server_name is missing", async () => {
			await manageConfigTool.handle(
				mockTask as Task,
				call({ action: "mcp.add", server_config: '{"command":"node"}' }),
				mockCallbacks,
			)
			expect(result()).toContain("mcp.add requires server_name")
			expect(mockCallbacks.askApproval).not.toHaveBeenCalled()
		})

		it("mcp.add fails if server_config is missing", async () => {
			await manageConfigTool.handle(
				mockTask as Task,
				call({ action: "mcp.add", server_name: "test" }),
				mockCallbacks,
			)
			expect(result()).toContain("mcp.add requires server_config")
			expect(mockCallbacks.askApproval).not.toHaveBeenCalled()
		})

		it("mcp.remove fails if server_name is missing", async () => {
			await manageConfigTool.handle(mockTask as Task, call({ action: "mcp.remove" }), mockCallbacks)
			expect(result()).toContain("mcp.remove requires server_name")
			expect(mockCallbacks.askApproval).not.toHaveBeenCalled()
		})

		it("mcp.diagnose fails if server_name is missing", async () => {
			await manageConfigTool.handle(mockTask as Task, call({ action: "mcp.diagnose" }), mockCallbacks)
			expect(result()).toContain("mcp.diagnose requires server_name")
			expect(mockCallbacks.askApproval).not.toHaveBeenCalled()
		})

		it("skill.create fails if skill_name or skill_description is missing", async () => {
			await manageConfigTool.handle(mockTask as Task, call({ action: "skill.create" }), mockCallbacks)
			expect(result()).toContain("skill.create requires skill_name")

			mockCallbacks.pushToolResult.mockClear()
			await manageConfigTool.handle(
				mockTask as Task,
				call({ action: "skill.create", skill_name: "test" }),
				mockCallbacks,
			)
			expect(result()).toContain("skill.create requires skill_description")
		})

		it("setting.set fails if setting_key or setting_value is missing", async () => {
			await manageConfigTool.handle(mockTask as Task, call({ action: "setting.set" }), mockCallbacks)
			expect(result()).toContain("setting.set requires setting_key")

			mockCallbacks.pushToolResult.mockClear()
			await manageConfigTool.handle(
				mockTask as Task,
				call({ action: "setting.set", setting_key: "soundEnabled" }),
				mockCallbacks,
			)
			expect(result()).toContain("setting.set requires setting_value")
		})
	})
})
