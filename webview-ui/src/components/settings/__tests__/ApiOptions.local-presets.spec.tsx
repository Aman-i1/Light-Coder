import { render, screen, fireEvent } from "@testing-library/react"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"

import type { ProviderSettings } from "@roo-code/types"

import ApiOptions from "../ApiOptions"
import { LOCAL_PRESETS, LOCAL_PROVIDER_VALUES, findLocalPreset } from "../constants"

vi.mock("@src/context/ExtensionStateContext", () => ({
	useExtensionState: vi.fn(() => ({
		organizationAllowList: undefined,
		cloudIsAuthenticated: false,
	})),
}))

vi.mock("@src/i18n/TranslationContext", () => ({
	useAppTranslation: () => ({
		t: (key: string) => key,
	}),
}))

vi.mock("@src/utils/vscode", () => ({
	vscode: {
		postMessage: vi.fn(),
	},
}))

vi.mock("@src/components/ui/hooks/useRouterModels", () => ({
	useRouterModels: () => ({ data: null, refetch: vi.fn() }),
}))

vi.mock("@src/components/ui/hooks/useSelectedModel", () => ({
	useSelectedModel: vi.fn(() => ({ provider: "anthropic", id: "claude-opus-5", info: null })),
}))

vi.mock("@src/components/ui/hooks/useOpenRouterModelProviders", () => ({
	useOpenRouterModelProviders: () => ({ data: null }),
	OPENROUTER_DEFAULT_PROVIDER_NAME: "Auto",
}))

// Stand-in for SearchableSelect that both records the options and lets a test
// pick one, so preset selection can be driven end to end.
vi.mock("@src/components/ui", () => ({
	SearchableSelect: ({ options, onValueChange, ...props }: any) => (
		<div data-options={JSON.stringify(options)} {...props}>
			{options.map((opt: any) => (
				<button key={opt.value} data-testid={`option-${opt.value}`} onClick={() => onValueChange(opt.value)}>
					{opt.label}
				</button>
			))}
		</div>
	),
	Select: ({ children }: any) => <div>{children}</div>,
	SelectTrigger: ({ children }: any) => <div>{children}</div>,
	SelectValue: ({ placeholder }: any) => <div>{placeholder}</div>,
	SelectContent: ({ children }: any) => <div>{children}</div>,
	SelectItem: ({ children, value }: any) => <div data-value={value}>{children}</div>,
	Collapsible: ({ children }: any) => <div>{children}</div>,
	CollapsibleTrigger: ({ children }: any) => <div>{children}</div>,
	CollapsibleContent: ({ children }: any) => <div>{children}</div>,
	Slider: ({ children, ...props }: any) => <div {...props}>{children}</div>,
	Button: ({ children, ...props }: any) => <button {...props}>{children}</button>,
	Popover: ({ children }: any) => <div>{children}</div>,
	PopoverTrigger: ({ children }: any) => <div>{children}</div>,
	PopoverContent: ({ children }: any) => <div>{children}</div>,
	Command: ({ children }: any) => <div>{children}</div>,
	CommandInput: ({ ...props }: any) => <input {...props} />,
	CommandList: ({ children }: any) => <div>{children}</div>,
	CommandEmpty: ({ children }: any) => <div>{children}</div>,
	CommandGroup: ({ children }: any) => <div>{children}</div>,
	CommandItem: ({ children, ...props }: any) => <div {...props}>{children}</div>,
}))

describe("ApiOptions local model presets", () => {
	const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })

	const setApiConfigurationField = vi.fn()

	const renderOptions = () =>
		render(
			<QueryClientProvider client={queryClient}>
				<ApiOptions
					uriScheme="vscode"
					apiConfiguration={{ apiProvider: "anthropic", apiKey: "test-key" } as ProviderSettings}
					setApiConfigurationField={setApiConfigurationField}
					fromWelcomeView={false}
					errorMessage={undefined}
					setErrorMessage={vi.fn()}
				/>
			</QueryClientProvider>,
		)

	beforeEach(() => {
		vi.clearAllMocks()
	})

	const readOptions = () =>
		JSON.parse(screen.getByTestId("provider-select").getAttribute("data-options") || "[]") as Array<{
			value: string
			label: string
			group?: string
		}>

	it("groups the local providers and the presets under one heading", () => {
		renderOptions()

		const options = readOptions()
		const grouped = options.filter((opt) => opt.group === "settings:providers.localGroup").map((opt) => opt.value)

		for (const provider of LOCAL_PROVIDER_VALUES) {
			expect(grouped).toContain(provider)
		}

		for (const preset of LOCAL_PRESETS) {
			expect(grouped).toContain(preset.value)
		}

		// Remote providers stay ungrouped.
		expect(options.find((opt) => opt.value === "anthropic")?.group).toBeUndefined()
	})

	it("selects the OpenAI Compatible provider and prefills the base URL for a preset", () => {
		renderOptions()

		fireEvent.click(screen.getByTestId("option-local-preset-llamacpp"))

		expect(setApiConfigurationField).toHaveBeenCalledWith("apiProvider", "openai")
		expect(setApiConfigurationField).toHaveBeenCalledWith("openAiBaseUrl", "http://localhost:8080/v1")
	})

	it("leaves a real provider selection alone", () => {
		renderOptions()

		fireEvent.click(screen.getByTestId("option-ollama"))

		expect(setApiConfigurationField).toHaveBeenCalledWith("apiProvider", "ollama")
		expect(setApiConfigurationField).not.toHaveBeenCalledWith("openAiBaseUrl", expect.anything())
	})

	it("resolves preset values and nothing else", () => {
		expect(findLocalPreset("local-preset-vllm")?.baseUrl).toBe("http://localhost:8000/v1")
		expect(findLocalPreset("local-preset-jan")?.baseUrl).toBe("http://localhost:1337/v1")
		expect(findLocalPreset("openai")).toBeUndefined()
		expect(findLocalPreset("ollama")).toBeUndefined()
	})
})
