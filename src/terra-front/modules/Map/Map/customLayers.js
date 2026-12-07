import { clusterStyle, ghostLayerId } from '../services/cluster';
import { isMarkerLayer, markerLayerOf } from './CustomMarkers/markerLayer';

const LABEL_LAYER_TYPES = new Set(['fill', 'circle', 'line']);

export const isClusterLayer = layer => !!layer.cluster;

const hasFixedLabel = layer =>
  layer.advanced_style?.show_value_on_map?.type === 'fixed' && LABEL_LAYER_TYPES.has(layer.type);

export const labelLayerOf = ({ id, source, 'source-layer': sourceLayer, advanced_style: advancedStyle }) => {
  const {
    value: label,
    font_size: labelSize = 12,
    anchor: labelAnchor = 'center',
    color: labelColor = '#000',
    halo_color: labelHaloColor = '#fff',
    offset_x: offsetX = 0,
    offset_y: offsetY = 0,
    placement: symbolPlacement = 'point',
  } = advancedStyle.show_value_on_map;

  return {
    id: `${id}-label`,
    type: 'symbol',
    source,
    'source-layer': sourceLayer,
    layout: {
      'symbol-placement': symbolPlacement,
      'text-field': label,
      'text-size': labelSize,
      'text-anchor': labelAnchor,
      'text-offset': [offsetX, offsetY],
    },
    paint: {
      'text-color': labelColor,
      'text-halo-color': labelHaloColor,
      'text-halo-width': 1,
    },
  };
};

const hasInlineSource = ({ source }) => !!source && typeof source === 'object';

export const inlineSourcesOf = (layers = []) =>
  layers.filter(hasInlineSource).map(({ id, source }) => ({ ...source, id }));

const withSourceId = layer => (hasInlineSource(layer) ? { ...layer, source: layer.id } : layer);

export const styleLayerEntries = (rawLayers = []) => rawLayers.map(withSourceId).flatMap(layer => {
  if (isMarkerLayer(layer)) return [{ id: layer.id, layer, marker: true }];
  if (isClusterLayer(layer)) return [{ id: layer.id, layer, cluster: true, bottomId: ghostLayerId(layer.id) }];
  const entry = { id: layer.id, layer };
  return hasFixedLabel(layer) ? [entry, { id: `${layer.id}-label`, layer: labelLayerOf(layer) }] : [entry];
});

const clusterLayersOf = layer => clusterStyle(layer).groups.flatMap(({ layers }) => layers);

const renderedLayersOf = ({ layer, cluster, marker }) => {
  if (cluster) return clusterLayersOf(layer);
  return [marker ? markerLayerOf(layer) : layer];
};

export const declaredLayers = layers => styleLayerEntries(layers).flatMap(renderedLayersOf);

export const withBeforeIds = (entries, anchorId) => {
  let next = anchorId;
  return entries
    .toReversed()
    .map(entry => {
      const placed = { ...entry, beforeId: next };
      next = entry.bottomId || entry.id;
      return placed;
    })
    .toReversed();
};

export const firstSymbolId = (layers = []) => layers.find(({ type }) => type === 'symbol')?.id;

const DRAW_SOURCE_PREFIX = 'mapbox-gl-draw';

export const carryDrawLayers = (previous, next) => {
  if (!previous) return next;
  const drawSources = Object.fromEntries(
    Object.entries(previous.sources).filter(([id]) => id.startsWith(DRAW_SOURCE_PREFIX)),
  );
  if (!Object.keys(drawSources).length) return next;
  const drawLayers = previous.layers.filter(({ source }) => source in drawSources);

  return {
    ...next,
    sources: { ...next.sources, ...drawSources },
    layers: [...next.layers, ...drawLayers],
  };
};
