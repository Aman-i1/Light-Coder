import type OpenAI from "openai"

const MANAGE_CONFIG_DESCRIPTION = `Inspect and change Light Coder's own configuration: MCP servers, skills, and a safelist of settings.

Use this to wire up an MCP server the user asked for, to diagnose and repair one that isn't connecting, to write a new skill, or to read/adjust a safelisted setting.

Typical repair loop for a broken MCP server:
1. "mcp.list" to see which servers exist and their status.
2. "mcp.diagnose" on the failing server to read its actual error and error history.
3. "mcp.update" with a corrected config (fix the command, args, cwd or env).
4. "mcp.restart" and then "mcp.diagnose" again to confirm it connected.

Rules:
- Every change requires the user's approval unless they have turned on "Configuration changes" under Auto-Approve. Do not assume a change succeeded - read the result.
- Secrets are not reachable through this tool. It will refuse to read or write API keys, tokens, headers or any credential field. If a server needs a secret, ask the user for it with ask_followup_question and pass it in the same turn.
- Only the settings listed by "setting.get" without a key can be changed. Anything else is refused.`

const ACTION_DESCRIPTION = `The operation to perform:
- "mcp.list": list configured MCP servers with status, source and tool count. No other parameters.
- "mcp.add": add a server. Requires server_name and server_config. Optional scope.
- "mcp.update": replace a server's config. Requires server_name and server_config. Optional scope.
- "mcp.remove": delete a server. Requires server_name. Optional scope.
- "mcp.restart": restart one server (server_name) or all servers (omit server_name).
- "mcp.diagnose": read a server's status, current error and error history. Requires server_name.
- "skill.list": list installed skills.
- "skill.create": create a skill. Requires skill_name and skill_description. Optional skill_modes, scope.
- "setting.get": read a safelisted setting (setting_key), or omit setting_key to list every settable key with its current value.
- "setting.set": write a safelisted setting. Requires setting_key and setting_value.`

const SERVER_CONFIG_DESCRIPTION = `JSON object (as a string) for the MCP server entry, e.g. {"command":"npx","args":["-y","@modelcontextprotocol/server-github"]} for stdio, or {"type":"streamable-http","url":"https://..."} for remote. Do not put secrets in "env" unless the user supplied them in this turn.`

const SCOPE_DESCRIPTION = `Where to write: "global" (applies everywhere, the default) or "project" (this workspace only).`

const SETTING_VALUE_DESCRIPTION = `The new value, JSON-encoded: true, false, 42, or "text".`

export default {
	type: "function",
	function: {
		name: "manage_config",
		description: MANAGE_CONFIG_DESCRIPTION,
		parameters: {
			type: "object",
			properties: {
				action: {
					type: "string",
					enum: [
						"mcp.list",
						"mcp.add",
						"mcp.update",
						"mcp.remove",
						"mcp.restart",
						"mcp.diagnose",
						"skill.list",
						"skill.create",
						"setting.get",
						"setting.set",
					],
					description: ACTION_DESCRIPTION,
				},
				server_name: {
					type: ["string", "null"],
					description: "Name of the MCP server to act on.",
				},
				server_config: {
					type: ["string", "null"],
					description: SERVER_CONFIG_DESCRIPTION,
				},
				scope: {
					type: ["string", "null"],
					enum: ["global", "project", null],
					description: SCOPE_DESCRIPTION,
				},
				skill_name: {
					type: ["string", "null"],
					description: "Skill name: lowercase letters, numbers and single hyphens (e.g. review-pr).",
				},
				skill_description: {
					type: ["string", "null"],
					description: "One or two sentences describing when this skill should be used.",
				},
				skill_modes: {
					type: ["string", "null"],
					description:
						"Comma-separated mode slugs the skill applies to (e.g. code,debug). Omit for all modes.",
				},
				setting_key: {
					type: ["string", "null"],
					description: "Safelisted setting key. Omit with setting.get to list all settable keys.",
				},
				setting_value: {
					type: ["string", "null"],
					description: SETTING_VALUE_DESCRIPTION,
				},
			},
			required: ["action"],
			additionalProperties: false,
		},
	},
} satisfies OpenAI.Chat.ChatCompletionTool
