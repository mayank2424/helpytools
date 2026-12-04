/** Xcode space: what each folder is and the commands to measure or clear it. Data only, no DOM. */

export const XC = {
  derived: '"$HOME/Library/Developer/Xcode/DerivedData"',
  archives: '"$HOME/Library/Developer/Xcode/Archives"',
  deviceSupport: '"$HOME/Library/Developer/Xcode/iOS DeviceSupport"',
  coreSim: '"$HOME/Library/Developer/CoreSimulator"',
  caches: '"$HOME/Library/Caches/com.apple.dt.Xcode"',
};

export interface XItem {
  id: string;
  title: string;
  path?: string;
  level: 'safe' | 'look' | 'keep' | 'info';
  levelText: string;
  text: string[];
  measure: string[];
  act: string[];
  checked?: boolean;
}

export const XCODE_ITEMS: XItem[] = [
  {
    id: 'derived', title: 'DerivedData', path: '~/Library/Developer/Xcode/DerivedData', level: 'safe', levelText: 'Safe to clear',
    text: [
      'Apple describes it as the place Xcode keeps project indexes, logs and build products for all your projects.',
      'Clearing it is safe: Xcode rebuilds what it needs. The next build and the first index of each project take longer.',
    ],
    measure: [`du -sh ${XC.derived}`],
    act: [`rm -rf ${XC.derived}`],
  },
  {
    id: 'sims', title: 'Simulators for old Xcode versions', path: 'xcrun simctl delete unavailable', level: 'safe', levelText: 'Safe to clear',
    text: [
      'simctl can delete simulator devices that are not supported by the current Xcode SDK, for example ones left behind by an older Xcode.',
      'It does not touch simulators you can still run.',
    ],
    measure: ['xcrun simctl list devices'],
    act: ['xcrun simctl delete unavailable'],
  },
  {
    id: 'runtimes', title: 'Simulator runtimes', path: 'xcrun simctl runtime list', level: 'look', levelText: 'Worth a look',
    text: [
      'Each iOS, watchOS, tvOS or visionOS simulator runtime is a large download. You can remove ones you no longer test on in Xcode > Settings > Components, or with simctl.',
      'Start with a dry run: it prints what would be deleted without deleting anything. You can download a runtime again later.',
    ],
    measure: ['xcrun simctl runtime list'],
    act: ['# Dry run first: prints what would go, deletes nothing. Change 90 to suit you.', 'xcrun simctl runtime delete --notUsedSinceDays 90 --dry-run', '# Then, if the list looks right:', 'xcrun simctl runtime delete --notUsedSinceDays 90'],
  },
  {
    id: 'devsupport', title: 'iOS DeviceSupport', path: '~/Library/Developer/Xcode/iOS DeviceSupport', level: 'look', levelText: 'Worth a look',
    text: [
      'One folder per iOS version of a device you have connected for debugging. Delete the versions you no longer debug on.',
      'If you connect a device on that version again, Xcode prepares it again, which takes a while.',
    ],
    measure: [`du -sh ${XC.deviceSupport}/* 2>/dev/null`],
    act: [`ls ${XC.deviceSupport}`, '# Then delete only versions you no longer debug, for example:', `# rm -rf ${XC.deviceSupport.slice(0, -1)}/VERSION"`],
  },
  {
    id: 'caches', title: 'Xcode caches', path: '~/Library/Caches/com.apple.dt.Xcode', level: 'safe', levelText: 'Safe to clear',
    text: ['Xcode\'s own folder inside Library/Caches, where macOS apps keep files they can create again. Quit Xcode before clearing it.'],
    measure: [`du -sh ${XC.caches}`],
    act: [`rm -rf ${XC.caches}`],
  },
  {
    id: 'archives', title: 'Archives', path: '~/Library/Developer/Xcode/Archives', level: 'keep', levelText: 'Keep the ones you shipped',
    text: [
      'Each archive is a build you made for distribution, with its debug symbols (dSYM files). You need those symbols to read crash reports from that version.',
      'Review them in Xcode (Window > Organizer) and delete only versions you no longer support.',
    ],
    measure: [`du -sh ${XC.archives}`],
    act: ['# Review in Xcode: Window > Organizer > Archives', `open ${XC.archives}`],
    checked: false,
  },
  {
    id: 'coresim', title: 'All simulator data', path: '~/Library/Developer/CoreSimulator', level: 'keep', levelText: 'Not by hand',
    text: [
      'Every simulator device with the apps and data installed in it. Apple engineers advise managing it with Xcode or simctl rather than deleting files by hand, with Xcode quit first.',
      'Erasing all simulators wipes the apps and data inside them, so it is not part of the commands below.',
    ],
    measure: [`du -sh ${XC.coreSim}`],
    act: [],
    checked: false,
  },
];
