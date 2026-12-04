import type { ToolContext } from '../../kit/types';
import { h } from '../../kit/dom';
import { css, commandGuide, sources, prose, CLEANER_LINE } from '../diskdebt/mackit';
import { XCODE_ITEMS } from './logic';

export function mount(root: HTMLElement, _ctx: ToolContext) {
  root.append(
    css('xcode-space'),
    h('section', { class: 'panel stack' },
      h('h2', { class: 'mk-h2' }, 'Where Xcode keeps its gigabytes'),
      prose(
        'Xcode stores build products, simulators, device symbols and archives in your Library folder, and none of it shows up as an app in Storage settings. Below is what each one is, whether it is safe to clear, and the Terminal commands to measure it first.',
        'Quit Xcode and the Simulator before clearing anything.',
      )),
    commandGuide({
      items: XCODE_ITEMS.map((i) => ({ ...i, body: i.text })),
      listLabel: 'Xcode folders',
      actLabel: 'Clear',
      measurePreamble: ['# Measure first. These commands only read.'],
      actPreamble: ['# Quit Xcode and the Simulator first.'],
    }),
    h('p', { class: 'notice' }, CLEANER_LINE),
    sources([
      { label: 'Apple: Xcode Help, Derived data location', href: 'https://help.apple.com/xcode/mac/current/en.lproj/deva52afe8a4.html' },
      { label: 'Apple: Downloading and installing additional Xcode components', href: 'https://developer.apple.com/documentation/xcode/downloading-and-installing-additional-xcode-components' },
      { label: 'Apple Developer Forums: freeing space used by Xcode and the Simulator', href: 'https://developer.apple.com/forums/thread/812408' },
      { label: 'The built-in help: xcrun simctl help delete and xcrun simctl help runtime (read on Xcode 27.2)' },
    ]),
  );
}
