import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  get_student_by_name,
  get_pending_tasks,
  get_incidents,
  create_family_message,
} from "./tools.js";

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

// Call the local tools directly (no model involved) and print each result.
console.log("\nget_student_by_name({ name: \"Júlia\" }):");
console.log(JSON.stringify(get_student_by_name({ name: "Júlia" }), null, 2));

console.log("\nget_pending_tasks({ studentId: 1 }):");
console.log(JSON.stringify(get_pending_tasks({ studentId: 1 }), null, 2));

console.log("\nget_incidents({ studentId: 2 }):");
console.log(JSON.stringify(get_incidents({ studentId: 2 }), null, 2));

console.log("\ncreate_family_message({ studentId: 1, reason: \"tasques pendents\" }):");
console.log(
  JSON.stringify(
    create_family_message({ studentId: 1, reason: "tasques pendents" }),
    null,
    2
  )
);

console.log("\nget_pending_tasks({ studentId: 99 }):");
console.log(JSON.stringify(get_pending_tasks({ studentId: 99 }), null, 2));