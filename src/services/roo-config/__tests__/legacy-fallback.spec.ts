import * as path from "path"

// `resolveConfigDir`/`resolveConfigFilePath` are synchronous and read the real
// `fs`, so the filesystem has to be mocked rather than the promises API.
const { mockStatSync, mockExistsSync, mockHomedir } = vi.hoisted(() => ({
	mockStatSync: vi.fn(),
	mockExistsSync: vi.fn(),
	mockHomedir: vi.fn(),
}))

// `roo-config` reaches "fs" through a namespace default import (it has to, for
// the webview bundle), so the mock has to supply `default` as well as the names.
vi.mock("fs", () => ({
	default: { statSync: mockStatSync, existsSync: mockExistsSync },
	statSync: mockStatSync,
	existsSync: mockExistsSync,
}))

vi.mock("fs/promises", () => ({ default: { stat: vi.fn(), readFile: vi.fn() } }))

vi.mock("os", () => ({ homedir: mockHomedir }))

import { resolveConfigDir, resolveConfigFilePath, getGlobalRooDirectory, getProjectRooDirectoryForCwd } from "../index"

import {
	CONFIG_DIR_NAME,
	LEGACY_CONFIG_DIR_NAME,
	MODES_FILE_NAME,
	LEGACY_MODES_FILE_NAME,
} from "../../../shared/configPaths"

/** Make only the listed absolute paths exist, as directories. */
const onlyDirectories = (...existing: string[]) => {
	const set = new Set(existing)

	mockStatSync.mockImplementation((target: string) => {
		if (!set.has(target)) {
			const error = new Error("ENOENT") as NodeJS.ErrnoException
			error.code = "ENOENT"
			throw error
		}

		return { isDirectory: () => true }
	})
}

describe("legacy Roo Code config fallback", () => {
	beforeEach(() => {
		vi.clearAllMocks()
		mockHomedir.mockReturnValue("/home/user")
		mockExistsSync.mockReturnValue(false)
	})

	describe("resolveConfigDir", () => {
		it("prefers .lightcoder when it exists", () => {
			const lightcoder = path.join("/project", CONFIG_DIR_NAME)
			onlyDirectories(lightcoder, path.join("/project", LEGACY_CONFIG_DIR_NAME))

			expect(resolveConfigDir("/project")).toBe(lightcoder)
		})

		it("falls back to an existing .roo so Roo Code projects keep working", () => {
			const legacy = path.join("/project", LEGACY_CONFIG_DIR_NAME)
			onlyDirectories(legacy)

			expect(resolveConfigDir("/project")).toBe(legacy)
		})

		it("returns .lightcoder when neither exists, so new state lands in our namespace", () => {
			onlyDirectories()

			expect(resolveConfigDir("/project")).toBe(path.join("/project", CONFIG_DIR_NAME))
		})

		it("ignores a .roo that is a file rather than a directory", () => {
			mockStatSync.mockImplementation((target: string) => {
				if (target === path.join("/project", LEGACY_CONFIG_DIR_NAME)) {
					return { isDirectory: () => false }
				}

				const error = new Error("ENOENT") as NodeJS.ErrnoException
				error.code = "ENOENT"
				throw error
			})

			expect(resolveConfigDir("/project")).toBe(path.join("/project", CONFIG_DIR_NAME))
		})
	})

	describe("resolveConfigFilePath", () => {
		it("prefers .lightcodermodes when present", () => {
			mockExistsSync.mockImplementation((target: string) => target === path.join("/project", MODES_FILE_NAME))

			expect(resolveConfigFilePath("/project", MODES_FILE_NAME, LEGACY_MODES_FILE_NAME)).toBe(
				path.join("/project", MODES_FILE_NAME),
			)
		})

		it("reads an existing .roomodes", () => {
			mockExistsSync.mockImplementation(
				(target: string) => target === path.join("/project", LEGACY_MODES_FILE_NAME),
			)

			expect(resolveConfigFilePath("/project", MODES_FILE_NAME, LEGACY_MODES_FILE_NAME)).toBe(
				path.join("/project", LEGACY_MODES_FILE_NAME),
			)
		})

		it("targets the Light Coder name when neither file exists", () => {
			expect(resolveConfigFilePath("/project", MODES_FILE_NAME, LEGACY_MODES_FILE_NAME)).toBe(
				path.join("/project", MODES_FILE_NAME),
			)
		})
	})

	it("applies the same fallback to the global and project directory helpers", () => {
		onlyDirectories(path.join("/home/user", LEGACY_CONFIG_DIR_NAME), path.join("/repo", LEGACY_CONFIG_DIR_NAME))

		expect(getGlobalRooDirectory()).toBe(path.join("/home/user", LEGACY_CONFIG_DIR_NAME))
		expect(getProjectRooDirectoryForCwd("/repo")).toBe(path.join("/repo", LEGACY_CONFIG_DIR_NAME))
	})
})
