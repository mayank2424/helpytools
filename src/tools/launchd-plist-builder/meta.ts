import type { ToolMeta } from '../../kit/types';

export const meta: ToolMeta = {
  slug: 'launchd-plist-builder',
  added: '2026-12-02',
  name: 'launchd plist builder',
  category: 'mac',
  summary: 'Build a LaunchAgent plist from a form with live XML that passes plutil, get the launchctl commands, or paste a plist to hear what it does.',
  keywords: ['launchd', 'launchagent', 'launchctl', 'plist', 'cron mac', 'schedule', 'startcalendarinterval', 'background job', 'login item', 'daemon', 'bootstrap'],
  wave: 1,
  steps: [
    'Fill in the label, the program and when it should run.',
    'Copy or download the plist and save it in ~/Library/LaunchAgents.',
    'Run the launchctl bootstrap command to load it. Use Explain to read any plist you find.',
  ],
  faq: [
    { q: 'Why does my agent say command not found?', a: 'launchd starts programs without your shell, so it does not read .zshrc or Homebrew\'s PATH. Use the program\'s full path (which shows it) or set PATH under EnvironmentVariables.' },
    { q: 'What happens if my Mac is asleep at the scheduled time?', a: 'For StartCalendarInterval, the launchd.plist manual says the job runs the next time the Mac wakes. A StartInterval run that falls during sleep is skipped.' },
    { q: 'Should I use launchctl load?', a: 'load and unload still work but the launchctl manual calls them legacy. bootstrap and bootout with the gui/ domain are the current way for agents.' },
  ],
};
