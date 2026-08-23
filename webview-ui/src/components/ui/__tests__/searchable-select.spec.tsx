import { render, screen, fireEvent } from "@/utils/test-utils"

import { SearchableSelect, type SearchableSelectOption } from "../searchable-select"

const props = {
	placeholder: "Pick one",
	searchPlaceholder: "Search…",
	emptyMessage: "Nothing found",
}

const open = () => fireEvent.click(screen.getByTestId("select"))

describe("SearchableSelect grouping", () => {
	it("renders a single unheaded list when no option declares a group", () => {
		const options: SearchableSelectOption[] = [
			{ value: "a", label: "Anthropic" },
			{ value: "b", label: "OpenAI" },
		]

		render(<SearchableSelect {...props} options={options} onValueChange={vi.fn()} data-testid="select" />)
		open()

		expect(screen.getByText("Anthropic")).toBeInTheDocument()
		expect(screen.getByText("OpenAI")).toBeInTheDocument()
		expect(document.querySelectorAll("[cmdk-group-heading]")).toHaveLength(0)
	})

	it("renders a heading per group and keeps ungrouped options above them", () => {
		const options: SearchableSelectOption[] = [
			{ value: "anthropic", label: "Anthropic" },
			{ value: "ollama", label: "Ollama", group: "Local" },
			{ value: "lmstudio", label: "LM Studio", group: "Local" },
			{ value: "local-preset-llamacpp", label: "llama.cpp", group: "Local" },
		]

		render(<SearchableSelect {...props} options={options} onValueChange={vi.fn()} data-testid="select" />)
		open()

		const headings = Array.from(document.querySelectorAll("[cmdk-group-heading]")).map((el) => el.textContent)
		expect(headings).toEqual(["Local"])

		// Anthropic has no group, so it is listed before the "Local" heading.
		const rendered = Array.from(document.querySelectorAll("[cmdk-item]")).map((el) => el.textContent)
		expect(rendered?.[0]).toContain("Anthropic")
		expect(rendered).toHaveLength(4)
	})

	it("reports the option value, not its label, when a grouped option is picked", () => {
		const onValueChange = vi.fn()

		render(
			<SearchableSelect
				{...props}
				options={[{ value: "local-preset-vllm", label: "vLLM", group: "Local" }]}
				onValueChange={onValueChange}
				data-testid="select"
			/>,
		)
		open()

		fireEvent.click(screen.getByText("vLLM"))

		expect(onValueChange).toHaveBeenCalledWith("local-preset-vllm")
	})

	it("keeps grouping intact while searching", () => {
		const options: SearchableSelectOption[] = [
			{ value: "anthropic", label: "Anthropic" },
			{ value: "local-preset-llamacpp", label: "llama.cpp", group: "Local" },
		]

		render(<SearchableSelect {...props} options={options} onValueChange={vi.fn()} data-testid="select" />)
		open()

		fireEvent.change(screen.getByPlaceholderText("Search…"), { target: { value: "llama" } })

		expect(screen.queryByText("Anthropic")).not.toBeInTheDocument()
		expect(screen.getByText("llama.cpp")).toBeInTheDocument()
		expect(Array.from(document.querySelectorAll("[cmdk-group-heading]")).map((el) => el.textContent)).toEqual([
			"Local",
		])
	})
})
