import {
  getUpcomingEvents,
  createCalendarEvent,
  searchCalendarEvents,
  type CalendarEvent,
} from "../google-calendar";
import { isGoogleAuthenticated } from "../google-oauth";

/**
 * Google Calendar Function Calling Schemas and Executors
 */

// View upcoming events
export const viewCalendarSchema = {
  name: "view_calendar",
  description:
    "View upcoming events from the user's Google Calendar. Use this when the user asks about their schedule, what's coming up, or what they have planned.",
  parameters: {
    type: "object",
    properties: {
      max_results: {
        type: "number",
        description: "Maximum number of events to retrieve (default: 10)",
        default: 10,
      },
    },
    required: [],
  },
};

export async function executeViewCalendar(args: {
  max_results?: number;
}): Promise<string> {
  try {
    // Check if authenticated
    const authenticated = await isGoogleAuthenticated();
    if (!authenticated) {
      return "Error: Not connected to Google. Please go to Settings and connect your Google account first.";
    }

    const maxResults = args.max_results || 10;
    const events = await getUpcomingEvents(maxResults);

    if (events.length === 0) {
      return "No upcoming events found on your calendar.";
    }

    // Format events for AI
    let formatted = `## Upcoming Events (${events.length})\n\n`;
    events.forEach((event, index) => {
      formatted += `**${index + 1}. ${event.summary}**\n`;
      
      // Format date/time
      const start = event.start.dateTime || event.start.date;
      const end = event.end.dateTime || event.end.date;
      formatted += `When: ${start}`;
      if (end && end !== start) {
        formatted += ` to ${end}`;
      }
      formatted += `\n`;

      if (event.location) {
        formatted += `Where: ${event.location}\n`;
      }

      if (event.description) {
        formatted += `Description: ${event.description}\n`;
      }

      if (event.attendees && event.attendees.length > 0) {
        const attendeeList = event.attendees
          .map((a) => a.email)
          .join(", ");
        formatted += `Attendees: ${attendeeList}\n`;
      }

      formatted += `\n`;
    });

    return formatted;
  } catch (error: any) {
    console.error("[Calendar] View error:", error);
    return `Error viewing calendar: ${error.message || "Unknown error"}`;
  }
}

// Create calendar event
export const createEventSchema = {
  name: "create_calendar_event",
  description:
    "Create a new event on the user's Google Calendar. Use this when the user asks you to schedule something, create an event, or add something to their calendar.",
  parameters: {
    type: "object",
    properties: {
      summary: {
        type: "string",
        description: "Event title/summary (e.g., 'Team Meeting', 'Dentist Appointment')",
      },
      start_datetime: {
        type: "string",
        description:
          "Event start date and time in ISO 8601 format (e.g., '2024-12-25T14:00:00-05:00')",
      },
      end_datetime: {
        type: "string",
        description:
          "Event end date and time in ISO 8601 format (e.g., '2024-12-25T15:00:00-05:00')",
      },
      description: {
        type: "string",
        description: "Optional event description or notes",
      },
      location: {
        type: "string",
        description: "Optional event location (e.g., 'Conference Room A', '123 Main St')",
      },
      attendees: {
        type: "string",
        description: "Optional comma-separated list of attendee email addresses",
      },
    },
    required: ["summary", "start_datetime", "end_datetime"],
  },
};

export async function executeCreateEvent(args: {
  summary: string;
  start_datetime: string;
  end_datetime: string;
  description?: string;
  location?: string;
  attendees?: string;
}): Promise<string> {
  try {
    // Check if authenticated
    const authenticated = await isGoogleAuthenticated();
    if (!authenticated) {
      return "Error: Not connected to Google. Please go to Settings and connect your Google account first.";
    }

    // Parse attendees if provided
    const attendeeList = args.attendees
      ? args.attendees.split(",").map((email) => email.trim())
      : undefined;

    const event = await createCalendarEvent({
      summary: args.summary,
      startDateTime: args.start_datetime,
      endDateTime: args.end_datetime,
      description: args.description,
      location: args.location,
      attendees: attendeeList,
    });

    let response = `✓ Event created successfully!\n\n`;
    response += `**${event.summary}**\n`;
    response += `When: ${event.start.dateTime || event.start.date}\n`;
    if (event.location) {
      response += `Where: ${event.location}\n`;
    }
    if (event.htmlLink) {
      response += `\nView in Calendar: ${event.htmlLink}`;
    }

    return response;
  } catch (error: any) {
    console.error("[Calendar] Create error:", error);
    return `Error creating calendar event: ${error.message || "Unknown error"}`;
  }
}

// Search calendar events
export const searchCalendarSchema = {
  name: "search_calendar",
  description:
    "Search for specific events in the user's Google Calendar. Use this when the user wants to find events by keyword, date, or other criteria.",
  parameters: {
    type: "object",
    properties: {
      query: {
        type: "string",
        description: "Search query (searches event titles, descriptions, and locations)",
      },
      max_results: {
        type: "number",
        description: "Maximum number of results (default: 10)",
        default: 10,
      },
    },
    required: ["query"],
  },
};

export async function executeSearchCalendar(args: {
  query: string;
  max_results?: number;
}): Promise<string> {
  try {
    // Check if authenticated
    const authenticated = await isGoogleAuthenticated();
    if (!authenticated) {
      return "Error: Not connected to Google. Please go to Settings and connect your Google account first.";
    }

    const maxResults = args.max_results || 10;
    const events = await searchCalendarEvents(args.query, maxResults);

    if (events.length === 0) {
      return `No events found matching: ${args.query}`;
    }

    // Format results for AI
    let formatted = `## Calendar Search Results for "${args.query}" (${events.length})\n\n`;
    events.forEach((event, index) => {
      formatted += `**${index + 1}. ${event.summary}**\n`;
      formatted += `When: ${event.start.dateTime || event.start.date}\n`;
      if (event.location) {
        formatted += `Where: ${event.location}\n`;
      }
      formatted += `\n`;
    });

    return formatted;
  } catch (error: any) {
    console.error("[Calendar] Search error:", error);
    return `Error searching calendar: ${error.message || "Unknown error"}`;
  }
}
