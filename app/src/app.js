import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  get_student_by_name,
  get_pending_tasks,
  get_incidents,
  create_family_message
} from "./tools.js";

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

// Call the tools directly (no model) and print each result.
console.log("\nget_student_by_name({ name: \"Júlia\" }):");
console.log(get_student_by_name({ name: "Júlia" }));

console.log("\nget_pending_tasks({ studentId: 1 }):");
console.log(get_pending_tasks({ studentId: 1 }));

console.log("\nget_incidents({ studentId: 2 }):");
console.log(get_incidents({ studentId: 2 }));

console.log("\ncreate_family_message({ studentId: 1, reason: \"tasques pendents\" }):");
console.log(create_family_message({ studentId: 1, reason: "tasques pendents" }));

console.log("\nget_pending_tasks({ studentId: 99 }):");
console.log(get_pending_tasks({ studentId: 99 }));

// System message and conversation so far (no model call yet).
const SYSTEM_MESSAGE = {
  role: "system",
  content:
    "You are an assistant for a teacher using a command-line student management demo. The user may write in Catalan, Spanish, or English. Always answer in the same language as the user. You cannot access school data directly. You can only request the available functions. Use function calling when you need student information, pending tasks, incidents, or family message drafts. Never invent student data. Never say that an email has been sent. Only prepare draft messages."
};

const messages = [ SYSTEM_MESSAGE, { role: "user", content: "Quines tasques pendents té la Júlia?" } ];

console.log("\nmessages:");
console.log(JSON.stringify(messages, null, 2));