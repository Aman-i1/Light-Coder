import { VSCodeTextField } from "@vscode/webview-ui-toolkit/react"

import { anthropicCustomModelInfoDefaults, type ModelInfo, type ProviderSettings } from "@roo-code/types"

import { useAppTranslation } from "@src/i18n/TranslationContext"

type AnthropicCustomModelProps = {
	apiConfiguration: ProviderSettings
	setApiConfigurationField: (field: keyof ProviderSettings, value: ProviderSettings[keyof ProviderSettings]) => void
}

/**
 * Shown when the Anthropic model picker is set to the `custom-model` sentinel.
 * Lets a custom base URL / proxy serve a model that isn't in the static catalog
 * by typing its id, plus the two sizing fields Roo needs to manage context.
 */
export const AnthropicCustomModel = ({ apiConfiguration, setApiConfigurationField }: AnthropicCustomModelProps) => {
	const { t } = useAppTranslation()

	const customModelId = apiConfiguration?.anthropicCustomModelId ?? ""

	const updateModelInfo = (patch: Partial<ModelInfo>) => {
		setApiConfigurationField("anthropicCustomModelInfo", {
			...anthropicCustomModelInfoDefaults,
			supportsReasoningEffort: [...anthropicCustomModelInfoDefaults.supportsReasoningEffort],
			...(apiConfiguration?.anthropicCustomModelInfo ?? {}),
			...patch,
		})
	}

	return (
		<>
			<VSCodeTextField
				value={customModelId}
				onInput={(e) =>
					setApiConfigurationField("anthropicCustomModelId", (e.target as HTMLInputElement).value)
				}
				placeholder={t("settings:placeholders.modelId.anthropicCustom")}
				className="w-full">
				<label className="block font-medium mb-1">{t("settings:labels.customModelId")}</label>
			</VSCodeTextField>
			<div className="text-sm text-vscode-descriptionForeground -mt-2">
				{t("settings:providers.anthropicCustomModelUse")}
			</div>
			{!customModelId.trim() && (
				<div className="text-sm text-vscode-errorForeground">{t("settings:validation.modelId")}</div>
			)}

			<VSCodeTextField
				value={(
					apiConfiguration?.anthropicCustomModelInfo?.contextWindow ??
					anthropicCustomModelInfoDefaults.contextWindow
				).toString()}
				onInput={(e) => {
					const parsed = parseInt((e.target as HTMLInputElement).value)
					updateModelInfo({
						contextWindow: isNaN(parsed) ? anthropicCustomModelInfoDefaults.contextWindow : parsed,
					})
				}}
				placeholder={t("settings:placeholders.numbers.contextWindow")}
				className="w-full">
				<label className="block font-medium mb-1">
					{t("settings:providers.customModel.contextWindow.label")}
				</label>
			</VSCodeTextField>

			<VSCodeTextField
				value={(
					apiConfiguration?.anthropicCustomModelInfo?.maxTokens ?? anthropicCustomModelInfoDefaults.maxTokens
				).toString()}
				onInput={(e) => {
					const parsed = parseInt((e.target as HTMLInputElement).value)
					updateModelInfo({
						maxTokens: isNaN(parsed) ? anthropicCustomModelInfoDefaults.maxTokens : parsed,
					})
				}}
				placeholder={t("settings:placeholders.numbers.maxTokens")}
				className="w-full">
				<label className="block font-medium mb-1">{t("settings:providers.customModel.maxTokens.label")}</label>
			</VSCodeTextField>
			<div className="text-sm text-vscode-descriptionForeground -mt-2">
				{t("settings:providers.anthropicCustomModelDesc")}
			</div>
		</>
	)
}
