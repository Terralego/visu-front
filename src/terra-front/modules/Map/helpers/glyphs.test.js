import {
  fontStacksOf,
  glyphUrlsFor,
  loadGlyphs,
  routedGlyphsUrl,
  withRoutedGlyphs,
} from './glyphs';

const pbf = (body = 'pbf') => ({
  ok: true,
  headers: { get: () => 'application/x-protobuf' },
  arrayBuffer: async () => new TextEncoder().encode(body).buffer,
});

const html = () => ({
  ok: true,
  headers: { get: () => 'text/html; charset=utf-8' },
  arrayBuffer: async () => new ArrayBuffer(10),
});

const missing = () => ({ ok: false, headers: { get: () => 'text/plain' }, arrayBuffer: async () => new ArrayBuffer(0) });

const text = ({ data }) => new TextDecoder().decode(data);

const vectorStyle = {
  glyphs: 'https://tiles.example.org/fonts/{fontstack}/{range}.pbf',
  layers: [
    { id: 'water', type: 'fill' },
    { id: 'road', type: 'symbol', layout: { 'text-font': ['Source Sans Bold'] } },
    { id: 'city', type: 'symbol', layout: { 'text-font': ['step', ['zoom'], ['literal', ['Source Sans Regular']], 8, ['literal', ['Source Sans Italic', 'Other']]] } },
  ],
};

const routed = (stack, range = '0-255') =>
  routedGlyphsUrl(vectorStyle).replace('{fontstack}', stack).replace('{range}', range);

describe('fontStacksOf', () => {
  it('collects the font stacks of symbol layers, expressions included', () => {
    expect(fontStacksOf(vectorStyle.layers)).toEqual(new Set([
      'Source Sans Bold',
      'zoom',
      'Source Sans Regular',
      'Source Sans Italic,Other',
    ]));
  });
});

describe('routedGlyphsUrl', () => {
  it('points every style to the glyphs protocol, keeping routed urls', () => {
    const url = routedGlyphsUrl(vectorStyle);
    expect(url).toMatch(/^terra-glyphs:\/\/\d+\/\{fontstack\}\/\{range\}$/);
    expect(routedGlyphsUrl({ ...vectorStyle, glyphs: url })).toBe(url);
    expect(routedGlyphsUrl(vectorStyle)).toBe(url);
  });

  it('gives styles without usable glyphs their own source', () => {
    const none = routedGlyphsUrl({ layers: [] });
    expect(routedGlyphsUrl({ glyphs: 'mapbox://fonts/mapbox/{fontstack}/{range}.pbf', layers: [] })).toBe(none);
    expect(none).not.toBe(routedGlyphsUrl(vectorStyle));
  });

  it('returns a new style with routed glyphs', () => {
    const style = { version: 8, sources: {}, layers: [] };
    expect(withRoutedGlyphs(style)).toEqual({ ...style, glyphs: routedGlyphsUrl(style) });
    expect(style.glyphs).toBeUndefined();
  });
});

describe('glyphUrlsFor', () => {
  const source = { url: vectorStyle.glyphs, stacks: new Set(['Source Sans Bold']) };

  it('serves front fonts from the front, whatever the basemap', () => {
    expect(glyphUrlsFor('Open Sans Regular,Noto Sans Bold', '0-255', source)).toEqual(['/fonts/0-255.pbf']);
  });

  it('serves basemap fonts from the basemap, then the closest front font', () => {
    expect(glyphUrlsFor('Source Sans Bold', '256-511', source)).toEqual([
      'https://tiles.example.org/fonts/Source Sans Bold/256-511.pbf',
      '/fonts/256-511.pbf',
    ]);
  });

  it('serves unknown fonts from the front', () => {
    expect(glyphUrlsFor('DIN Offc Pro Medium,Arial Unicode MS Bold', '0-255', source)).toEqual(['/fonts/0-255.pbf']);
    expect(glyphUrlsFor('Open Sans Regular', '0-255')).toEqual(['/fonts/0-255.pbf']);
  });
});

describe('loadGlyphs', () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    fetchMock.mockReset();
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('loads a front font range', async () => {
    fetchMock.mockResolvedValue(pbf('front'));
    const response = await loadGlyphs({ url: routed('Noto Sans Regular') });
    expect(fetchMock).toHaveBeenCalledWith('/fonts/0-255.pbf', expect.anything());
    expect(text(response)).toBe('front');
  });

  it('falls back to the front when the basemap server fails', async () => {
    fetchMock.mockResolvedValueOnce(missing()).mockResolvedValueOnce(pbf('fallback'));
    const response = await loadGlyphs({ url: routed('Source Sans Bold') });
    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([
      'https://tiles.example.org/fonts/Source Sans Bold/0-255.pbf',
      '/fonts/0-255.pbf',
    ]);
    expect(text(response)).toBe('fallback');
  });

  it('returns an empty range when nothing serves it, html fallback pages included', async () => {
    fetchMock.mockResolvedValue(html());
    const response = await loadGlyphs({ url: routed('Noto Sans Regular', '65280-65535') });
    expect(response.data.byteLength).toBe(0);
  });

  it('returns an empty range on network errors', async () => {
    fetchMock.mockRejectedValue(new TypeError('Failed to fetch'));
    const response = await loadGlyphs({ url: routed('Noto Sans Italic') });
    expect(response.data.byteLength).toBe(0);
  });

  it('rethrows when the request is aborted', async () => {
    const controller = new AbortController();
    controller.abort();
    fetchMock.mockRejectedValue(new DOMException('aborted', 'AbortError'));
    await expect(loadGlyphs({ url: routed('Noto Sans Regular') }, controller)).rejects.toThrow('aborted');
  });

  it('decodes encoded font stacks', async () => {
    fetchMock.mockResolvedValue(pbf());
    await loadGlyphs({ url: routed('Noto%20Sans%20Bold') });
    expect(fetchMock).toHaveBeenCalledWith('/fonts/0-255.pbf', expect.anything());
  });
});
