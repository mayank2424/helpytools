/** SVGO settings from the page toggles. Pure. */
export interface SvgOptions {
  multipass: boolean;
  precision: number;
  /** Shorten colours (#ffffff to #fff, rgb() to hex). */
  colors: boolean;
  /** Rename and drop unused ids (unsafe when CSS or scripts outside the file use them). */
  ids: boolean;
  mergePaths: boolean;
  removeDimensions: boolean;
  removeTitle: boolean;
  pretty: boolean;
}

export const DEFAULTS: SvgOptions = { multipass: true, precision: 3, colors: true, ids: true, mergePaths: true, removeDimensions: false, removeTitle: false, pretty: false };

export function svgoConfig(o: SvgOptions) {
  const plugins: unknown[] = [{
    name: 'preset-default',
    params: { floatPrecision: o.precision, overrides: { cleanupIds: o.ids ? {} : false, convertColors: o.colors ? {} : false, mergePaths: o.mergePaths ? {} : false } },
  }];
  if (o.removeDimensions) plugins.push('removeDimensions');
  if (o.removeTitle) plugins.push('removeTitle');
  return { multipass: o.multipass, floatPrecision: o.precision, js2svg: { pretty: o.pretty, indent: 2 }, plugins };
}

/** First line of an svgo parse error, made readable. */
export function parseErrorMessage(name: string, err: string): string {
  const first = (err || '').split('\n')[0].replace(/^SvgoParserError:\s*/, '').trim();
  return `${name} is not valid SVG${first ? ` (${first.slice(0, 120)})` : ''}.`;
}
