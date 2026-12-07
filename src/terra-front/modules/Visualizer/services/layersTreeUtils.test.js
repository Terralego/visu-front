import {
  initLayersStateAction,
  filterLayersFromLayersState,
  hasTable,
  hasWidget,
  layersTreeStatesHaveChanged,
  isCluster,
  filterFromFeatureIds,
  sortCustomLayers,
  AUTOCOMPLETE_SIZE,
  buildValuesPatterns,
  fetchPropertyValues,
  fetchPropertyRange,
  layersTreeToStory,
  layerToLoad,
} from './layersTreeUtils';
import search from './search';

vi.mock('./search', () => ({
  MAX_SIZE: 10000,
  default: {
    search: vi.fn(({ index }) => {
      if (index === 'witherror') {
        return {
          aggregations: {},
        };
      }
      return {
        aggregations: {
          values: {
            buckets: [{
              key: 'foo',
            }, {
              key: 'bar',
            }],
          },
          min: { value: 42 },
          max: { value: 123 },
        },
      };
    }),
  },
}));

const layersTree = [{
  label: 'label1',
  initialState: {
    active: true,
    opacity: 0.3,
  },
  layers: ['layer1', 'layer2'],
}, {
  group: 'group2',
  layers: [{
    initialState: {
      active: true,
      opacity: 0,
    },
    label: 'label2.1',
    layers: ['layer2.1'],
  }, {
    label: 'label2.2',
    layers: ['layer2.2'],
  }],
}, {
  label: 'label3',
  initialState: {
    active: true,
  },
}, {
  group: 'group4',
  layers: [{
    label: 'label4.1',
    initialState: {
      active: false,
    },
  }, {
    label: 'label4.2',
    initialState: {
      active: false,
    },
    layers: ['layer4.2'],
  }],
}];
const initialLayersTreeState = new Map();
initialLayersTreeState.set(layersTree[0], { active: true, opacity: 0.3 });
initialLayersTreeState.set(layersTree[1].layers[0], { active: true, opacity: 0 });
initialLayersTreeState.set(layersTree[1].layers[1], { active: false, opacity: 1 });
initialLayersTreeState.set(layersTree[2], { active: true, opacity: 1 });
initialLayersTreeState.set(
  layersTree[3].layers[0],
  { active: false, opacity: 1 },
);
initialLayersTreeState.set(layersTree[3].layers[1], { active: false, opacity: 1 });

const layersTreeFilters = [{
  label: 'label1',
  initialState: {
    active: true,
    opacity: 0.3,
  },
  layers: ['layer1', 'layer2'],
  filters: { layer: 'layer1', fields: [], form: [] },
}, {
  group: 'group2',
  layers: [{
    initialState: {
      active: false,
      opacity: 0,
    },
    label: 'label2.1',
    layers: ['layer2.1'],
  }, {
    label: 'label2.2',
    layers: ['layer2.2'],
    filters: { layer: 'layer2.2', fields: [], form: [] },
  }],
}, {
  label: 'label3',
  initialState: {
    active: true,
  },
  sublayers: [{
    label: 'sublayer3.1',
    layers: ['layer3.1'],
  }, {
    label: 'sublayer3.2',
    layers: ['layer3.2'],
  }],
}, {
  group: 'group4',
  layers: [{
    initialState: {
      active: true,
      opacity: 0,
    },
    label: 'label4.1',
    layers: ['layer4.1'],
    filters: { layer: 'layer4.1', fields: [], form: [] },
  }, {
    label: 'label2.2',
    layers: ['layer2.2'],
    widgets: [{}],
  }],
}];
const layersTreeFilterState = new Map();
layersTreeFilterState.set(layersTreeFilters[0], { active: true });
layersTreeFilterState.set(layersTreeFilters[1].layers[0], { active: true });
layersTreeFilterState.set(layersTreeFilters[1].layers[1], { active: false });
layersTreeFilterState.set(layersTreeFilters[2], { active: true, sublayers: [true, false] });
layersTreeFilterState.set(layersTreeFilters[3].layers[0], { active: true, table: true });
layersTreeFilterState.set(
  layersTreeFilters[3].layers[1],
  {
    active: true,
    widgets: [layersTreeFilters[3].layers[1].widgets[0]],
  },
);

it('should init layers state', () => {
  const layersTreeState = initLayersStateAction(layersTree);

  expect(layersTreeState).toEqual(initialLayersTreeState);
});

it('should keep the default states when url layers match nothing in the tree', () => {
  const layersTreeState = initLayersStateAction(layersTree, { layers: ['nope1', 'nope2'] });

  expect(layersTreeState).toEqual(initialLayersTreeState);
});

