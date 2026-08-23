import { cn } from "@/lib/utils"

/**
 * Class applied to a tool-call header row so it renders with the Claude Code
 * `⏺` gutter glyph. Defined in `index.css`.
 */
export const TOOL_HEADER_CLASS = "chat-tool-header"

/**
 * A tool result / detail row. Renders flat, with a `⎿` gutter glyph, directly
 * under the tool header it belongs to - no card, no border box.
 */
export const ToolUseBlock = ({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) => (
	<div className={cn("chat-tool-result overflow-hidden cursor-pointer", className)} {...props} />
)

export const ToolUseBlockHeader = ({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) => (
	<div
		className={cn(
			"flex font-mono items-center select-none text-sm leading-snug text-vscode-descriptionForeground",
			className,
		)}
		{...props}
	/>
)
