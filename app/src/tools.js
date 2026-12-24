import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

// Path to the student data file, resolved from this module (not the CWD).
const dataPath = join(
  dirname(fileURLToPath(import.meta.url)),
  "..",
  "data",
  "students.json"
);

// Read and parse the student data file. Returns null on failure.
function readData() {
  try {
    return JSON.parse(readFileSync(dataPath, "utf8"));
  } catch {
    return null;
  }
}

// Write the data back to the file. Returns true on success.
function writeData(data) {
  try {
    writeFileSync(dataPath, JSON.stringify(data, null, 2) + "\n", "utf8");
    return true;
  } catch {
    return false;
  }
}

// Normalize a string for case- and accent-insensitive comparison.
function normalize(text) {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

// Validate that studentId is the integer id of an existing student.
// Returns the student, or an error object.
function requireStudent(data, studentId) {
  if (!Number.isInteger(studentId)) {
    return { error: "studentId must be an integer" };
  }
  const student = data.students.find((s) => s.id === studentId);
  if (!student) {
    return { error: "student not found" };
  }
  return student;
}

// Validate that a value is a non-empty string.
function isNonEmptyString(value) {
  return typeof value === "string" && value.trim() !== "";
}

// Find a student by name, ignoring case and accents ("julia" finds "Júlia").
export function get_student_by_name({ name } = {}) {
  try {
    if (!isNonEmptyString(name)) {
      return { error: "name must be a non-empty string" };
    }
    const data = readData();
    if (!data) {
      return { error: "could not read student data" };
    }
    const target = normalize(name);
    const student = data.students.find((s) => normalize(s.name) === target);
    if (!student) {
      return { error: "student not found" };
    }
    return student;
  } catch {
    return { error: "unexpected failure in get_student_by_name" };
  }
}

// Return only the pending tasks of a student.
export function get_pending_tasks({ studentId } = {}) {
  try {
    const data = readData();
    if (!data) {
      return { error: "could not read student data" };
    }
    const student = requireStudent(data, studentId);
    if (student.error) {
      return student;
    }
    const tasks = data.tasks.filter(
      (task) => task.studentId === studentId && task.status === "pending"
    );
    return { studentId, tasks };
  } catch {
    return { error: "unexpected failure in get_pending_tasks" };
  }
}

// Return the incidents of a student, newest first.
export function get_incidents({ studentId } = {}) {
  try {
    const data = readData();
    if (!data) {
      return { error: "could not read student data" };
    }
    const student = requireStudent(data, studentId);
    if (student.error) {
      return student;
    }
    const incidents = data.incidents
      .filter((incident) => incident.studentId === studentId)
      .sort((a, b) => new Date(b.date) - new Date(a.date));
    return { studentId, incidents };
  } catch {
    return { error: "unexpected failure in get_incidents" };
  }
}

// Add an incident for a student with the current date in ISO format.
export function add_incident({ studentId, text } = {}) {
  try {
    if (!isNonEmptyString(text)) {
      return { error: "text must be a non-empty string" };
    }
    const data = readData();
    if (!data) {
      return { error: "could not read student data" };
    }
    const student = requireStudent(data, studentId);
    if (student.error) {
      return student;
    }
    const incident = {
      studentId,
      text,
      date: new Date().toISOString(),
    };
    data.incidents.push(incident);
    if (!writeData(data)) {
      return { error: "could not write student data" };
    }
    return incident;
  } catch {
    return { error: "unexpected failure in add_incident" };
  }
}

// Build a draft message to the family contact of a student. Never sends anything.
export function create_family_message({ studentId, reason, tone } = {}) {
  try {
    if (!isNonEmptyString(reason)) {
      return { error: "reason must be a non-empty string" };
    }
    const effectiveTone = tone === undefined ? "amable" : tone;
    if (typeof effectiveTone !== "string" || effectiveTone.trim() === "") {
      return { error: "tone must be a non-empty string" };
    }
    const data = readData();
    if (!data) {
      return { error: "could not read student data" };
    }
    const student = requireStudent(data, studentId);
    if (student.error) {
      return student;
    }
    const body = [
      "Bon dia,",
      `Us escric per informar-vos sobre ${student.name} (${student.group}).`,
      `Motiu: ${reason}.`,
      `Si teniu qualsevol dubte, quedo a la vostra disposició.`,
      "",
      "Salutacions cordials,",
      "Equip docent",
    ].join("\n");
    return {
      to: student.familyContact,
      subject: `Assumpte: ${student.name} - ${reason}`,
      body,
    };
  } catch {
    return { error: "unexpected failure in create_family_message" };
  }
}

// Map of tool names to their implementations.
export const TOOLS = {
  get_student_by_name,
  get_pending_tasks,
  get_incidents,
  add_incident,
  create_family_message,
};

// Tool definitions for function calling (OpenAI chat completions format).
export const TOOL_DEFINITIONS = [
  {
    type: "function",
    function: {
      name: "get_student_by_name",
      description:
        "Find a student by name, ignoring case and accents. Use this first to obtain the studentId required by the other tools.",
      parameters: {
        type: "object",
        additionalProperties: false,
        properties: {
          name: {
            type: "string",
            description: "The student's name to search for.",
          },
        },
        required: ["name"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "get_pending_tasks",
      description:
        "List the pending tasks of a student. Requires the studentId obtained from get_student_by_name.",
      parameters: {
        type: "object",
        additionalProperties: false,
        properties: {
          studentId: {
            type: "integer",
            description:
              "The id of the student, obtained from get_student_by_name.",
          },
        },
        required: ["studentId"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "get_incidents",
      description:
        "List the incidents of a student, newest first. Requires the studentId obtained from get_student_by_name.",
      parameters: {
        type: "object",
        additionalProperties: false,
        properties: {
          studentId: {
            type: "integer",
            description:
              "The id of the student, obtained from get_student_by_name.",
          },
        },
        required: ["studentId"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "add_incident",
      description:
        "Add a new incident for a student with the current date. Requires the studentId obtained from get_student_by_name.",
      parameters: {
        type: "object",
        additionalProperties: false,
        properties: {
          studentId: {
            type: "integer",
            description:
              "The id of the student, obtained from get_student_by_name.",
          },
          text: {
            type: "string",
            description: "A short description of the incident.",
          },
        },
        required: ["studentId", "text"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "create_family_message",
      description:
        "Draft a message to the family contact of a student. It only returns a draft and never sends anything. Requires the studentId obtained from get_student_by_name.",
      parameters: {
        type: "object",
        additionalProperties: false,
        properties: {
          studentId: {
            type: "integer",
            description:
              "The id of the student, obtained from get_student_by_name.",
          },
          reason: {
            type: "string",
            description: "The reason for contacting the family.",
          },
          tone: {
            type: "string",
            description: "The tone of the message. Defaults to \"amable\".",
          },
        },
        required: ["studentId", "reason"],
      },
    },
  },
];