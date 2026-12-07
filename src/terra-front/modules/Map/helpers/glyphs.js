export const GLYPHS_PROTOCOL = 'terra-glyphs';

export const REGULAR_FONT = 'Noto Sans Regular';
export const FRONT_FONTS = [REGULAR_FONT, 'Noto Sans Bold', 'Noto Sans Italic'];

const ROUTED_URL = new RegExp(`^${GLYPHS_PROTOCOL}://(\\d+)/(.+)/(\\d+-\\d+)$`);
const EMPTY_RANGE = () => ({ data: new ArrayBuffer(0) });

const isRemoteGlyphsUrl = url => typeof url === 'string' && /^https?:\/\//i.test(url);

const isFontList = value =>
  Array.isArray(value) && value.length > 0 && value.every(item => typeof item === 'string');

const fontListsOf = value => {
  if (!Array.isArray(value)) return [];
  return isFontList(value) ? [value] : value.flatMap(fontListsOf);
};

export const fontStacksOf = (layers = []) => new Set(
  layers
    .filter(({ type }) => type === 'symbol')
    .flatMap(({ layout = {} }) => fontListsOf(layout['text-font']))
    .map(fonts => fonts.join(',')),
);

const glyphSources = [];

const glyphSourceIndex = url => {
  const key = isRemoteGlyphsUrl(url) ? url : null;
  const index = glyphSources.findIndex(source => source.url === key);
  if (index !== -1) return index;
  glyphSources.push({ url: key, stacks: new Set() });
  return glyphSources.length - 1;
};

export const isRoutedGlyphsUrl = url => typeof url === 'string' && url.startsWith(`${GLYPHS_PROTOCOL}://`);

export const routedGlyphsUrl = ({ glyphs, layers } = {}) => {
  if (isRoutedGlyphsUrl(glyphs)) return glyphs;
  const index = glyphSourceIndex(glyphs);
  fontStacksOf(layers).forEach(stack => glyphSources[index].stacks.add(stack));
  return `${GLYPHS_PROTOCOL}://${index}/{fontstack}/{range}`;
};

export const withRoutedGlyphs = style => ({ ...style, glyphs: routedGlyphsUrl(style) });

const frontGlyphsUrl = range => `${import.meta.env.BASE_URL}fonts/${range}.pbf`;

const remoteGlyphsUrl = (template, stack, range) =>
  template.replace('{fontstack}', stack).replace('{range}', range);

export const glyphUrlsFor = (stack, range, source = {}) => {
  const front = frontGlyphsUrl(range);
  const fonts = stack.split(',').map(font => font.trim());
  if (fonts.some(font => FRONT_FONTS.includes(font))) return [front];
  if (source.url && source.stacks?.has(stack)) return [remoteGlyphsUrl(source.url, stack, range), front];
  return [front];
};

const fetchRange = async (url, signal) => {
  const response = await fetch(url, { signal });
  const type = response.headers.get('content-type') || '';
  if (!response.ok || type.includes('text/html')) throw new Error(`No glyphs at ${url}`);
  return { data: await response.arrayBuffer() };
};

const decode = value => {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
};

export const loadGlyphs = async ({ url }, abortController = new AbortController()) => {
  const match = ROUTED_URL.exec(url);
  if (!match) return EMPTY_RANGE();
  const [, index, stack, range] = match;
  const urls = glyphUrlsFor(decode(stack), range, glyphSources[Number(index)]);
  for (const candidate of urls) {
    try {
      return await fetchRange(candidate, abortController.signal);
    } catch (error) {
      if (abortController.signal.aborted) throw error;
    }
  }
  return EMPTY_RANGE();
};
