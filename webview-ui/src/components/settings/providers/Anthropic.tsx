import { useCallback, useEffect, useState } from "react"
import { useDebounce } from "react-use"
import { Checkbox } from "vscrui"
import { VSCodeButton, VSCodeTextField } from "@vscode/webview-ui-toolkit/react"

import type { ProviderSettings } from "@roo-code/types"

import { useAppTranslation } from "@src/i18n/TranslationContext"
import { VSCodeButtonLink } from "@src/components/common/VSCodeButtonLink"
import { StandardTooltip } from "@src/components/ui"
import { useSelectedModel } from "@src/components/ui/hooks/useSelectedModel"

import { inputEventTransform, noTransform } from "../transforms"
import { convertHeadersToObject } from "../utils/headers"

type AnthropicProps = {
	apiConfiguration: ProviderSettings
	setApiConfigurationField: <K extends keyof ProviderSettings>(
		field: K,
		value: ProviderSettings[K],
		isUserAction?: boolean,
	) => void
	simplifySettings?: boolean
}

export const Anthropic = ({ apiConfiguration, setApiConfigurationField }: AnthropicProps) => {
	const { t } = useAppTranslation()
	const selectedModel = useSelectedModel(apiConfiguration)

	const [anthropicBaseUrlSelected, setAnthropicBaseUrlSelected] = useState(!!apiConfiguration?.anthropicBaseUrl)

	const [customHeaders, setCustomHeaders] = useState<[string, string][]>(() =>
		Object.entries(apiConfiguration?.anthropicHeaders || {}),
	)

	// Keep the local rows in sync when the profile changes underneath us (e.g.
	// switching API config profiles), mirroring the `openAiHeaders` effect in
	// ApiOptions.
	useEffect(() => {
		const propHeaders = apiConfiguration?.anthropicHeaders || {}

		if (JSON.stringify(customHeaders) !== JSON.stringify(Object.entries(propHeaders))) {
			setCustomHeaders(Object.entries(propHeaders))
		}
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [apiConfiguration?.anthropicHeaders])

	const handleAddCustomHeader = useCallback(() => {
		// Only update local state so the empty row renders; wait for user input.
		setCustomHeaders((prev) => [...prev, ["", ""]])
	}, [])

	const handleUpdateHeaderKey = useCallback((index: number, newKey: string) => {
		setCustomHeaders((prev) => {
			const updated = [...prev]

			if (updated[index]) {
				updated[index] = [newKey, updated[index][1]]
			}

			return updated
		})
	}, [])

	const handleUpdateHeaderValue = useCallback((index: number, newValue: string) => {
		setCustomHeaders((prev) => {
			const updated = [...prev]

			if (updated[index]) {
				updated[index] = [updated[index][0], newValue]
			}

			return updated
		})
	}, [])

	const handleRemoveCustomHeader = useCallback((index: number) => {
		setCustomHeaders((prev) => prev.filter((_, i) => i !== index))
	}, [])

	// Debounced so a half-typed header name isn't persisted on every keystroke.
	// The equality guard keeps mounting the panel from dirtying the profile.
	useDebounce(
		() => {
			const currentConfigHeaders = apiConfiguration?.anthropicHeaders || {}
			const newHeadersObject = convertHeadersToObject(customHeaders)

			if (JSON.stringify(currentConfigHeaders) !== JSON.stringify(newHeadersObject)) {
				setApiConfigurationField("anthropicHeaders", newHeadersObject, false)
			}
		},
		300,
		[customHeaders, apiConfiguration?.anthropicHeaders, setApiConfigurationField],
	)

	// Check if the current model supports 1M context beta
	const supports1MContextBeta =
		selectedModel?.id === "claude-sonnet-4-20250514" ||
		selectedModel?.id === "claude-sonnet-4-5" ||
		selectedModel?.id === "claude-sonnet-4-6" ||
		selectedModel?.id === "claude-opus-4-6"

	const handleInputChange = useCallback(
		<K extends keyof ProviderSettings, E>(
			field: K,
			transform: (event: E) => ProviderSettings[K] = inputEventTransform,
		) =>
			(event: E | Event) => {
				setApiConfigurationField(field, transform(event as E))
			},
		[setApiConfigurationField],
	)

	return (
		<>
			<VSCodeTextField
				value={apiConfiguration?.apiKey || ""}
				type="password"
				onInput={handleInputChange("apiKey")}
				placeholder={t("settings:placeholders.apiKey")}
				className="w-full">
				<label className="block font-medium mb-1">{t("settings:providers.anthropicApiKey")}</label>
			</VSCodeTextField>
			<div className="text-sm text-vscode-descriptionForeground -mt-2">
				{t("settings:providers.apiKeyStorageNotice")}
			</div>
			{!apiConfiguration?.apiKey && (
				<VSCodeButtonLink href="https://console.anthropic.com/settings/keys" appearance="secondary">
					{t("settings:providers.getAnthropicApiKey")}
				</VSCodeButtonLink>
			)}
			<div>
				<Checkbox
					checked={anthropicBaseUrlSelected}
					onChange={(checked: boolean) => {
						setAnthropicBaseUrlSelected(checked)

						if (!checked) {
							setApiConfigurationField("anthropicBaseUrl", "")
							setApiConfigurationField("anthropicUseAuthToken", false)
							// Gateway headers are meaningless without a gateway.
							setCustomHeaders([])
							setApiConfigurationField("anthropicHeaders", {})
						}
					}}>
					{t("settings:providers.useCustomBaseUrl")}
				</Checkbox>
				{anthropicBaseUrlSelected && (
					<>
						<VSCodeTextField
							value={apiConfiguration?.anthropicBaseUrl || ""}
							type="url"
							onInput={handleInputChange("anthropicBaseUrl")}
							placeholder="https://api.anthropic.com"
							className="w-full mt-1"
						/>
						<Checkbox
							checked={apiConfiguration?.anthropicUseAuthToken ?? false}
							onChange={handleInputChange("anthropicUseAuthToken", noTransform)}
							className="w-full mt-1">
							{t("settings:providers.anthropicUseAuthToken")}
						</Checkbox>

						{/* Extra headers for the gateway — tenant routing, org ids, etc. */}
						<div className="mt-3">
							<div className="flex justify-between items-center mb-2">
								<label className="block font-medium">{t("settings:providers.customHeaders")}</label>
								<StandardTooltip content={t("settings:common.add")}>
									<VSCodeButton appearance="icon" onClick={handleAddCustomHeader}>
										<span className="codicon codicon-add"></span>
									</VSCodeButton>
								</StandardTooltip>
							</div>
							{!customHeaders.length ? (
								<div className="text-sm text-vscode-descriptionForeground">
									{t("settings:providers.noCustomHeaders")}
								</div>
							) : (
								customHeaders.map(([key, value], index) => (
									<div key={index} className="flex items-center mb-2">
										<VSCodeTextField
											value={key}
											className="flex-1 mr-2"
											placeholder={t("settings:providers.headerName")}
											onInput={(e: any) => handleUpdateHeaderKey(index, e.target.value)}
										/>
										<VSCodeTextField
											value={value}
											className="flex-1 mr-2"
											placeholder={t("settings:providers.headerValue")}
											onInput={(e: any) => handleUpdateHeaderValue(index, e.target.value)}
										/>
										<StandardTooltip content={t("settings:common.remove")}>
											<VSCodeButton
												appearance="icon"
												onClick={() => handleRemoveCustomHeader(index)}>
												<span className="codicon codicon-trash"></span>
											</VSCodeButton>
										</StandardTooltip>
									</div>
								))
							)}
						</div>
					</>
				)}
			</div>
			{supports1MContextBeta && (
				<div>
					<Checkbox
						checked={apiConfiguration?.anthropicBeta1MContext ?? false}
						onChange={(checked: boolean) => {
							setApiConfigurationField("anthropicBeta1MContext", checked)
						}}>
						{t("settings:providers.anthropic1MContextBetaLabel")}
					</Checkbox>
					<div className="text-sm text-vscode-descriptionForeground mt-1 ml-6">
						{t("settings:providers.anthropic1MContextBetaDescription")}
					</div>
				</div>
			)}
		</>
	)
}
