import { render, screen, fireEvent } from "@/utils/test-utils"
import { vscode } from "@/utils/vscode"

import { EffortSelector } from "../EffortSelector"

vi.mock("@/utils/vscode", () => ({
	vscode: {
		postMessage: vi.fn(),
	},
}))

vi.mock("@/i18n/TranslationContext", () => ({
	useAppTranslation: () => ({
		t: (key: string) => key,
	}),
}))

vi.mock("@/components/ui/hooks/useRooPortal", () => ({
	useRooPortal: () => document.body,
}))

const mockState = {
	apiConfiguration: undefined as any,
	currentApiConfigName: "default" as string | undefined,
	setApiConfiguration: vi.fn(),
}

vi.mock("@/context/ExtensionStateContext", () => ({
	useExtensionState: () => mockState,
}))

const mockModelInfo = { info: undefined as any }

vi.mock("@/components/ui/hooks/useSelectedModel", () => ({
	useSelectedModel: () => mockModelInfo,
}))

vi.mock("@/components/ui", () => ({
	Popover: ({ children }: any) => <div data-testid="popover-root">{children}</div>,
	PopoverTrigger: ({ children, disabled, ...props }: any) => (
		<button disabled={disabled} {...props}>
			{children}
		</button>
	),
	PopoverContent: ({ children }: any) => <div data-testid="popover-content">{children}</div>,
	StandardTooltip: ({ children }: any) => <>{children}</>,
}))

describe("EffortSelector", () => {
	beforeEach(() => {
		vi.clearAllMocks()
		mockState.apiConfiguration = { apiProvider: "anthropic", reasoningEffort: "high" }
		mockState.currentApiConfigName = "default"
		mockModelInfo.info = { contextWindow: 200_000, supportsPromptCache: true, supportsReasoningEffort: true }
	})

	it("renders exactly the levels the model exposes", () => {
		mockModelInfo.info = {
			contextWindow: 1_000_000,
			supportsPromptCache: true,
			supportsReasoningEffort: ["low", "medium", "high", "xhigh", "max"],
			requiredReasoningEffort: true,
		}

		render(<EffortSelector />)

		for (const level of ["low", "medium", "high", "xhigh", "max"]) {
			expect(screen.getByTestId(`effort-selector-option-${level}`)).toBeInTheDocument()
		}

		// The model gave an explicit list, so no synthesized "disable" entry.
		expect(screen.queryByTestId("effort-selector-option-disable")).not.toBeInTheDocument()
	})

	it("offers a disable entry when reasoning is optional", () => {
		render(<EffortSelector />)

		expect(screen.getByTestId("effort-selector-option-disable")).toBeInTheDocument()
		expect(screen.getByTestId("effort-selector-option-medium")).toBeInTheDocument()
	})

	it("renders nothing for a model without discrete effort levels", () => {
		mockModelInfo.info = { contextWindow: 200_000, supportsPromptCache: true, supportsReasoningBudget: true }

		render(<EffortSelector />)

		expect(screen.queryByTestId("effort-selector-trigger")).not.toBeInTheDocument()
	})

	it("renders nothing when no profile is active", () => {
		mockState.currentApiConfigName = undefined

		render(<EffortSelector />)

		expect(screen.queryByTestId("effort-selector-trigger")).not.toBeInTheDocument()
	})

	it("persists both reasoning fields to the active profile", () => {
		render(<EffortSelector />)

		fireEvent.click(screen.getByTestId("effort-selector-option-low"))

		expect(mockState.setApiConfiguration).toHaveBeenCalledWith(
			expect.objectContaining({ enableReasoningEffort: true, reasoningEffort: "low" }),
		)
		expect(vscode.postMessage).toHaveBeenCalledWith({
			type: "upsertApiConfiguration",
			text: "default",
			apiConfiguration: expect.objectContaining({ enableReasoningEffort: true, reasoningEffort: "low" }),
		})
	})

	it("turns reasoning off when disable is picked", () => {
		render(<EffortSelector />)

		fireEvent.click(screen.getByTestId("effort-selector-option-disable"))

		expect(vscode.postMessage).toHaveBeenCalledWith({
			type: "upsertApiConfiguration",
			text: "default",
			apiConfiguration: expect.objectContaining({ enableReasoningEffort: false, reasoningEffort: "disable" }),
		})
	})
})
