import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

// Directory of this file, resolved from import.meta.url (not the current working directory).
const appDir = dirname(dirname(fileURLToPath(import.meta.url)));
const dataPath = join(appDir, "data", "students.json");

/**
 * Read and parse the students data file. Returns null if it cannot be read.
 */
function loadData() {
  try {
    return JSON.parse(readFileSync(dataPath, "utf8"));
  } catch {
    return null;
  }
}

/**
 * Persist the data object back to the students data file.
 */
function saveData(data) {
  writeFileSync(dataPath, JSON.stringify(data, null, 2) + "\n", "utf8");
}

/**
 * Check that studentId is an integer matching an existing student.
 * Returns the student object, or null when invalid.
 */
function findStudent(data, studentId) {
  if (!Number.isInteger(studentId)) {
    return null;
  }
  return data.students.find((student) => student.id === studentId) ?? null;
}

/**
 * Find a student by name, ignoring case.
 */
export function get_student_by_name({ name }) {
  const data = loadData();
  if (!data) {
    return { error: "could not read student data" };
  }
  if (typeof name !== "string" || name.trim() === "") {
    return { error: "name must be a non-empty string" };
  }
  const student = data.students.find(
    (candidate) => candidate.name.toLowerCase() === name.trim().toLowerCase()
  );
  if (!student) {
    return { error: "student not found" };
  }
  return student;
}

/**
 * Return the pending tasks of a student.
 */
export function get_pending_tasks({ studentId }) {
  const data = loadData();
  if (!data) {
    return { error: "could not read student data" };
  }
  const student = findStudent(data, studentId);
  if (!student) {
    return { error: "student not found" };
  }
  const tasks = data.tasks.filter(
    (task) => task.studentId === studentId && task.status === "pending"
  );
  return { studentId, tasks };
}

/**
 * Return the incidents of a student, newest first.
 */
export function get_incidents({ studentId }) {
  const data = loadData();
  if (!data) {
    return { error: "could not read student data" };
  }
  const student = findStudent(data, studentId);
  if (!student) {
    return { error: "student not found" };
  }
  const incidents = data.incidents
    .filter((incident) => incident.studentId === studentId)
    .sort((a, b) => new Date(b.date) - new Date(a.date));
  return { studentId, incidents };
}

/**
 * Add a new incident to a student and persist it.
 */
export function add_incident({ studentId, text }) {
  const data = loadData();
  if (!data) {
    return { error: "could not read student data" };
  }
  const student = findStudent(data, studentId);
  if (!student) {
    return { error: "student not found" };
  }
  if (typeof text !== "string" || text.trim() === "") {
    return { error: "text must be a non-empty string" };
  }
  const incident = { studentId, text, date: new Date().toISOString() };
  data.incidents.push(incident);
  saveData(data);
  return incident;
}

/**
 * Build a draft message to the family contact of a student. Never sends anything.
 */
export function create_family_message({ studentId, reason, tone }) {
  const data = loadData();
  if (!data) {
    return { error: "could not read student data" };
  }
  const student = findStudent(data, studentId);
  if (!student) {
    return { error: "student not found" };
  }
  if (typeof reason !== "string" || reason.trim() === "") {
    return { error: "reason must be a non-empty string" };
  }
  const messageTone = tone === undefined ? "amable" : tone;
  const body = [
    "Bon dia,",
    "",
    `Em poso en contacte amb vós amb un to ${messageTone} pel motiu següent: ${reason}.`,
    "",
    "Quedo a la vostra disposició per a qualsevol dubte.",
    "",
    "Ben cordialment,"
  ].join("\n");
  return {
    to: student.familyContact,
    subject: `${student.name} - ${reason}`,
    body
  };
}

/**
 * Map of tool name to function, for function calling.
 */
export const TOOLS = {
  get_student_by_name,
  get_pending_tasks,
  get_incidents,
  add_incident,
  create_family_message
};

/**
 * Function calling definitions, one entry per tool.
 */
export const TOOL_DEFINITIONS = [
  {
    type: "function",
    function: {
      name: "get_student_by_name",
      description:
        "Look up a student by name (case-insensitive). Use this first to find a student and get their id, which the other tools need as studentId. Returns the student object or an error.",
      parameters: {
        type: "object",
        additionalProperties: false,
        properties: {
          name: {
            type: "string",
            description: "The name of the student to look up."
          }
        },
        required: ["name"]
      }
    }
  },
  {
    type: "function",
    function: {
      name: "get_pending_tasks",
      description:
        "List the pending tasks of a student. Use this when you need to know what work a student still has to hand in. The studentId is the id of an existing student, obtained with get_student_by_name.",
      parameters: {
        type: "object",
        additionalProperties: false,
        properties: {
          studentId: {
            type: "integer",
            description: "The id of the student, obtained with get_student_by_name."
          }
        },
        required: ["studentId"]
      }
    }
  },
  {
    type: "function",
    function: {
      name: "get_incidents",
      description:
        "List the incidents of a student, newest first. Use this when you need to review what has happened to a student. The studentId is the id of an existing student, obtained with get_student_by_name.",
      parameters: {
        type: "object",
        additionalProperties: false,
        properties: {
          studentId: {
            type: "integer",
            description: "The id of the student, obtained with get_student_by_name."
          }
        },
        required: ["studentId"]
      }
    }
  },
  {
    type: "function",
    function: {
      name: "add_incident",
      description:
        "Record a new incident for a student and save it. Use this when something notable happens to a student and it should be logged. The studentId is the id of an existing student, obtained with get_student_by_name.",
      parameters: {
        type: "object",
        additionalProperties: false,
        properties: {
          studentId: {
            type: "integer",
            description: "The id of the student, obtained with get_student_by_name."
          },
          text: {
            type: "string",
            description: "A short description of the incident."
          }
        },
        required: ["studentId", "text"]
      }
    }
  },
  {
    type: "function",
    function: {
      name: "create_family_message",
      description:
        "Draft a message to the family contact of a student. Use this when the family needs to be informed about something. It only returns a draft and never sends anything. The studentId is the id of an existing student, obtained with get_student_by_name.",
      parameters: {
        type: "object",
        additionalProperties: false,
        properties: {
          studentId: {
            type: "integer",
            description: "The id of the student, obtained with get_student_by_name."
          },
          reason: {
            type: "string",
            description: "The reason for contacting the family."
          },
          tone: {
            type: "string",
            description: "The tone of the message. Optional, defaults to \"amable\"."
          }
        },
        required: ["studentId", "reason"]
      }
    }
  }
];