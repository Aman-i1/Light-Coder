import type { ExtensionState } from "@roo-code/types"

import { checkAutoApproval, type AutoApprovalState, type AutoApprovalStateOptions } from "../index"

type State = Pick<ExtensionState, AutoApprovalState | AutoApprovalStateOptions>

const baseState = (overrides: Partial<State> = {}): State =>
	({
		autoApprovalEnabled: true,
		alwaysAllowReadOnly: false,
		alwaysAllowReadOnlyOutsideWorkspace: false,
		alwaysAllowWrite: false,
		alwaysAllowWriteOutsideWorkspace: false,
		alwaysAllowWriteProtected: false,
		alwaysAllowMcp: false,
		alwaysAllowModeSwitch: false,
		alwaysAllowSubtasks: false,
		alwaysAllowExecute: false,
		alwaysAllowFollowupQuestions: false,
		alwaysAllowConfigChanges: false,
		followupAutoApproveTimeoutMs: 0,
		mcpServers: [],
		allowedCommands: [],
		deniedCommands: [],
		...overrides,
	}) as State

const manageConfig = (action: string) => JSON.stringify({ tool: "manageConfig", action, content: action })

describe("checkAutoApproval — manageConfig", () => {
	it("asks by default, even with auto-approval switched on globally", async () => {
		const result = await checkAutoApproval({
			state: baseState(),
			ask: "tool",
			text: manageConfig("mcp.add"),
		})

		expect(result).toEqual({ decision: "ask" })
	})

	it("approves only once the user has allowed configuration changes", async () => {
		const result = await checkAutoApproval({
			state: baseState({ alwaysAllowConfigChanges: true }),
			ask: "tool",
			text: manageConfig("mcp.add"),
		})

		expect(result).toEqual({ decision: "approve" })
	})

	it("still asks when the master auto-approval switch is off", async () => {
		const result = await checkAutoApproval({
			state: baseState({ autoApprovalEnabled: false, alwaysAllowConfigChanges: true }),
			ask: "tool",
			text: manageConfig("setting.set"),
		})

		expect(result).toEqual({ decision: "ask" })
	})

	it("does not let a read-only or write allowance stand in for it", async () => {
		const result = await checkAutoApproval({
			state: baseState({ alwaysAllowReadOnly: true, alwaysAllowWrite: true, alwaysAllowMcp: true }),
			ask: "tool",
			text: manageConfig("mcp.list"),
		})

		expect(result).toEqual({ decision: "ask" })
	})

	it("gates every action the same way, read-only ones included", async () => {
		const actions = [
			"mcp.list",
			"mcp.add",
			"mcp.update",
			"mcp.remove",
			"mcp.restart",
			"mcp.diagnose",
			"skill.list",
			"skill.create",
			"setting.get",
			"setting.set",
		]

		for (const action of actions) {
			await expect(
				checkAutoApproval({ state: baseState(), ask: "tool", text: manageConfig(action) }),
			).resolves.toEqual({ decision: "ask" })

			await expect(
				checkAutoApproval({
					state: baseState({ alwaysAllowConfigChanges: true }),
					ask: "tool",
					text: manageConfig(action),
				}),
			).resolves.toEqual({ decision: "approve" })
		}
	})

	it("does not affect the other tool gates", async () => {
		const state = baseState({ alwaysAllowConfigChanges: true })

		await expect(
			checkAutoApproval({ state, ask: "tool", text: JSON.stringify({ tool: "switchMode", mode: "code" }) }),
		).resolves.toEqual({ decision: "ask" })

		await expect(
			checkAutoApproval({ state, ask: "tool", text: JSON.stringify({ tool: "readFile", path: "a.ts" }) }),
		).resolves.toEqual({ decision: "ask" })

		await expect(
			checkAutoApproval({ state, ask: "tool", text: JSON.stringify({ tool: "newTask", mode: "code" }) }),
		).resolves.toEqual({ decision: "ask" })
	})
})
