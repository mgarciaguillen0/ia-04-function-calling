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

// System message that sets the assistant behavior.
const SYSTEM_MESSAGE = {
  role: "system",
  content:
    "You are an assistant for a teacher using a command-line student management demo. The user may write in Catalan, Spanish, or English. Always answer in the same language as the user. You cannot access school data directly. You can only request the available functions. Use function calling when you need student information, pending tasks, incidents, or family message drafts. Never invent student data. Never say that an email has been sent. Only prepare draft messages."
};

// Read the user question from the command line arguments.
const userMessage = process.argv.slice(2).join(" ");
if (userMessage.trim() === "") {
  console.log('Usage: npm start -- "question"');
  process.exit(0);
}

console.log("\nUSER MESSAGE");
console.log(userMessage);

// Conversation: system message plus the user question. Tool results are appended below.
const messages = [ SYSTEM_MESSAGE, { role: "user", content: userMessage } ];

// Function calling loop: call the model, run any tool calls, send results back, repeat.
const MAX_MODEL_CALLS = 5;
let modelCalls = 0;

while (true) {
  if (modelCalls >= MAX_MODEL_CALLS) {
    console.error(`\nError: reached the maximum of ${MAX_MODEL_CALLS} model calls without a final answer.`);
    process.exit(1);
  }
  modelCalls++;

  const message = await callModel(messages);

  if (message.tool_calls) {
    // Add the assistant message (with its tool calls) to the conversation once.
    messages.push(message);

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

      // Send the tool result back to the model.
      messages.push({
        role: "tool",
        tool_call_id: toolCall.id,
        content: JSON.stringify(result)
      });

      console.log("\nTOOL RESULT SENT BACK TO MODEL");
      console.log(JSON.stringify(result, null, 2));
    }

    // Loop back to call the model again with the tool results.
    continue;
  }

  // The first response without tool calls is the final answer.
  console.log("\nFINAL MODEL RESPONSE");
  console.log(message.content);
  break;
}