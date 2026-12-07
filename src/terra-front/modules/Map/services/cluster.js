import { REGULAR_FONT } from '../helpers/glyphs';

export const PREFIX_SOURCE = 'cluster-source';
export const PREFIX_UNCLUSTERED = 'unclustered';
export const PREFIX_COUNT = 'count';
export const PREFIXES = [PREFIX_UNCLUSTERED, PREFIX_COUNT];

export const getPaintExpression = (steps, values) => ['case',
  ...[...steps, null].reduce((rules, step, key) =>
    [
      ...rules,
      ...step
        ? [['<', ['get', 'point_count'], step], values[key]]
        : [values[key]],
    ],
  []),
];

const withoutUndefined = object =>
  Object.fromEntries(Object.entries(object).filter(([, value]) => value !== undefined));

export const ghostLayerId = id => `${id}-cluster-data`;

const radiiOf = (radius, minzoom, maxzoom) => (Array.isArray(radius) ? radius : [{ value: radius }])
  .map(({ value, minzoom: from = minzoom, maxzoom: to = maxzoom }) => ({ value, minzoom: from, maxzoom: to }));

export const clusterStyle = (layer, mapMaxZoom = 24) => {
  const {
    id,
    source,
    'source-layer': sourceLayer,
    cluster: {
      radius,
      maxZoom: clusterMaxZoom = Math.floor(mapMaxZoom) + 1,
      steps,
      sizes,
      colors,
      font: {
        family = [REGULAR_FONT],
        color = '#000000',
      } = {},
      border = 5,
      paint: clusterPaint = {},
    },
    paint: layerPaint = {},
    layout: layerLayout = {},
    filter,
    ...layerProps
  } = layer;
  const { minzoom: layerMinzoom = 0, maxzoom: layerMaxzoom = 24 } = layer;

  const ghost = withoutUndefined({
    id: ghostLayerId(id),
    type: 'circle',
    source,
    'source-layer': sourceLayer,
    minzoom: layerMinzoom,
    maxzoom: layerMaxzoom,
    paint: { 'circle-color': 'transparent' },
  });

  const clusterLayerPaint = {
    ...clusterPaint,
    'circle-radius': getPaintExpression(steps, sizes),
    'circle-color': getPaintExpression(steps, colors),
    'circle-stroke-width': border,
    'circle-stroke-opacity': 0.4,
    'circle-stroke-color': getPaintExpression(steps, colors),
  };

  const groups = radiiOf(radius, layerMinzoom, layerMaxzoom).map(({ value, minzoom, maxzoom }, index) => {
    const sourceId = `${id}-${PREFIX_SOURCE}-${index}`;
    return {
      source: withoutUndefined({
        id: sourceId,
        type: 'geojson',
        cluster: true,
        clusterMaxZoom,
        clusterRadius: value,
        maxzoom: clusterMaxZoom,
        filter,
      }),
      layers: [
        {
          ...layerProps,
          id: `${id}-${index}`,
          type: 'circle',
          source: sourceId,
          filter: ['has', 'point_count'],
          paint: clusterLayerPaint,
          minzoom,
          maxzoom,
        },
        {
          type: 'circle',
          ...layerProps,
          id: `${id}-${PREFIX_UNCLUSTERED}-${index}`,
          source: sourceId,
          filter: ['!', ['has', 'point_count']],
          paint: layerPaint,
          layout: layerLayout,
          minzoom,
          maxzoom,
        },
        {
          ...layerProps,
          id: `${id}-${PREFIX_COUNT}-${index}`,
          type: 'symbol',
          source: sourceId,
          filter: ['has', 'point_count'],
          layout: {
            'text-field': '{point_count_abbreviated}',
            'text-font': family,
            'text-size': getPaintExpression(steps, sizes),
            'text-allow-overlap': true,
          },
          paint: { 'text-color': color },
          minzoom,
          maxzoom,
        },
      ],
    };
  });

  return { ghost, groups };
};

export const clusterFeatures = (map, layer, onClusterUpdate = ({ features }) => features) => {
  const {
    id,
    source,
    'source-layer': sourceLayer,
    minzoom: layerMinzoom = 0,
    maxzoom: layerMaxzoom = 24,
    cluster,
    ...extraLayerData
  } = layer;
  const zoom = map.getZoom();
  if (layerMinzoom > zoom || layerMaxzoom < zoom) return null;

  const allFeatures = Array.from(
    map.querySourceFeatures(source, { sourceLayer })
      .reduce((all, feature) => all.set(feature.properties._id, feature), new Map())
      .values(),
  );

  return onClusterUpdate({
    layer: id,
    features: allFeatures,
    source,
    sourceLayer,
    ...extraLayerData,
  }) || [];
};

export const getClusteredFeatures = (map, feature = {}) => new Promise(resolve => {
  const { source, properties: { cluster, cluster_id: clusterId } = {} } = feature;
  if (!cluster) resolve(null);
  else {
    map.getSource(source).getClusterLeaves(clusterId, -1, 0)
      .then(features => resolve(features || null), () => resolve(null));
  }
});

export default { clusterStyle, clusterFeatures, getClusteredFeatures };
