import {
  carryDrawLayers,
  declaredLayers,
  firstSymbolId,
  inlineSourcesOf,
  styleLayerEntries,
  withBeforeIds,
} from './customLayers';

const labelled = {
  id: 'a',
  type: 'circle',
  source: 's',
  'source-layer': 'sl',
  advanced_style: { show_value_on_map: { type: 'fixed', value: '{nom}' } },
};
const cluster = { id: 'c', type: 'circle', source: 's', cluster: { radius: 50, steps: [10], sizes: [1, 2], colors: ['a', 'b'] } };
const piechart = { id: 'p', type: 'piechart', source: 's' };
const plain = { id: 'b', type: 'fill', source: 's' };

describe('styleLayerEntries', () => {
  it('adds the fixed label layer right after its layer and flags clusters and markers', () => {
    expect(styleLayerEntries([labelled, cluster, plain, piechart])
      .map(({ id, marker, cluster: isCluster }) => [id, !!marker, !!isCluster]))
      .toEqual([['a', false, false], ['a-label', false, false], ['c', false, true], ['b', false, false], ['p', true, false]]);
  });

  it('builds the label layer from show_value_on_map', () => {
    const [, { layer }] = styleLayerEntries([labelled]);
    expect(layer).toMatchObject({
      id: 'a-label',
      type: 'symbol',
      source: 's',
      'source-layer': 'sl',
      layout: { 'text-field': '{nom}', 'text-size': 12 },
    });
  });

  it('ignores labels on unsupported types', () => {
    const symbol = { ...labelled, type: 'symbol' };
    expect(styleLayerEntries([symbol]).map(({ id }) => id)).toEqual(['a']);
  });
});

describe('declaredLayers', () => {
  it('lists the rendered layers, clusters expanded and markers as their circle layer', () => {
    expect(declaredLayers([labelled, cluster, plain, piechart]).map(({ id }) => id))
      .toEqual(['a', 'a-label', 'c-0', 'c-unclustered-0', 'c-count-0', 'b', 'p']);
  });
});

describe('withBeforeIds', () => {
  it('places each layer before the next one, the last before the anchor', () => {
    const entries = styleLayerEntries([labelled, cluster, plain, piechart]);
    expect(withBeforeIds(entries, 'base-symbol').map(({ id, beforeId }) => [id, beforeId])).toEqual([
      ['a', 'a-label'],
      ['a-label', 'c-cluster-data'],
      ['c', 'b'],
      ['b', 'p'],
      ['p', 'base-symbol'],
    ]);
  });
});

describe('firstSymbolId', () => {
  it('returns the first symbol layer id', () => {
    expect(firstSymbolId([{ id: 'bg', type: 'background' }, { id: 'l', type: 'symbol' }])).toBe('l');
    expect(firstSymbolId([{ id: 'bg', type: 'background' }])).toBeUndefined();
  });
});

describe('carryDrawLayers', () => {
  const previous = {
    sources: { base: {}, custom: { type: 'vector' }, 'mapbox-gl-draw-cold': { type: 'geojson' } },
    layers: [
      { id: 'bg', type: 'background' },
      { id: 'mine', type: 'fill', source: 'custom' },
      { id: 'gl-draw-line', type: 'line', source: 'mapbox-gl-draw-cold' },
    ],
  };
  const next = { sources: { other: {} }, layers: [{ id: 'raster', type: 'raster' }] };

  it('keeps only the measure tool sources and layers, on top of the next style', () => {
    const carried = carryDrawLayers(previous, next);
    expect(Object.keys(carried.sources)).toEqual(['other', 'mapbox-gl-draw-cold']);
    expect(carried.layers.map(({ id }) => id)).toEqual(['raster', 'gl-draw-line']);
  });

  it('returns the next style untouched without a previous style or a measure tool', () => {
    expect(carryDrawLayers(undefined, next)).toBe(next);
    expect(carryDrawLayers({ sources: { custom: {} }, layers: [] }, next)).toBe(next);
  });
});

describe('inline sources', () => {
  const wmts = { id: 'w', type: 'raster', source: { type: 'raster', tiles: ['t'] } };

  it('lists inline sources under their layer id', () => {
    expect(inlineSourcesOf([wmts, plain])).toEqual([{ id: 'w', type: 'raster', tiles: ['t'] }]);
  });

  it('points the layer at its inline source id', () => {
    expect(styleLayerEntries([wmts])[0].layer.source).toBe('w');
  });
});
