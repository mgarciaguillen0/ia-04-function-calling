import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

// Directory of this file, resolved from import.meta.url (not the current working directory).
const appDir = dirname(dirname(fileURLToPath(import.meta.url)));

/**
 * Load key=value settings from app/settings.env into process.env.
 * Blank lines and lines starting with "#" are ignored.
 * Surrounding quotes are stripped from values.
 */
export function loadEnvSettings() {
  const envPath = join(appDir, "settings.env");
  const content = readFileSync(envPath, "utf8");

  for (const line of content.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (trimmed === "" || trimmed.startsWith("#")) {
      continue;
    }

    const separatorIndex = trimmed.indexOf("=");
    if (separatorIndex === -1) {
      continue;
    }

    const key = trimmed.slice(0, separatorIndex).trim();
    const value = trimmed.slice(separatorIndex + 1).trim().replace(/^"(.*)"$/, "$1");
    process.env[key] = value;
  }
}

loadEnvSettings();
console.log("Function calling CLI demo");