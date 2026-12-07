import {
  applyHighlights,
  displayedStateHighlights,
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
  it('creates the highlight layers once and lights features by feature state', () => {
    const map = fakeMap([target, { id: 'next', type: 'line' }]);

    applyHighlights(map, { aaa: { feature: { 2: 'red' } } });
    applyHighlights(map, { aaa: { feature: { 2: 'red' } } });

    expect(map.layers.map(({ id }) => id)).toEqual(['aaa', 'line-aaa-highlight', 'fill-aaa-highlight', 'next']);
    expect(map.getFeatureState({ source: 'terra_1', sourceLayer: 'occ', id: '2' }))
      .toEqual({ [stateKey('feature', 'aaa')]: 'red' });
  });

  it('clears the features that are no longer wanted', () => {
    const map = fakeMap([target]);
    applyHighlights(map, { aaa: { table: { x: true, y: true } } });
    applyHighlights(map, { aaa: { table: { y: true } } });

    expect(displayedStateHighlights(map, {})).toEqual({ aaa: { feature: [], table: ['y'] } });
  });

  it('lights the features again after the map lost its feature states', () => {
    const map = fakeMap([target]);
    applyHighlights(map, { aaa: { feature: { 2: 'red' } } });
    Object.keys(map.states).forEach(key => delete map.states[key]);

    expect(displayedStateHighlights(map, { aaa: { feature: ['2'], table: [] } })).toEqual({});
    applyHighlights(map, { aaa: { feature: { 2: 'red' } } });
    expect(displayedStateHighlights(map, { aaa: { feature: ['2'], table: [] } }))
      .toEqual({ aaa: { feature: ['2'], table: [] } });
  });
});
