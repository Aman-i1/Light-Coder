/**
 * Canonical names for Light Coder's on-disk configuration files and directories.
 *
 * Light Coder is an independent extension derived from Roo Code, so it uses its
 * own `.lightcoder` namespace. The `LEGACY_*` names are the Roo Code equivalents
 * and are still read (never written) so that projects already configured for Roo
 * Code keep working without any user action. See `resolveConfigDir` /
 * `resolveConfigFilePath` in `src/services/roo-config/index.ts` for the
 * resolution order.
 *
 * This module is intentionally dependency-free (no `fs`, no `vscode`) so it can
 * also be imported from the webview via the `@roo/*` alias.
 */

/** Project-local and global configuration directory, e.g. `<cwd>/.lightcoder`. */
export const CONFIG_DIR_NAME = ".lightcoder"
/** Roo Code's configuration directory, read for backwards compatibility. */
export const LEGACY_CONFIG_DIR_NAME = ".roo"

/** Project-local custom modes file. */
export const MODES_FILE_NAME = ".lightcodermodes"
/** Roo Code's custom modes file, read for backwards compatibility. */
export const LEGACY_MODES_FILE_NAME = ".roomodes"

/** Access-control file, `.gitignore` syntax. */
export const IGNORE_FILE_NAME = ".lightcoderignore"
/** Roo Code's ignore file, read for backwards compatibility. */
export const LEGACY_IGNORE_FILE_NAME = ".rooignore"

/** Write-protection file (reserved for future use). */
export const PROTECTED_FILE_NAME = ".lightcoderprotected"
/** Roo Code's write-protection file. */
export const LEGACY_PROTECTED_FILE_NAME = ".rooprotected"

/** Legacy flat rules file, superseded by `<CONFIG_DIR_NAME>/rules/`. */
export const RULES_FILE_NAME = ".lightcoderrules"
/** Roo Code's flat rules file, read for backwards compatibility. */
export const LEGACY_RULES_FILE_NAME = ".roorules"

/**
 * Every configuration directory name Light Coder reads from, most preferred
 * first. Used for file watchers and protected-path matching, where all
 * candidates must be covered regardless of which one currently exists.
 */
export const CONFIG_DIR_NAMES = [CONFIG_DIR_NAME, LEGACY_CONFIG_DIR_NAME] as const
