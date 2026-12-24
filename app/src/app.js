import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

// Load environment variables from app/settings.env into process.env.
// The path is resolved relative to this module, not the current working directory.
function loadEnvSettings() {
  const settingsPath = join(
    dirname(fileURLToPath(import.meta.url)),
    "..",
    "settings.env"
  );
  const content = readFileSync(settingsPath, "utf8");

  for (const line of content.split(/\r?\n/)) {
    const trimmed = line.trim();

    // Skip empty lines and comments.
    if (trimmed === "" || trimmed.startsWith("#")) {
      continue;
    }

    const separatorIndex = trimmed.indexOf("=");
    if (separatorIndex === -1) {
      continue;
    }

    const key = trimmed.slice(0, separatorIndex).trim();
    const value = trimmed
      .slice(separatorIndex + 1)
      .trim()
      .replace(/^"(.*)"$/, "$1");

    process.env[key] = value;
  }
}

loadEnvSettings();

console.log("Function calling CLI demo");