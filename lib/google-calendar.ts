import { getAccessToken } from "./google-oauth";

const CALENDAR_API_BASE = "https://www.googleapis.com/calendar/v3";

export interface CalendarEvent {
  id: string;
  summary: string;
  description?: string;
  start: {
    dateTime?: string;
    date?: string;
    timeZone?: string;
  };
  end: {
    dateTime?: string;
    date?: string;
    timeZone?: string;
  };
  location?: string;
  attendees?: Array<{
    email: string;
    displayName?: string;
    responseStatus?: string;
  }>;
  htmlLink?: string;
}

/**
 * Get upcoming calendar events
 */
export async function getUpcomingEvents(
  maxResults: number = 10,
  timeMin?: string
): Promise<CalendarEvent[]> {
  try {
    const accessToken = await getAccessToken();
    if (!accessToken) {
      throw new Error("Not authenticated with Google");
    }

    const now = timeMin || new Date().toISOString();
    const url = `${CALENDAR_API_BASE}/calendars/primary/events?` +
      `timeMin=${encodeURIComponent(now)}&` +
      `maxResults=${maxResults}&` +
      `singleEvents=true&` +
      `orderBy=startTime`;

    const response = await fetch(url, {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    });

    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.error?.message || "Failed to fetch events");
    }

    const data = await response.json();
    return data.items || [];
  } catch (error) {
    console.error("[Google Calendar] Failed to get events:", error);
    throw error;
  }
}

/**
 * Create a new calendar event
 */
export async function createCalendarEvent(event: {
  summary: string;
  description?: string;
  startDateTime: string;
  endDateTime: string;
  location?: string;
  attendees?: string[];
  timeZone?: string;
}): Promise<CalendarEvent> {
  try {
    const accessToken = await getAccessToken();
    if (!accessToken) {
      throw new Error("Not authenticated with Google");
    }

    const eventData: any = {
      summary: event.summary,
      description: event.description,
      start: {
        dateTime: event.startDateTime,
        timeZone: event.timeZone || "America/New_York",
      },
      end: {
        dateTime: event.endDateTime,
        timeZone: event.timeZone || "America/New_York",
      },
    };

    if (event.location) {
      eventData.location = event.location;
    }

    if (event.attendees && event.attendees.length > 0) {
      eventData.attendees = event.attendees.map((email) => ({ email }));
    }

    const response = await fetch(
      `${CALENDAR_API_BASE}/calendars/primary/events`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(eventData),
      }
    );

    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.error?.message || "Failed to create event");
    }

    return await response.json();
  } catch (error) {
    console.error("[Google Calendar] Failed to create event:", error);
    throw error;
  }
}

/**
 * Update an existing calendar event
 */
export async function updateCalendarEvent(
  eventId: string,
  updates: {
    summary?: string;
    description?: string;
    startDateTime?: string;
    endDateTime?: string;
    location?: string;
    timeZone?: string;
  }
): Promise<CalendarEvent> {
  try {
    const accessToken = await getAccessToken();
    if (!accessToken) {
      throw new Error("Not authenticated with Google");
    }

    const eventData: any = {};

    if (updates.summary) eventData.summary = updates.summary;
    if (updates.description) eventData.description = updates.description;
    if (updates.location) eventData.location = updates.location;

    if (updates.startDateTime) {
      eventData.start = {
        dateTime: updates.startDateTime,
        timeZone: updates.timeZone || "America/New_York",
      };
    }

    if (updates.endDateTime) {
      eventData.end = {
        dateTime: updates.endDateTime,
        timeZone: updates.timeZone || "America/New_York",
      };
    }

    const response = await fetch(
      `${CALENDAR_API_BASE}/calendars/primary/events/${eventId}`,
      {
        method: "PATCH",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(eventData),
      }
    );

    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.error?.message || "Failed to update event");
    }

    return await response.json();
  } catch (error) {
    console.error("[Google Calendar] Failed to update event:", error);
    throw error;
  }
}

/**
 * Delete a calendar event
 */
export async function deleteCalendarEvent(eventId: string): Promise<void> {
  try {
    const accessToken = await getAccessToken();
    if (!accessToken) {
      throw new Error("Not authenticated with Google");
    }

    const response = await fetch(
      `${CALENDAR_API_BASE}/calendars/primary/events/${eventId}`,
      {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
      }
    );

    if (!response.ok && response.status !== 204) {
      const error = await response.json();
      throw new Error(error.error?.message || "Failed to delete event");
    }
  } catch (error) {
    console.error("[Google Calendar] Failed to delete event:", error);
    throw error;
  }
}

/**
 * Search calendar events
 */
export async function searchCalendarEvents(
  query: string,
  maxResults: number = 10
): Promise<CalendarEvent[]> {
  try {
    const accessToken = await getAccessToken();
    if (!accessToken) {
      throw new Error("Not authenticated with Google");
    }

    const url = `${CALENDAR_API_BASE}/calendars/primary/events?` +
      `q=${encodeURIComponent(query)}&` +
      `maxResults=${maxResults}&` +
      `singleEvents=true&` +
      `orderBy=startTime`;

    const response = await fetch(url, {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    });

    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.error?.message || "Failed to search events");
    }

    const data = await response.json();
    return data.items || [];
  } catch (error) {
    console.error("[Google Calendar] Failed to search events:", error);
    throw error;
  }
}
