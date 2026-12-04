import type { ToolMeta } from '../../kit/types';

export const meta: ToolMeta = {
  slug: 'folder-sizes',
  added: '2026-12-02',
  name: 'Folder sizes',
  category: 'mac',
  summary: 'See which folders take the most space, with node_modules, venv, target, DerivedData and other rebuildable folders highlighted.',
  keywords: ['disk usage', 'folder size', 'directory size', 'du', 'node_modules', 'storage', 'what is taking space', 'space analyzer', 'treemap', 'disk space'],
  wave: 3,
  related: 'cleaner',
  steps: [
    'Press Choose a folder and pick a projects folder. The browser opens it read-only.',
    'Wait while a background worker adds up every file. Big folders take a few seconds.',
    'Click into folders to drill down, and check the rebuildable folders list.',
  ],
  faq: [
    { q: 'Is anything uploaded or deleted?', a: 'No. The page only reads file sizes, in your browser, and it has no way to delete files. Nothing leaves your device.' },
    { q: 'Why is it slower in Safari and Firefox?', a: 'Chrome and Edge let a page open a folder directly. Other browsers hand the page a list of every file first, which takes longer for large folders, so pick a project folder rather than your home folder there.' },
    { q: 'Is everything marked rebuildable safe to delete?', a: 'The marks go by folder name only. node_modules, virtual environments and DerivedData come back with an install or a build, but a folder named build or dist can hold hand-written files in some projects, so check first.' },
  ],
  browsers: { needs: 'showDirectoryPicker', note: 'Fastest in Chrome and Edge. Safari and Firefox work too, but list every file first.' },
};
