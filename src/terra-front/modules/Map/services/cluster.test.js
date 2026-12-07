import { clusterFeatures, clusterStyle, getClusteredFeatures, getPaintExpression } from './cluster';

it('should get paint expression', () => {
  expect(getPaintExpression([1, 2, 3], [4, 5, 6, 7])).toEqual([
    'case',
    ['<', ['get', 'point_count'], 1], 4,
    ['<', ['get', 'point_count'], 2], 5,
    ['<', ['get', 'point_count'], 3], 6,
    7,
  ]);
});

const layer = {
  id: 'layer',
  type: 'circle',
  source: 'source',
  'source-layer': 'source-layer',
  paint: { 'circle-color': 'red' },
  cluster: {
    radius: 25,
    steps: [10, 20],
    sizes: [1, 2, 3],
    colors: ['red', 'blue', 'green'],
  },
};

describe('clusterStyle', () => {
  it('describes the ghost layer feeding the cluster with tiles', () => {
    expect(clusterStyle(layer, 18).ghost).toEqual({
      id: 'layer-cluster-data',
      type: 'circle',
      source: 'source',
      'source-layer': 'source-layer',
      minzoom: 0,
      maxzoom: 24,
      paint: { 'circle-color': 'transparent' },
    });
  });

  it('describes one geojson source and its three layers for a single radius', () => {
    const { groups: [group, ...others] } = clusterStyle(layer, 18);
    expect(others).toEqual([]);
    expect(group.source).toEqual({
      id: 'layer-cluster-source-0',
      type: 'geojson',
      cluster: true,
      clusterMaxZoom: 19,
      clusterRadius: 25,
      maxzoom: 19,
    });
    const [clustered, unclustered, count] = group.layers;
    expect(clustered).toMatchObject({
      id: 'layer-0',
      type: 'circle',
      source: 'layer-cluster-source-0',
      filter: ['has', 'point_count'],
      paint: {
        'circle-radius': getPaintExpression([10, 20], [1, 2, 3]),
        'circle-color': getPaintExpression([10, 20], ['red', 'blue', 'green']),
        'circle-stroke-width': 5,
      },
      minzoom: 0,
      maxzoom: 24,
    });
    expect(unclustered).toMatchObject({
      id: 'layer-unclustered-0',
      type: 'circle',
      source: 'layer-cluster-source-0',
      filter: ['!', ['has', 'point_count']],
      paint: { 'circle-color': 'red' },
    });
    expect(count).toMatchObject({
      id: 'layer-count-0',
      type: 'symbol',
      layout: { 'text-field': '{point_count_abbreviated}', 'text-font': ['DIN Offc Pro Medium', 'Arial Unicode MS Bold'] },
      paint: { 'text-color': '#000000' },
    });
  });

  it('uses the custom font, paint and source filter', () => {
    const { groups: [{ source, layers: [clustered, , count] }] } = clusterStyle({
      ...layer,
      filter: ['==', 'a', 1],
      cluster: { ...layer.cluster, font: { family: ['Noto'], color: 'pink' }, paint: { 'circle-pitch-scale': 'map' } },
    });
    expect(source.filter).toEqual(['==', 'a', 1]);
    expect(clustered.paint['circle-pitch-scale']).toBe('map');
    expect(count.layout['text-font']).toEqual(['Noto']);
    expect(count.paint['text-color']).toBe('pink');
  });

  it('creates one group per radius with its own zoom range', () => {
    const { groups } = clusterStyle({
      ...layer,
      cluster: { ...layer.cluster, radius: [{ value: 25, maxzoom: 16 }, { value: 10, minzoom: 16 }] },
    });
    expect(groups.map(({ source }) => [source.id, source.clusterRadius])).toEqual([
      ['layer-cluster-source-0', 25],
      ['layer-cluster-source-1', 10],
    ]);
    expect(groups.map(({ layers: [clustered] }) => [clustered.minzoom, clustered.maxzoom])).toEqual([[0, 16], [16, 24]]);
  });
});

describe('clusterFeatures', () => {
  const mapWith = (zoom, ids) => ({
    getZoom: () => zoom,
    querySourceFeatures: vi.fn(() => ids.map(id => ({ properties: { _id: id } }))),
  });

  it('returns null out of the layer zoom range', () => {
    const map = mapWith(4, []);
    expect(clusterFeatures(map, { ...layer, minzoom: 10 })).toBeNull();
    expect(map.querySourceFeatures).not.toHaveBeenCalled();
  });

  it('deduplicates the source features and passes them through onClusterUpdate', () => {
    const map = mapWith(4, [1, 2, 1, 3]);
    const onClusterUpdate = vi.fn(({ features }) => features.slice(1));
    expect(clusterFeatures(map, { id: 'foo', source: 'bar', 'source-layer': 'baz', cluster: {} }, onClusterUpdate))
      .toEqual([{ properties: { _id: 2 } }, { properties: { _id: 3 } }]);
    expect(map.querySourceFeatures).toHaveBeenCalledWith('bar', { sourceLayer: 'baz' });
    expect(onClusterUpdate).toHaveBeenCalledWith({
      layer: 'foo',
      source: 'bar',
      sourceLayer: 'baz',
      features: [1, 2, 3].map(id => ({ properties: { _id: id } })),
    });
  });

  it('falls back to an empty list when onClusterUpdate returns nothing', () => {
    expect(clusterFeatures(mapWith(4, [1]), layer, () => undefined)).toEqual([]);
  });
});

it('should get clustered features', async () => {
  const featuresMock = [{}, {}];
  const sourceMock = {
    getClusterLeaves: vi.fn(() => Promise.resolve(featuresMock)),
  };
  const map = {
    getSource: vi.fn(() => sourceMock),
    getZoom: () => 4,
  };
  const features = await getClusteredFeatures(map, {
    source: 'source',
    properties: {
      cluster: true,
      cluster_id: 1,
    },
  });
  expect(features).toBe(featuresMock);
  expect(map.getSource).toHaveBeenCalledWith('source');
  expect(sourceMock.getClusterLeaves).toHaveBeenCalled();
  expect(sourceMock.getClusterLeaves.mock.calls[0][0]).toBe(1);
  expect(sourceMock.getClusterLeaves.mock.calls[0][1]).toBe(-1);
  expect(sourceMock.getClusterLeaves.mock.calls[0][2]).toBe(0);

  const noFeature = await getClusteredFeatures(map, {
    source: 'source',
    properties: {},
  });
  expect(noFeature).toBeNull();

  const noFeatureAtAll = await getClusteredFeatures(map);
  expect(noFeatureAtAll).toBeNull();

  sourceMock.getClusterLeaves = () => Promise.reject(new Error());
  const noFeaturesFound = await getClusteredFeatures(map, {
    source: 'source',
    properties: {
      cluster: true,
      cluster_id: 1,
    },
  });
  expect(noFeaturesFound).toBeNull();
});
