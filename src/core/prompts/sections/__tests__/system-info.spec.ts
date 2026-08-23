import os from "os"

// Mock the modules - must be hoisted before imports
vi.mock("os-name", () => ({
	default: vi.fn(),
}))

vi.mock("../../../../utils/shell", () => ({
	getShell: vi.fn(() => "/bin/bash"),
}))

import { getSystemInfoSection, getModelCapabilitiesSection } from "../system-info"
import osName from "os-name"

const mockOsName = osName as unknown as ReturnType<typeof vi.fn>

describe("getSystemInfoSection", () => {
	const mockCwd = "/test/workspace"
	const mockHomeDir = "/home/user"

	beforeEach(() => {
		vi.spyOn(os, "homedir").mockReturnValue(mockHomeDir)
		vi.spyOn(os, "platform").mockReturnValue("linux" as any)
		vi.spyOn(os, "release").mockReturnValue("5.15.0")
	})

	afterEach(() => {
		vi.clearAllMocks()
	})

	it("should return system info with os-name when available", () => {
		mockOsName.mockReturnValue("Ubuntu 22.04")

		const result = getSystemInfoSection(mockCwd)

		expect(result).toContain("Operating System: Ubuntu 22.04")
		expect(result).toContain("Default Shell: /bin/bash")
		expect(result).toContain(`Home Directory: ${mockHomeDir}`)
		expect(result).toContain(`Current Workspace Directory: ${mockCwd}`)
	})

	it("should fallback to platform and release when os-name throws error", () => {
		mockOsName.mockImplementation(() => {
			throw new Error("Command failed with ENOENT: powershell")
		})

		const result = getSystemInfoSection(mockCwd)

		expect(result).toContain("Operating System: linux 5.15.0")
		expect(result).toContain("Default Shell: /bin/bash")
		expect(result).toContain(`Home Directory: ${mockHomeDir}`)
		expect(result).toContain(`Current Workspace Directory: ${mockCwd}`)
	})

	it("should handle Windows platform in fallback", () => {
		mockOsName.mockImplementation(() => {
			throw new Error("Command failed with ENOENT: powershell")
		})
		vi.spyOn(os, "platform").mockReturnValue("win32" as any)
		vi.spyOn(os, "release").mockReturnValue("10.0.19043")

		const result = getSystemInfoSection(mockCwd)

		expect(result).toContain("Operating System: win32 10.0.19043")
	})

	it("should interpolate the real workspace path and not leak /test/path placeholder", () => {
		const customCwd = "/custom/project/path"
		const result = getSystemInfoSection(customCwd)

		expect(result).toContain(`Current Workspace Directory: ${customCwd}`)
		expect(result).toContain(`current workspace directory ('${customCwd}')`)
		expect(result).not.toContain("'/test/path'")
	})
})

describe("getModelCapabilitiesSection", () => {
	const baseInfo = {
		contextWindow: 1_000_000,
		maxTokens: 128_000,
		supportsImages: true,
		supportsPromptCache: true,
	}

	it("returns an empty string when there is nothing to report", () => {
		expect(getModelCapabilitiesSection({})).toBe("")
	})

	it("reports the model, provider, window and capability flags", () => {
		const result = getModelCapabilitiesSection({
			modelId: "claude-opus-5",
			settings: {
				todoListEnabled: true,
				useAgentRules: true,
				newTaskRequireTodos: false,
				modelInfo: { ...baseInfo, supportsAdaptiveThinking: true, supportsReasoningEffort: true } as any,
				providerName: "anthropic",
				reasoningEffort: "high",
			},
		})

		expect(result).toContain("MODEL AND ENVIRONMENT CAPABILITIES")
		expect(result).toContain("Model: claude-opus-5 (provider: anthropic)")
		expect(result).toContain("Context window: 1,000,000 tokens · Max output: 128,000 tokens")
		expect(result).toContain("Images: supported · Prompt caching: enabled")
		expect(result).toContain("Reasoning: adaptive thinking, effort levels low|medium|high (current: high)")
	})

	it("uses the model's own effort levels when they are enumerated", () => {
		const result = getModelCapabilitiesSection({
			modelId: "some-model",
			settings: {
				todoListEnabled: true,
				useAgentRules: true,
				newTaskRequireTodos: false,
				modelInfo: {
					...baseInfo,
					supportsReasoningEffort: ["low", "medium", "high", "xhigh", "max"],
				} as any,
			},
		})

		expect(result).toContain("Reasoning: effort levels low|medium|high|xhigh|max")
	})

	it("omits lines whose data is unavailable instead of printing unknown", () => {
		const result = getModelCapabilitiesSection({ modelId: "mystery-model" })

		expect(result).toContain("Model: mystery-model")
		expect(result).not.toContain("Context window")
		expect(result).not.toContain("Reasoning:")
		expect(result).not.toContain("MCP servers connected")
		expect(result).not.toContain("Configuration changes")
		expect(result).not.toContain("unknown")
	})

	it("counts only MCP servers that are actually connected and enabled", () => {
		const mcpHub = {
			getServers: () => [
				{ name: "github", status: "connected" },
				{ name: "playwright", status: "connected" },
				{ name: "broken", status: "disconnected" },
				{ name: "off", status: "connected", disabled: true },
			],
		}

		const result = getModelCapabilitiesSection({ modelId: "m", mcpHub: mcpHub as any })

		expect(result).toContain("MCP servers connected: 2 (github, playwright)")
	})

	it("states whether configuration changes need approval", () => {
		const settings = {
			todoListEnabled: true,
			useAgentRules: true,
			newTaskRequireTodos: false,
		}

		expect(
			getModelCapabilitiesSection({ modelId: "m", settings: { ...settings, configChangesAutoApproved: false } }),
		).toContain("each manage_config call requires the user's approval")

		expect(
			getModelCapabilitiesSection({ modelId: "m", settings: { ...settings, configChangesAutoApproved: true } }),
		).toContain("allowed without approval")
	})
})
