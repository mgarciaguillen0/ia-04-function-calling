import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { TOOLS } from "./tools.js";
import { callModel } from "./llm.js";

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

// System message and conversation so far.
const SYSTEM_MESSAGE = {
  role: "system",
  content:
    "You are an assistant for a teacher using a command-line student management demo. The user may write in Catalan, Spanish, or English. Always answer in the same language as the user. You cannot access school data directly. You can only request the available functions. Use function calling when you need student information, pending tasks, incidents, or family message drafts. Never invent student data. Never say that an email has been sent. Only prepare draft messages."
};

const messages = [ SYSTEM_MESSAGE, { role: "user", content: "Quines tasques pendents té la Júlia?" } ];

// Call the model once.
const message = await callModel(messages);

// If the model requested tool calls, execute each one locally.
if (message.tool_calls) {
  for (const toolCall of message.tool_calls) {
    const name = toolCall.function.name;
    const rawArguments = toolCall.function.arguments;

    console.log("\nTOOL CALL DETECTED");
    console.log(JSON.stringify({ name, arguments: rawArguments }, null, 2));

    let result;
    let args;
    try {
      args = JSON.parse(rawArguments);
    } catch {
      result = { error: "invalid JSON arguments" };
    }

    if (result === undefined) {
      if (typeof TOOLS[name] === "function") {
        result = TOOLS[name](args);
      } else {
        result = { error: "unknown function" };
      }
    }

    console.log("\nFUNCTION EXECUTED");
    console.log(JSON.stringify(result, null, 2));
  }
} else {
  console.log("\nmessage.content:");
  console.log(message.content);
}