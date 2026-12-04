import type { ToolMeta } from '../../kit/types';

export const meta: ToolMeta = {
  slug: 'user-agent-parser',
  added: '2026-12-02',
  name: 'User agent parser',
  category: 'dev',
  summary: 'Read a user agent string as browser, engine, operating system, device and CPU, and spot bots and crawlers. Starts with your own browser.',
  keywords: ['user agent', 'ua parser', 'what is my user agent', 'my browser', 'browser detection', 'useragent string', 'detect os', 'device detection', 'bot detection', 'crawler', 'parse user agent'],
  wave: 1,
  steps: [
    'The box starts with your own browser\'s user agent. Paste any other one to read it instead.',
    'See the browser, engine, operating system, device and CPU it claims, and whether it looks like a bot.',
    'Copy the details as JSON or download them.',
  ],
  faq: [
    { q: 'Why does my Mac show macOS 10.15.7?', a: 'Browsers now freeze parts of the user agent for privacy. Safari, Chrome and Firefox on a Mac report 10.15.7 whatever version you run, and Windows 11 reports itself as Windows NT 10.0, so the string alone cannot tell them apart.' },
    { q: 'Can a user agent be faked?', a: 'Yes. It is just a header the browser sends, and anyone can change it. Treat what it says as a claim, not a fact.' },
    { q: 'What does it use?', a: 'The open source ua-parser-js library, with its bot, crawler and command line tool extensions, running in your browser.' },
  ],
};
