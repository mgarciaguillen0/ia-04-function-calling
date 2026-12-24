import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { callModel } from "./llm.js";
import { TOOLS } from "./tools.js";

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

// System message that defines the assistant's behavior.
const SYSTEM_MESSAGE = {
  role: "system",
  content:
    "You are an assistant for a teacher using a command-line student management demo. The user may write in Catalan, Spanish, or English. Always answer in the same language as the user. You cannot access school data directly. You can only request the available functions. Use function calling when you need student information, pending tasks, incidents, or family message drafts. Never invent student data. Never say that an email has been sent. Only prepare draft messages.",
};

// Conversation so far.
const messages = [
  SYSTEM_MESSAGE,
  { role: "user", content: "Quines tasques pendents té la Júlia?" },
];

// Send the conversation to the model once.
const message = await callModel(messages);

// Handle tool calls or a plain text answer.
if (message.tool_calls) {
  for (const toolCall of message.tool_calls) {
    const name = toolCall.function.name;
    const rawArguments = toolCall.function.arguments;

    console.log("\nTOOL CALL DETECTED");
    console.log(name);
    console.log(rawArguments);

    // Parse the arguments; invalid JSON becomes an error result.
    let args;
    try {
      args = JSON.parse(rawArguments);
    } catch {
      args = { error: "invalid JSON arguments" };
    }

    // Execute the tool; unknown names become an error result.
    let result;
    if (name in TOOLS) {
      result = TOOLS[name](args);
    } else {
      result = { error: "unknown function" };
    }

    console.log("\nFUNCTION EXECUTED");
    console.log(JSON.stringify(result, null, 2));
  }
} else {
  console.log("\nmessage.content:");
  console.log(message.content);
}