import { applyGaps, applyStore } from './LayersStoreApplicator';

const fakeMap = styleLayers => {
  const layout = {};
  const paint = {};
  const filters = Object.fromEntries(styleLayers.map(({ id, filter }) => [id, filter]));
  return {
    layout,
    paint,
    filters,
    getStyle: () => ({ layers: styleLayers }),
    getLayer: id => styleLayers.find(layer => layer.id === id),
    getSource: () => ({}),
    getLayoutProperty: (id, name) => (layout[id] || {})[name],
    setLayoutProperty: (id, name, value) => {
      layout[id] = { ...layout[id], [name]: value };
    },
    getPaintProperty: (id, name) => (paint[id] || {})[name],
    setPaintProperty: (id, name, value) => {
      paint[id] = { ...paint[id], [name]: value };
    },
    getFilter: id => filters[id],
    setFilter: (id, value) => {
      filters[id] = value;
    },
  };
};

describe('applyGaps', () => {
  it('sets visibility, paint properties and filters', () => {
    const map = fakeMap([]);
    applyGaps(map, [
      { layerId: 'a', field: 'visibility', expected: 'none' },
      { layerId: 'a', field: 'fill-opacity', expected: 0.3 },
      { layerId: 'a', field: 'filter', expected: undefined },
    ]);
    expect(map.layout.a).toEqual({ visibility: 'none' });
    expect(map.paint.a).toEqual({ 'fill-opacity': 0.3 });
    expect(map.filters.a).toBeNull();
  });
});

describe('applyStore', () => {
  const styleLayers = [
    { id: 'aaa', type: 'fill', source: 's', filter: ['==', 'k', 1] },
    { id: 'bbb', type: 'circle', source: 's' },
  ];
  const nodes = [{ id: 1, layers: ['aaa'] }, { id: 2, layers: ['bbb'] }];
  const configFilters = { aaa: ['==', 'k', 1] };

  it('brings the map to the store state, then finds nothing left to do', () => {
    const map = fakeMap(styleLayers);
    const state = {
      layers: { 1: { active: true, opacity: 0.5 }, 2: { active: false } },
      searchIds: { 1: ['x'] },
    };

    expect(applyStore(map, state, nodes, configFilters).length).toBe(3);
    expect(map.layout.bbb).toEqual({ visibility: 'none' });
    expect(map.paint.aaa).toEqual({ 'fill-opacity': 0.5 });
    expect(map.filters.aaa).toEqual(['match', ['to-string', ['get', '_id']], ['x'], true, false]);
    expect(applyStore(map, state, nodes, configFilters)).toEqual([]);
  });

  it('restores the config filter when the search ends', () => {
    const map = fakeMap(styleLayers);
    applyStore(map, { layers: { 1: { active: true } }, searchIds: { 1: ['x'] } }, nodes, configFilters);
    applyStore(map, { layers: { 1: { active: true } }, searchIds: {} }, nodes, configFilters);
    expect(map.filters.aaa).toEqual(['==', 'k', 1]);
  });
});
