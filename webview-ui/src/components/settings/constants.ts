import {
	type ProviderName,
	type ModelInfo,
	anthropicModels,
	bedrockModels,
	deepSeekModels,
	moonshotModels,
	geminiModels,
	mistralModels,
	openAiNativeModels,
	openAiCodexModels,
	qwenCodeModels,
	vertexModels,
	xaiModels,
	sambaNovaModels,
	internationalZAiModels,
	fireworksModels,
	minimaxModels,
	basetenModels,
} from "@roo-code/types"

export const MODELS_BY_PROVIDER: Partial<Record<ProviderName, Record<string, ModelInfo>>> = {
	anthropic: anthropicModels,
	bedrock: bedrockModels,
	deepseek: deepSeekModels,
	moonshot: moonshotModels,
	gemini: geminiModels,
	mistral: mistralModels,
	"openai-native": openAiNativeModels,
	"openai-codex": openAiCodexModels,
	"qwen-code": qwenCodeModels,
	vertex: vertexModels,
	xai: xaiModels,
	sambanova: sambaNovaModels,
	zai: internationalZAiModels,
	fireworks: fireworksModels,
	minimax: minimaxModels,
	baseten: basetenModels,
}

export const PROVIDERS = [
	{ value: "openrouter", label: "OpenRouter", proxy: false },
	{ value: "anthropic", label: "Anthropic", proxy: false },
	{ value: "gemini", label: "Google Gemini", proxy: false },
	{ value: "deepseek", label: "DeepSeek", proxy: false },
	{ value: "moonshot", label: "Moonshot", proxy: false },
	{ value: "openai-native", label: "OpenAI", proxy: false },
	{ value: "openai-codex", label: "OpenAI - ChatGPT Plus/Pro", proxy: false },
	{ value: "openai", label: "OpenAI Compatible", proxy: true },
	{ value: "qwen-code", label: "Qwen Code", proxy: false },
	{ value: "vertex", label: "GCP Vertex AI", proxy: false },
	{ value: "bedrock", label: "Amazon Bedrock", proxy: false },
	{ value: "vscode-lm", label: "VS Code LM API", proxy: false },
	{ value: "mistral", label: "Mistral", proxy: false },
	{ value: "lmstudio", label: "LM Studio", proxy: true },
	{ value: "ollama", label: "Ollama", proxy: true },
	{ value: "requesty", label: "Requesty", proxy: false },
	{ value: "xai", label: "xAI (Grok)", proxy: false },
	{ value: "litellm", label: "LiteLLM", proxy: true },
	{ value: "sambanova", label: "SambaNova", proxy: false },
	{ value: "zai", label: "Z.ai", proxy: false },
	{ value: "fireworks", label: "Fireworks AI", proxy: false },
	{ value: "vercel-ai-gateway", label: "Vercel AI Gateway", proxy: false },
	{ value: "minimax", label: "MiniMax", proxy: false },
	{ value: "baseten", label: "Baseten", proxy: false },
	{ value: "unbound", label: "Unbound", proxy: false },
	{ value: "poe", label: "Poe", proxy: false },
].sort((a, b) => a.label.localeCompare(b.label))

/**
 * Providers that serve models from the user's own machine (or the editor itself),
 * grouped together in the provider dropdown so local setups are easy to find.
 */
export const LOCAL_PROVIDER_VALUES: ProviderName[] = ["ollama", "lmstudio", "vscode-lm"]

/**
 * One-click starting points for OpenAI-compatible servers that run locally.
 *
 * These are not providers of their own — picking one selects the OpenAI Compatible
 * provider and prefills its base URL, leaving the model id for the user to enter.
 */
export const LOCAL_PRESETS = [
	{ value: "local-preset-llamacpp", label: "llama.cpp", baseUrl: "http://localhost:8080/v1" },
	{ value: "local-preset-vllm", label: "vLLM", baseUrl: "http://localhost:8000/v1" },
	{ value: "local-preset-jan", label: "Jan", baseUrl: "http://localhost:1337/v1" },
] as const

export type LocalPreset = (typeof LOCAL_PRESETS)[number]

export const findLocalPreset = (value: string): LocalPreset | undefined =>
	LOCAL_PRESETS.find((preset) => preset.value === value)
