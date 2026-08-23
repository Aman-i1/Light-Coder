import React from "react"

import { render, screen } from "@/utils/test-utils"

import Announcement from "../Announcement"

vi.mock("@src/utils/vscode", () => ({
	vscode: {
		postMessage: vi.fn(),
	},
}))

vi.mock("@roo/package", () => ({
	Package: {
		version: "3.53.0",
	},
}))

vi.mock("@vscode/webview-ui-toolkit/react", () => ({
	VSCodeLink: ({ children, href, onClick, ...props }: React.AnchorHTMLAttributes<HTMLAnchorElement>) => (
		<a href={href} onClick={onClick} {...props}>
			{children}
		</a>
	),
}))

vi.mock("react-i18next", () => ({
	Trans: ({ i18nKey, components }: { i18nKey: string; components?: Record<string, React.ReactElement> }) => {
		if (i18nKey === "chat:announcement.intro") {
			return (
				<span>
					Light Coder is an independent AI coding agent for VS Code, built on the open-source{" "}
					{components?.rooCodeLink && React.cloneElement(components.rooCodeLink, {}, "Roo Code")} project.
				</span>
			)
		}

		return <span>{i18nKey}</span>
	},
}))

vi.mock("@src/i18n/TranslationContext", () => ({
	useAppTranslation: () => ({
		t: (key: string, options?: { version?: string }) => {
			const translations: Record<string, string> = {
				"chat:announcement.title": `Light Coder ${options?.version ?? ""}`.trim(),
				"chat:announcement.whatsNew": "What's new in this release:",
				"chat:announcement.features.effort": "Reasoning effort in the chat box",
				"chat:announcement.features.chatUi": "Claude Code-style transcript",
				"chat:announcement.features.selfConfig": "Light Coder can configure itself",
				"chat:announcement.features.capabilities": "Capability awareness",
				"chat:announcement.features.localModels": "Local model presets",
				"chat:announcement.signoff": "Happy coding!",
			}

			return translations[key] ?? key
		},
	}),
}))

describe("Announcement", () => {
	it("renders the Light Coder release announcement", () => {
		render(<Announcement hideAnnouncement={vi.fn()} />)

		expect(screen.getByText("Light Coder 3.53.0")).toBeInTheDocument()
		expect(screen.getByText(/independent AI coding agent for VS Code/)).toBeInTheDocument()
		expect(screen.getByText("What's new in this release:")).toBeInTheDocument()
		expect(screen.getByText("Happy coding!")).toBeInTheDocument()
	})

	it("renders every feature bullet", () => {
		render(<Announcement hideAnnouncement={vi.fn()} />)

		expect(screen.getAllByRole("listitem")).toHaveLength(5)
		expect(screen.getByText("Reasoning effort in the chat box")).toBeInTheDocument()
		expect(screen.getByText("Local model presets")).toBeInTheDocument()
	})

	it("credits the upstream Roo Code project with a link", () => {
		render(<Announcement hideAnnouncement={vi.fn()} />)

		expect(screen.getByRole("link", { name: "Roo Code" })).toHaveAttribute(
			"href",
			"https://github.com/RooCodeInc/Roo-Code",
		)
	})
})
