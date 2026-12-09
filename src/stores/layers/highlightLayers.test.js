import {
  applyHighlights,
  highlightLayersOf,
  stateKey,
  wantedHighlights,
} from './highlightLayers';

const keyOf = ({ source, sourceLayer = '', id }) => `${source}/${sourceLayer}/${id}`;

const fakeMap = targets => {
  const layers = [...targets];
  const states = {};
  return {
    layers,
    states,
    getLayer: id => layers.find(layer => layer.id === id),
    getSource: () => ({}),
    getStyle: () => ({ layers }),
    getPaintProperty: () => undefined,
    addLayer: (layer, beforeId) => {
      const index = beforeId ? layers.findIndex(({ id }) => id === beforeId) : layers.length;
      layers.splice(index, 0, { ...layer, sourceLayer: layer['source-layer'] });
    },
    getFeatureState: feature => states[keyOf(feature)] || {},
    setFeatureState: (feature, state) => {
      states[keyOf(feature)] = { ...states[keyOf(feature)], ...state };
    },
    removeFeatureState: (feature, key) => {
      const { [key]: removed, ...rest } = states[keyOf(feature)] || {};
      states[keyOf(feature)] = rest;
    },
  };
};

const target = { id: 'aaa', type: 'fill', source: 'terra_1', sourceLayer: 'occ' };

describe('wantedHighlights', () => {
  it('gives each highlighted feature its color and each selected row a flag', () => {
    expect(wantedHighlights({
      details: { layerId: 'aaa', featureId: 2, highlightColor: 'red' },
      hover: { aaa: ['5'] },
      hoverColors: { aaa: 'blue' },
      tableSelection: { layerId: 'aaa', ids: ['x'] },
    })).toEqual({ aaa: { feature: { 2: 'red', 5: 'blue' }, table: { x: true } } });
  });

  it('hides feature highlights but keeps the table selection', () => {
    expect(wantedHighlights({
      details: { layerId: 'aaa', featureId: 2, highlightColor: 'red' },
      tableSelection: { layerId: 'aaa', ids: ['x'] },
    }, { hideFeatures: true })).toEqual({ aaa: { table: { x: true } } });
  });
});

describe('applyHighlights', () => {
  it('lights features by feature state without touching the style', () => {
    const map = fakeMap([target, { id: 'next', type: 'line' }]);

    applyHighlights(map, { aaa: { feature: { 2: 'red' } } });

    expect(map.layers.map(({ id }) => id)).toEqual(['aaa', 'next']);
    expect(map.getFeatureState({ source: 'terra_1', sourceLayer: 'occ', id: '2' }))
      .toEqual({ [stateKey('feature', 'aaa')]: 'red' });
  });

  it('clears the features that are no longer wanted', () => {
    const map = fakeMap([target, ...highlightLayersOf(target, 'table')]);
    applyHighlights(map, { aaa: { table: { x: true, y: true } } });
    applyHighlights(map, { aaa: { table: { y: true } } });

    const tableKey = stateKey('table', 'aaa');
    expect(map.getFeatureState({ source: 'terra_1', sourceLayer: 'occ', id: 'x' })).toEqual({});
    expect(map.getFeatureState({ source: 'terra_1', sourceLayer: 'occ', id: 'y' })).toEqual({ [tableKey]: true });
  });

  it('lights the features again after the map lost its feature states', () => {
    const map = fakeMap([target, ...highlightLayersOf(target, 'feature')]);
    applyHighlights(map, { aaa: { feature: { 2: 'red' } } });
    Object.keys(map.states).forEach(key => delete map.states[key]);

    const feature = { source: 'terra_1', sourceLayer: 'occ', id: '2' };
    expect(map.getFeatureState(feature)).toEqual({});
    applyHighlights(map, { aaa: { feature: { 2: 'red' } } });
    expect(map.getFeatureState(feature)).toEqual({ [stateKey('feature', 'aaa')]: 'red' });
  });
});

describe('highlightLayersOf', () => {
  it('outlines and fills a fill layer for details, using the circle radius of a circle layer', () => {
    expect(highlightLayersOf(target, 'feature').map(({ id, type }) => [id, type]))
      .toEqual([['line-aaa-highlight', 'line'], ['fill-aaa-highlight', 'fill']]);
    const [circle] = highlightLayersOf({ id: 'c', type: 'circle', paint: { 'circle-radius': 9 } }, 'feature');
    expect(circle.paint['circle-radius']).toBe(9);
  });
});
