<p align="center">
  <img src="src/assets/icons/icon.png" alt="Light Coder Logo" width="120" height="120" style="border-radius: 24px;" />
</p>

<h1 align="center">Light Coder</h1>

<p align="center">
  <strong>The Autonomous AI Coding Assistant for VS Code - Fast, Precise, and Extensible.</strong>
</p>

<p align="center">
  <a href="https://github.com/RooCodeInc/Roo-Code/releases"><img src="https://img.shields.io/badge/version-3.54.0-blue.svg?style=flat" alt="Version 3.54.0"></a>
  <a href="./LICENSE"><img src="https://img.shields.io/badge/license-Apache--2.0-green.svg?style=flat" alt="License: Apache-2.0"></a>
  <a href="https://code.visualstudio.com/"><img src="https://img.shields.io/badge/VS%20Code-1.84.0+-007ACC.svg?style=flat&logo=visualstudiocode&logoColor=white" alt="VS Code"></a>
  <a href="https://nodejs.org/"><img src="https://img.shields.io/badge/node-20.x-brightgreen.svg?style=flat&logo=node.js&logoColor=white" alt="Node.js"></a>
</p>

<details>
  <summary>🌐 Available languages</summary>

- [English](https://github.com/Aman-i1/Light-Coder/blob/main/README.md)
- [Català](https://github.com/Aman-i1/Light-Coder/blob/main/locales/ca/README.md)
- [Deutsch](https://github.com/Aman-i1/Light-Coder/blob/main/locales/de/README.md)
- [Español](https://github.com/Aman-i1/Light-Coder/blob/main/locales/es/README.md)
- [Français](https://github.com/Aman-i1/Light-Coder/blob/main/locales/fr/README.md)
- [हिंदी](https://github.com/Aman-i1/Light-Coder/blob/main/locales/hi/README.md)
- [Bahasa Indonesia](https://github.com/Aman-i1/Light-Coder/blob/main/locales/id/README.md)
- [Italiano](https://github.com/Aman-i1/Light-Coder/blob/main/locales/it/README.md)
- [日本語](https://github.com/Aman-i1/Light-Coder/blob/main/locales/ja/README.md)
- [한국어](https://github.com/Aman-i1/Light-Coder/blob/main/locales/ko/README.md)
- [Nederlands](https://github.com/Aman-i1/Light-Coder/blob/main/locales/nl/README.md)
- [Polski](https://github.com/Aman-i1/Light-Coder/blob/main/locales/pl/README.md)
- [Português (BR)](https://github.com/Aman-i1/Light-Coder/blob/main/locales/pt-BR/README.md)
- [Русский](https://github.com/Aman-i1/Light-Coder/blob/main/locales/ru/README.md)
- [Türkçe](https://github.com/Aman-i1/Light-Coder/blob/main/locales/tr/README.md)
- [Tiếng Việt](https://github.com/Aman-i1/Light-Coder/blob/main/locales/vi/README.md)
- [简体中文](https://github.com/Aman-i1/Light-Coder/blob/main/locales/zh-CN/README.md)
- [繁體中文](https://github.com/Aman-i1/Light-Coder/blob/main/locales/zh-TW/README.md)
</details>

---

## ⚡ What is Light Coder?

**Light Coder** is an autonomous, context-aware AI pair programmer built directly into Visual Studio Code. Powered by provider-native tool calling, dynamic mode switching, and Model Context Protocol (MCP) integrations, Light Coder turns complex programming tasks into seamless collaboration.

### 🌟 Key Highlights

- **🧠 Multi-Provider AI Support**: Connect seamlessly to Anthropic Claude (3.5 Sonnet, 3.7 Sonnet), OpenAI (GPT-4o, o1, o3-mini), Google Gemini (2.5 Flash/Pro), AWS Bedrock, Google Vertex AI, DeepSeek, Mistral, OpenRouter, or local models via LM Studio and Ollama.
- **⚡ Native Tool Execution**: Ultra-reliable function calling for file reading, precise line editing, regex search, terminal execution, and configuration management.
- **🛡️ Built-in Security & Protection**:
    - Automatic write-protection (🛡️) for sensitive workspace configuration files.
    - Strict credential redaction preventing exposure of API keys and tokens.
    - Granular user approval gates for mutating operations.
- **🔌 Model Context Protocol (MCP)**: Extend capabilities by connecting to external MCP servers running in isolated environments.
- **📁 Adaptive Modes**: Tailor tools, permissions, and instructions to the task at hand.

---

## 🎭 Specialized Modes

Light Coder adapts to every phase of your software lifecycle:

| Mode          | Icon | Purpose & Capabilities                                                                                               |
| ------------- | :--: | -------------------------------------------------------------------------------------------------------------------- |
| **Code**      |  💻  | Full-featured coding: read and write files, run terminal commands, manage dependencies, and implement solutions.     |
| **Architect** |  🏛️  | High-level system design: brainstorm, gather requirements, and document specs (`.md` write-scoped).                  |
| **Ask**       |  💬  | Read-only codebase exploration: ask questions, analyze code flow, and generate explanations without modifying files. |
| **Debug**     |  🪲  | Hypothesis-driven troubleshooting: trace runtime errors, add targeted diagnostics, and fix bugs.                     |
| **Custom**    |  ⚙️  | Create bespoke modes with custom prompts, specific toolsets, and scoped file permissions.                            |

---

## 🚀 Getting Started

### Installation

1. Download the latest `.vsix` release from the [`bin/`](./bin/) directory or GitHub Releases:
    ```bash
    code --install-extension bin/light-coder-3.54.0.vsix
    ```
2. Open VS Code and look for the **Light Coder** icon in your Activity Bar.
3. Choose your preferred AI provider in **Settings** (gear icon) and configure your API key or endpoint.

---

## 🛠️ Building From Source

### Prerequisites

- **Node.js**: `20.19.2` or later
- **npm** / **pnpm**: `10.8.1+`
- **Python**: `3.10+` (optional, for asset scripts)

### Build Instructions

```bash
# 1. Clone the repository
git clone https://github.com/RooCodeInc/Roo-Code.git
cd "Light Coder"

# 2. Install dependencies
npm install

# 3. Build the Webview UI
cd webview-ui
npm run build
cd ..

# 4. Bundle the extension
cd src
node esbuild.mjs --production

# 5. Run tests to verify
npx vitest run

# 6. Package VSIX extension
npx @vscode/vsce package --no-dependencies --out ../bin
```

The compiled extension package will be output to `bin/light-coder-3.54.0.vsix`.

---

## 🧪 Testing

```bash
# Run backend test suite (360+ test suites)
cd src
npx vitest run

# Run webview UI tests
cd ../webview-ui
npx vitest run

# Run full TypeScript validation
cd ..
npx tsc --noEmit -p src/tsconfig.json
```

---

## 🔒 Security & Privacy

- **Local Execution**: Tools and file operations run directly in your local VS Code environment under your control.
- **Zero Secret Leakage**: Credentials, API tokens, and authentication headers are never transmitted to external MCP servers or exposed in logs.
- **Approval Gates**: Sensitive operations (e.g. running terminal commands, creating MCP servers) require explicit user approval unless configured otherwise.

---

## 📄 License

This project is licensed under the [Apache 2.0 License](./LICENSE).