it('should let matching url layers override the default states', () => {
  const layersTreeState = initLayersStateAction(layersTree, { layers: ['layer2.2'] });

  expect(layersTreeState.get(layersTree[1].layers[1]).active).toBe(true);
  expect(layersTreeState.get(layersTree[0]).active).toBe(false);
});

it('should not mutate the layers tree config', () => {
  const tree = [{
    label: 'a',
    initialState: { active: true, opacity: 0.3 },
    layers: ['layerA'],
  }, {
    label: 'b',
    layers: ['layerB'],
  }];
  const before = JSON.stringify(tree);

  initLayersStateAction(tree, { layers: ['layerB'] });

  expect(JSON.stringify(tree)).toBe(before);
});

it('should return an empty array', () => {
  const activeLayers = filterLayersFromLayersState(
    initialLayersTreeState,
  );
  expect(activeLayers).toEqual([]);
  expect(filterLayersFromLayersState()).toEqual([]);
});

it('if have filters, should return an array of active layers', () => {
  const activeLayers = filterLayersFromLayersState(
    layersTreeFilterState,
  );
  expect(activeLayers).toEqual(['layer1', 'layer4.1']);
  const layersTreeState = new Map();
  layersTreeState.set({}, { active: true });
  expect(filterLayersFromLayersState(layersTreeState)).toEqual([]);
});

it('should tell is there is a table active', () => {
  expect(hasTable(layersTreeFilterState)).toBe(true);
});

it('should tell is there is a widget active', () => {
  expect(hasWidget(layersTreeFilterState)).toBe(true);
});

it('should return true if the layersTree state has changed', () => {
  const step0 = new Map();
  const layer = {};
  step0.set(layer, {});

  const step1 = new Map();
  step1.set(layer, undefined);
  expect(layersTreeStatesHaveChanged(step0, step1)).toBe(false);
  expect(layersTreeStatesHaveChanged(step0, step1, ['opacity'])).toBe(false);

  const step2 = new Map();
  step2.set(layer, {
    active: true,
  });
  expect(layersTreeStatesHaveChanged(step1, step2)).toBe(true);
  expect(layersTreeStatesHaveChanged(step1, step2, ['opacity'])).toBe(false);

  const step3 = new Map();
  step3.set(layer, {
    active: false,
    opacity: 0.2,
  });
  expect(layersTreeStatesHaveChanged(step2, step3)).toBe(true);
  expect(layersTreeStatesHaveChanged(step2, step3, ['opacity'])).toBe(true);
});

it('should be a cluster', () => {
  expect(isCluster('test-cluster-source-0', 'test')).toBe(true);
  expect(isCluster('test-source', 'test')).toBe(false);
});

it('should match numeric elasticsearch ids against the string ids of the tiles', () => {
  expect(filterFromFeatureIds([122, 184])).toEqual(
    ['match', ['to-string', ['get', '_id']], ['122', '184'], true, false],
  );
});

const layersTreeOf = ids => [
  { id: ids[0] },
  {
    group: 'foo',
    layers: [
      { id: ids[1] },
      { group: 'bar', layers: [{ id: ids[2] }] },
    ],
  },
];

it('should sort custom layers so the first tree node is drawn on top', () => {
  const customLayers = [
    { id: 'first', type: 'fill', layerId: 1 },
    { id: 'second', type: 'fill', layerId: 2 },
    { id: 'third', type: 'fill', layerId: 3 },
  ];

  expect(sortCustomLayers(customLayers, layersTreeOf([1, 2, 3])).map(({ id }) => id))
    .toEqual(['third', 'second', 'first']);
});

it('should order custom layers by mapbox type before tree order', () => {
  const customLayers = [
    { id: 'label', type: 'symbol', layerId: 1 },
    { id: 'area', type: 'fill', layerId: 3 },
  ];

  expect(sortCustomLayers(customLayers, layersTreeOf([1, 2, 3])).map(({ id }) => id))
    .toEqual(['area', 'label']);
});

it('should push the custom layers of no known tree node last', () => {
  const customLayers = [
    { id: 'orphan', type: 'fill', layerId: 99 },
    { id: 'known', type: 'fill', layerId: 1 },
  ];

  expect(sortCustomLayers(customLayers, layersTreeOf([1, 2, 3])).map(({ id }) => id))
    .toEqual(['known', 'orphan']);
});

