import type { ToolMeta } from '../../kit/types';

export const meta: ToolMeta = {
  slug: 'calendar-event-generator',
  added: '2026-12-02',
  name: 'Calendar event generator',
  category: 'everyday',
  summary: 'Make an .ics calendar invite file with time zone, all day, repeat and reminder options, plus an add to Google Calendar link.',
  keywords: ['ics', 'ical', 'calendar invite', 'add to calendar', 'icalendar', 'event file', 'google calendar link', 'outlook invite', 'calendar file', 'vcs'],
  outputs: ['text/calendar'],
  wave: 1,
  steps: [
    'Fill in the title, the time and the time zone, or tick All day.',
    'Add a location, description, reminder or repeat if you need them.',
    'Create the .ics file to share or open, or use the Google Calendar link.',
  ],
  faq: [
    { q: 'Which calendars can open the file?', a: 'Any app that reads the iCalendar format (RFC 5545), including Apple Calendar, Outlook and Google Calendar (import it in settings, or open it from an email).' },
    { q: 'How are time zones handled?', a: 'Timed events are written with the time zone name (such as Europe/London) and a matching time zone block, so a calendar shows the right local time for everyone, including across daylight saving changes. UTC events are written in UTC.' },
    { q: 'Does the Google Calendar link send my event anywhere?', a: 'Only if you click it: it opens Google Calendar in a new tab with the details in the link. The .ics file is made entirely on your device.' },
  ],
};
