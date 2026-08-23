import React from "react"
import { Gauge } from "lucide-react"

import type { ProviderSettings } from "@roo-code/types"

import { vscode } from "@/utils/vscode"
import { cn } from "@/lib/utils"
import { useExtensionState } from "@/context/ExtensionStateContext"
import { useAppTranslation } from "@/i18n/TranslationContext"
import { useRooPortal } from "@/components/ui/hooks/useRooPortal"
import { useSelectedModel } from "@/components/ui/hooks/useSelectedModel"
import { Popover, PopoverContent, PopoverTrigger, StandardTooltip } from "@/components/ui"
import {
	reasoningEffortFields,
	reasoningEffortLabelKey,
	useReasoningEffortOptions,
	type ReasoningEffortOption,
} from "@/hooks/useReasoningEffortOptions"

interface EffortSelectorProps {
	disabled?: boolean
	triggerClassName?: string
}

/**
 * Reasoning-effort picker for the chat input toolbar.
 *
 * Writes the same two fields as the Settings panel and persists to the active
 * API profile, so the two surfaces always show the same value. Renders nothing
 * for models without discrete effort levels (they use the thinking-budget
 * slider instead) or when no profile is active.
 */
export const EffortSelector = ({ disabled = false, triggerClassName = "" }: EffortSelectorProps) => {
	const [open, setOpen] = React.useState(false)
	const portalContainer = useRooPortal("roo-portal")
	const { t } = useAppTranslation()
	const { apiConfiguration, currentApiConfigName, setApiConfiguration } = useExtensionState()
	const { info: modelInfo } = useSelectedModel(apiConfiguration)

	const { isSupported, availableOptions, currentReasoningEffort } = useReasoningEffortOptions(
		modelInfo,
		apiConfiguration?.reasoningEffort as ReasoningEffortOption | undefined,
	)

	const onSelect = React.useCallback(
		(value: ReasoningEffortOption) => {
			setOpen(false)

			if (!apiConfiguration || !currentApiConfigName) {
				return
			}

			const updated: ProviderSettings = { ...apiConfiguration, ...reasoningEffortFields(value) }

			// Optimistically update the webview so the trigger label changes immediately,
			// then persist to the active profile through the existing upsert path.
			setApiConfiguration(updated)
			vscode.postMessage({
				type: "upsertApiConfiguration",
				text: currentApiConfigName,
				apiConfiguration: updated,
			})
		},
		[apiConfiguration, currentApiConfigName, setApiConfiguration],
	)

	if (!isSupported || !apiConfiguration || !currentApiConfigName) {
		return null
	}

	const currentLabel = t(reasoningEffortLabelKey(currentReasoningEffort))

	return (
		<Popover open={open} onOpenChange={setOpen} data-testid="effort-selector-root">
			<StandardTooltip content={t("chat:effort.tooltip", { effort: currentLabel })}>
				<PopoverTrigger
					disabled={disabled}
					data-testid="effort-selector-trigger"
					className={cn(
						"inline-flex items-center gap-1.5 relative whitespace-nowrap px-1.5 py-1 text-xs",
						"bg-transparent border border-[rgba(255,255,255,0.08)] rounded-md text-vscode-foreground",
						"transition-all duration-150 focus:outline-none focus-visible:ring-1 focus-visible:ring-vscode-focusBorder focus-visible:ring-inset",
						"max-[300px]:shrink-0",
						disabled
							? "opacity-50 cursor-not-allowed"
							: "opacity-90 hover:opacity-100 hover:bg-[rgba(255,255,255,0.03)] hover:border-[rgba(255,255,255,0.15)] cursor-pointer",
						triggerClassName,
					)}>
					<Gauge className="size-3 flex-shrink-0" />
					<span className="hidden min-[300px]:inline truncate min-w-0">{currentLabel}</span>
				</PopoverTrigger>
			</StandardTooltip>
			<PopoverContent
				align="start"
				sideOffset={4}
				container={portalContainer}
				className="p-0 overflow-hidden min-w-40 max-w-9/10">
				<div className="flex flex-col w-full">
					<div className="px-3 py-2 border-b border-vscode-dropdown-border text-sm font-medium">
						{t("chat:effort.label")}
					</div>
					<div className="py-1">
						{availableOptions.map((value) => (
							<button
								key={value}
								type="button"
								data-testid={`effort-selector-option-${value}`}
								onClick={() => onSelect(value)}
								className={cn(
									"w-full text-left px-3 py-1.5 text-sm cursor-pointer",
									"hover:bg-vscode-list-hoverBackground",
									value === currentReasoningEffort &&
										"bg-vscode-list-activeSelectionBackground text-vscode-list-activeSelectionForeground",
								)}>
								{t(reasoningEffortLabelKey(value))}
							</button>
						))}
					</div>
				</div>
			</PopoverContent>
		</Popover>
	)
}
