import { searchFunctionSchema, executeSearchFunction } from "./search";

/**
 * Function Calling Orchestrator
 * Manages available functions and execution
 */

import {
  readGmailSchema,
  executeReadGmail,
  sendGmailSchema,
  executeSendGmail,
  searchGmailSchema,
  executeSearchGmail,
} from "./functions/gmail";

import {
  viewCalendarSchema,
  executeViewCalendar,
  createEventSchema,
  executeCreateEvent,
  searchCalendarSchema,
  executeSearchCalendar,
} from "./functions/calendar";

import {
  listVaultSchema,
  executeListVault,
  readVaultFileSchema,
  executeReadVaultFile,
  deleteVaultFileSchema,
  executeDeleteVaultFile,
} from "./functions/drive";

import {
  searchMemorySchema,
  executeSearchMemory,
  getAllMemoriesSchema,
  executeGetAllMemories,
  saveExperienceSchema,
  executeSaveExperience,
  saveNotebookSchema,
  executeSaveNotebook,
} from "./functions/memory";

// Available functions registry
export const AVAILABLE_FUNCTIONS = {
  web_search: {
    schema: searchFunctionSchema,
    execute: executeSearchFunction,
  },
  read_gmail: {
    schema: readGmailSchema,
    execute: executeReadGmail,
  },
  send_gmail: {
    schema: sendGmailSchema,
    execute: executeSendGmail,
  },
  search_gmail: {
    schema: searchGmailSchema,
    execute: executeSearchGmail,
  },
  view_calendar: {
    schema: viewCalendarSchema,
    execute: executeViewCalendar,
  },
  create_calendar_event: {
    schema: createEventSchema,
    execute: executeCreateEvent,
  },
  search_calendar: {
    schema: searchCalendarSchema,
    execute: executeSearchCalendar,
  },
  list_vault_files: {
    schema: listVaultSchema,
    execute: executeListVault,
  },
  read_vault_file: {
    schema: readVaultFileSchema,
    execute: executeReadVaultFile,
  },
  delete_vault_file: {
    schema: deleteVaultFileSchema,
    execute: executeDeleteVaultFile,
  },
  search_memory: {
    schema: searchMemorySchema,
    execute: executeSearchMemory,
  },
  get_all_memories: {
    schema: getAllMemoriesSchema,
    execute: executeGetAllMemories,
  },
  save_experience: {
    schema: saveExperienceSchema,
    execute: executeSaveExperience,
  },
  save_to_notebook: {
    schema: saveNotebookSchema,
    execute: executeSaveNotebook,
  },
};

// Get all function schemas for API
export function getAllFunctionSchemas(): any[] {
  return Object.values(AVAILABLE_FUNCTIONS).map((fn) => ({
    type: "function",
    function: fn.schema,
  }));
}

// Execute a function call
export async function executeFunction(functionName: string, args: any): Promise<string> {
  const func = AVAILABLE_FUNCTIONS[functionName as keyof typeof AVAILABLE_FUNCTIONS];

  if (!func) {
    console.error(`[FunctionCalling] Unknown function: ${functionName}`);
    return `Error: Function "${functionName}" not found.`;
  }

  try {
    console.log(`[FunctionCalling] Executing ${functionName} with args:`, args);
    const result = await func.execute(args);
    console.log(`[FunctionCalling] ${functionName} completed`);
    return result;
  } catch (error) {
    console.error(`[FunctionCalling] Error executing ${functionName}:`, error);
    return `Error executing ${functionName}: ${error}`;
  }
}

// Check if response contains tool calls (OpenRouter format)
export function hasToolCalls(response: any): boolean {
  return !!(
    response.choices?.[0]?.message?.tool_calls &&
    response.choices[0].message.tool_calls.length > 0
  );
}

// Extract tool calls from OpenRouter response
export function extractToolCalls(response: any): Array<{ id: string; name: string; arguments: any }> {
  const toolCalls = response.choices?.[0]?.message?.tool_calls || [];
  return toolCalls.map((tc: any) => ({
    id: tc.id,
    name: tc.function.name,
    arguments: typeof tc.function.arguments === "string"
      ? JSON.parse(tc.function.arguments)
      : tc.function.arguments,
  }));
}

// Check if Gemini response contains function calls
export function hasGeminiFunctionCalls(response: any): boolean {
  return !!(
    response.candidates?.[0]?.content?.parts?.some((part: any) => part.functionCall)
  );
}

// Extract function calls from Gemini response
export function extractGeminiFunctionCalls(response: any): Array<{ name: string; arguments: any }> {
  const parts = response.candidates?.[0]?.content?.parts || [];
  return parts
    .filter((part: any) => part.functionCall)
    .map((part: any) => ({
      name: part.functionCall.name,
      arguments: part.functionCall.args || {},
    }));
}
