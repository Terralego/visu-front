import { diffWithMap, layerProperties, relatedLayerIds } from './layerProperties';

const styleLayers = [
  { id: 'aaa', type: 'fill', source: 'src' },
  { id: 'aaa-label', type: 'symbol' },
  { id: 'bbb', type: 'circle' },
  { id: 'bbb-unclustered-0', type: 'circle' },
  { id: 'bbb-count-0', type: 'symbol' },
  { id: 'bbbx', type: 'line' },
  { id: 'ccc', type: 'raster' },
  { id: 'ddd', type: 'piechart' },
  { id: 'fff', type: 'circle', source: 'fff-cluster-source-0' },
];

const nodes = [
  { id: 1, layers: ['aaa'] },
  { id: 2, layers: ['bbb'], ignore: { opacity: ['bbb'] } },
  { id: 3, layers: ['ccc', 'ddd'] },
  { id: 4, layers: ['eee'] },
  { id: 5, layers: ['fff'] },
];

const fakeMap = (layout = {}, paint = {}, filters = {}) => ({
  getLayer: id => styleLayers.find(layer => layer.id === id),
  getLayoutProperty: (id, name) => layout[id]?.[name],
  getPaintProperty: (id, name) => paint[id]?.[name],
  getFilter: id => filters[id],
});

describe('relatedLayerIds', () => {
  it('finds the cluster and label layers of a map layer', () => {
    const ids = styleLayers.map(({ id }) => id);
    expect(relatedLayerIds(ids, 'aaa')).toEqual(['aaa', 'aaa-label']);
    expect(relatedLayerIds(ids, 'bbb')).toEqual(['bbb', 'bbb-unclustered-0', 'bbb-count-0']);
  });
});

describe('layerProperties', () => {
  const state = {
    layers: {
      1: { active: true, opacity: 0.4 },
      2: { active: false, opacity: 0.7 },
      3: { active: true, opacity: 1 },
      4: { active: true, opacity: 1 },
    },
    story: null,
  };

  it('derives visibility and opacity of every related map layer', () => {
    const properties = layerProperties(state, nodes, styleLayers);

    expect(properties.get('aaa')).toEqual({
      nodeId: '1', visibility: 'visible', opacity: { property: 'fill-opacity', value: 0.4 }, filter: undefined,
    });
    expect(properties.get('aaa-label')).toEqual({
      nodeId: '1', visibility: 'visible', opacity: { property: 'icon-opacity', value: 0.4 },
    });
    expect(properties.get('bbb-count-0')).toEqual({ nodeId: '2', visibility: 'none' });
    expect(properties.get('ccc').opacity).toEqual({ property: 'raster-opacity', value: 1 });
    expect(properties.get('ddd')).toEqual({ nodeId: '3', visibility: 'visible', filter: undefined });
    expect(properties.has('bbbx')).toBe(false);
    expect(properties.has('eee')).toBe(false);
  });

  it('shows only the node of the current story step', () => {
    const properties = layerProperties({ ...state, story: { step: 1, nodeId: '2' } }, nodes, styleLayers);

    expect(properties.get('aaa').visibility).toBe('none');
    expect(properties.get('bbb').visibility).toBe('visible');
  });

  it('expects the config filter, or the search ids filter while searching', () => {
    const config = { aaa: ['==', 'kind', 'x'], ccc: ['has', 'y'] };
    const properties = layerProperties({ ...state, searchIds: { 1: ['f1', 2] } }, nodes, styleLayers, config);

    expect(properties.get('aaa').filter).toEqual(['match', ['to-string', ['get', '_id']], ['f1', '2'], true, false]);
    expect(properties.get('ccc').filter).toEqual(['has', 'y']);
    expect('filter' in properties.get('aaa-label')).toBe(false);
    expect('filter' in properties.get('bbb')).toBe(false);
    expect('filter' in layerProperties({ layers: { 5: { active: true } } }, nodes, styleLayers).get('fff')).toBe(false);
  });

  it('ignores nodes the store does not know', () => {
    expect(layerProperties({ layers: {}, story: null }, nodes, styleLayers).size).toBe(0);
  });
});

describe('diffWithMap', () => {
  const properties = new Map([
    ['aaa', { nodeId: '1', visibility: 'visible', opacity: { property: 'fill-opacity', value: 0.4 } }],
    ['bbb', { nodeId: '2', visibility: 'none', opacity: { property: 'circle-opacity', value: 1 } }],
    ['zzz', { nodeId: '9', visibility: 'visible' }],
  ]);

  it('finds nothing when the map matches', () => {
    const map = fakeMap(
      { bbb: { visibility: 'none' } },
      { aaa: { 'fill-opacity': 0.4 } },
    );
    expect(diffWithMap(map, properties)).toEqual([]);
  });

  it('compares filters, an absent filter matching none', () => {
    const filtered = new Map([
      ['aaa', { nodeId: '1', visibility: 'visible', filter: ['has', 'y'] }],
      ['bbb', { nodeId: '2', visibility: 'visible', filter: undefined }],
    ]);
    expect(diffWithMap(fakeMap({}, {}, { aaa: ['has', 'y'], bbb: null }), filtered)).toEqual([]);
    expect(diffWithMap(fakeMap({}, {}, { aaa: ['has', 'z'] }), filtered)).toEqual([
      { nodeId: '1', layerId: 'aaa', field: 'filter', expected: ['has', 'y'], actual: ['has', 'z'] },
    ]);
  });

  it('lists visibility and opacity gaps', () => {
    const map = fakeMap({ aaa: { visibility: 'none' } }, { aaa: { 'fill-opacity': ['get', 'x'] } });
    expect(diffWithMap(map, properties)).toEqual([
      { nodeId: '1', layerId: 'aaa', field: 'visibility', expected: 'visible', actual: 'none' },
      { nodeId: '1', layerId: 'aaa', field: 'fill-opacity', expected: 0.4, actual: ['get', 'x'] },
      { nodeId: '2', layerId: 'bbb', field: 'visibility', expected: 'none', actual: 'visible' },
    ]);
  });
});