it('should fetch property value', async () => {
  const values = await fetchPropertyValues('foo', { property: 'foo' });
  expect(search.search).toHaveBeenCalledWith({
    index: 'foo',
    aggregations: [{
      type: 'terms',
      field: 'foo.keyword',
      name: 'values',
      options: {
        size: 10000,
      },
    }],
    size: 0,
  });
  expect(values).toEqual(['foo', 'bar']);
});

it('should fetch property range', async () => {
  const values = await fetchPropertyRange('foo', { property: 'foo' });
  expect(search.search).toHaveBeenCalledWith({
    index: 'foo',
    aggregations: [{
      type: 'max',
      field: 'foo',
      name: 'max',
    }, {
      type: 'min',
      field: 'foo',
      name: 'min',
    }],
    size: 0,
  });
  expect(values).toEqual({ min: 42, max: 123 });
});

it('should fetch property range with error', async () => {
  const values = await fetchPropertyRange('witherror', { property: 'foo' });
  expect(values).toEqual({ min: undefined, max: undefined });
});

it('should generate story from layerstree', () => {
  expect(layersTreeToStory([{
    group: 'foo',
    layers: [{
      label: 'first story',
      layers: ['layer1', 'layer2'],
      content: 'some content',
    }, {
      label: 'second story',
      layers: ['layer3', 'layer4'],
      content: 'some other content',
    }],
  }])).toEqual({
    beforeEach: [{
      layers: ['layer1', 'layer2', 'layer3', 'layer4'],
      active: false,
    }],
    slides: [{
      title: 'first story',
      layouts: [{
        layers: ['layer1', 'layer2'],
        active: true,
      }],
      content: 'some content',
      layerNode: {
        label: 'first story',
        layers: ['layer1', 'layer2'],
        content: 'some content',
      },
    }, {
      title: 'second story',
      layouts: [{
        layers: ['layer3', 'layer4'],
        active: true,
      }],
      content: 'some other content',
      layerNode: {
        label: 'second story',
        layers: ['layer3', 'layer4'],
        content: 'some other content',
      },
    }],
  });
});

describe('autocomplete on property values', () => {
  it('builds case insensitive patterns, escaping the lucene syntax', () => {
    expect(buildValuesPatterns('Tou')).toEqual({
      startsWith: '[tT][oO][uU].*',
      contains: '.*[tT][oO][uU].*',
    });
    expect(buildValuesPatterns('a.b').contains).toBe('.*[aA]\\.[bB].*');
    expect(buildValuesPatterns('saint-l').startsWith).toBe('[sS][aA][iI][nN][tT]-[lL].*');
  });

  it('asks elasticsearch for the values starting with then containing the query', async () => {
    search.search.mockClear();

    await fetchPropertyValues('communes', { property: 'name' }, undefined, 'Tou');

    const [{ aggregations }] = search.search.mock.calls[0];
    expect(aggregations.map(({ name, options: { include } }) => [name, include])).toEqual([
      ['startsWith', '[tT][oO][uU].*'],
      ['values', '.*[tT][oO][uU].*'],
    ]);
    expect(aggregations[0].options.size).toBe(AUTOCOMPLETE_SIZE);
  });

  it('returns the values starting with the query first, without duplicates', async () => {
    search.search.mockResolvedValueOnce({
      aggregations: {
        startsWith: { buckets: [{ key: 'Toulouse' }] },
        values: { buckets: [{ key: 'Montoulieu' }, { key: 'Toulouse' }] },
      },
    });

    await expect(fetchPropertyValues('communes', { property: 'name' }, undefined, 'Tou'))
      .resolves.toEqual(['Toulouse', 'Montoulieu']);
  });

  it('falls back on the full list when nothing is typed', async () => {
    search.search.mockClear();

    await fetchPropertyValues('communes', { property: 'name' });

    const [{ aggregations: [aggregation] }] = search.search.mock.calls[0];
    expect(aggregation.options).toEqual({ size: 10000 });
  });
});

describe('layerToLoad', () => {
  it('returns the layer itself', () => {
    const layer = { id: 1 };
    expect(layerToLoad(layer)).toBe(layer);
  });

  it('returns the default sublayer of a group', () => {
    const first = { id: 6 };
    const second = { id: 14, default: true };
    expect(layerToLoad({ group: 'g', exclusive: true, layers: [first, second] })).toBe(second);
    expect(layerToLoad({ group: 'g', exclusive: true, layers: [first, { id: 14 }] })).toBe(first);
  });

  it('walks nested groups', () => {
    const leaf = { id: 3 };
    expect(layerToLoad({ group: 'a', layers: [{ group: 'b', layers: [leaf] }] })).toBe(leaf);
  });
});
