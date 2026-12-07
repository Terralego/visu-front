import { selectionHighlightColor } from '../../mui-theme';

export const DETAIL = 'feature';
export const TABLE = 'table';

const DEFAULT_COLOR = 'hsl(59, 100%, 50%)';
const TABLE_COLOR = selectionHighlightColor || '#00da12';

export const stateKey = (kind, layerId) => `${kind}:${layerId}`;

export const detailLayerId = (layerId, type) => `${type}-${layerId}-highlight`;
export const tableLayerId = (layerId, type) => `table-selection-highlight-${type}-${layerId}`;

const when = (key, on, off) => ['case', ['to-boolean', ['feature-state', key]], on, off];
const stateColor = key => ['to-color', ['coalesce', ['feature-state', key], DEFAULT_COLOR]];

const detailLayers = ({ id, type }, radius) => {
  const key = stateKey(DETAIL, id);
  const line = { type: 'line', paint: { 'line-color': stateColor(key), 'line-width': 2, 'line-opacity': when(key, 1, 0) } };
  const fill = { type: 'fill', paint: { 'fill-color': stateColor(key), 'fill-opacity': when(key, 0.4, 0) } };
  const circle = {
    type: 'circle',
    paint: {
      'circle-color': stateColor(key),
      'circle-radius': radius || 5,
      'circle-stroke-width': 2,
      'circle-opacity': when(key, 0.4, 0),
      'circle-stroke-opacity': when(key, 1, 0),
      'circle-stroke-color': stateColor(key),
    },
  };
  const byType = { line: [line], circle: [circle], fill: [line, fill] };
  return (byType[type] || []).map(layer => Object.assign({ id: detailLayerId(id, layer.type), beforeNext: true }, layer));
};

const tableLayers = ({ id, type }) => {
  const key = stateKey(TABLE, id);
  const fill = { type: 'fill', paint: { 'fill-color': TABLE_COLOR, 'fill-opacity': when(key, 0.3, 0) } };
  const line = { type: 'line', paint: { 'line-color': TABLE_COLOR, 'line-width': 2, 'line-opacity': when(key, 1, 0) } };
  const circle = {
    type: 'circle',
    paint: {
      'circle-color': TABLE_COLOR,
      'circle-radius': 8,
      'circle-opacity': when(key, 0.4, 0),
      'circle-stroke-color': TABLE_COLOR,
      'circle-stroke-width': 2,
      'circle-stroke-opacity': when(key, 1, 0),
    },
  };
  const byType = { fill: [fill, line], line: [fill, line], circle: [circle] };
  return (byType[type] || []).map(layer =>
    Object.assign({ id: tableLayerId(id, layer.type === 'circle' ? 'fill' : layer.type) }, layer));
};

export const highlightLayersOf = (map, target, kind) => {
  if (kind === TABLE) return tableLayers(target);
  const radius = target.type === 'circle' ? map.getPaintProperty(target.id, 'circle-radius') : undefined;
  return detailLayers(target, radius);
};

const nextLayerIdOf = (map, layerId) => {
  const { layers } = map.getStyle();
  return layers[layers.findIndex(({ id }) => id === layerId) + 1]?.id;
};

const ensureLayers = (map, target, kind) => {
  const missing = highlightLayersOf(map, target, kind).filter(({ id }) => !map.getLayer(id));
  if (!missing.length) return;
  const nextLayerId = nextLayerIdOf(map, target.id);
  missing.forEach(({ beforeNext, ...layer }) => map.addLayer({
    ...layer,
    source: target.source,
    ...(target.sourceLayer && { 'source-layer': target.sourceLayer }),
  }, beforeNext ? nextLayerId : undefined));
};

const hasLayers = (map, target, kind) =>
  highlightLayersOf(map, target, kind).every(({ id }) => map.getLayer(id));

export const wantedHighlights = (
  { details, tableSelection = {}, hover = {}, hoverColors = {} },
  { hideFeatures = false } = {},
) => {
  const wanted = {};
  const put = (layerId, kind, id, value) => {
    if (!layerId || id === null || id === undefined) return;
    wanted[layerId] = wanted[layerId] || {};
    wanted[layerId][kind] = { ...wanted[layerId][kind], [String(id)]: value };
  };

  if (!hideFeatures) {
    Object.entries(hover).forEach(([layerId, ids]) =>
      ids.forEach(id => put(layerId, DETAIL, id, hoverColors[layerId] || DEFAULT_COLOR)));
    if (details && details.highlightColor) {
      put(details.layerId, DETAIL, details.featureId, details.highlightColor);
    }
  }
  (tableSelection.ids || []).forEach(id => put(tableSelection.layerId, TABLE, id, true));

  return wanted;
};

const appliedByMap = new WeakMap();

export const appliedHighlightsOf = map => appliedByMap.get(map) || {};

const featureOf = ({ source, sourceLayer }, id) => ({ source, ...(sourceLayer && { sourceLayer }), id });

export const applyHighlights = (map, wanted) => {
  const applied = appliedHighlightsOf(map);
  const next = {};

  new Set([...Object.keys(wanted), ...Object.keys(applied)]).forEach(layerId => {
    const target = map.getLayer(layerId);
    if (!target || !map.getSource(target.source)) return;

    [DETAIL, TABLE].forEach(kind => {
      const key = stateKey(kind, layerId);
      const want = (wanted[layerId] || {})[kind] || {};
      const had = (applied[layerId] || {})[kind] || {};
      const ids = Object.keys(want);

      Object.keys(had)
        .filter(id => !(id in want))
        .forEach(id => map.removeFeatureState(featureOf(target, id), key));

      if (!ids.length) return;
      ensureLayers(map, target, kind);
      ids.forEach(id => {
        const feature = featureOf(target, id);
        if (map.getFeatureState(feature)[key] !== want[id]) map.setFeatureState(feature, { [key]: want[id] });
      });
      next[layerId] = { ...next[layerId], [kind]: want };
    });
  });

  appliedByMap.set(map, next);
  return next;
};

const sortedIds = ids => [...new Set(ids.map(String))].toSorted();

export const displayedStateHighlights = (map, expected) => {
  const applied = appliedHighlightsOf(map);
  const displayed = {};

  new Set([...Object.keys(expected), ...Object.keys(applied)]).forEach(layerId => {
    const target = map.getLayer(layerId);
    if (!target || !map.getSource(target.source)) return;

    const entry = { feature: [], table: [] };
    [DETAIL, TABLE].forEach(kind => {
      if (!hasLayers(map, target, kind)) return;
      const key = stateKey(kind, layerId);
      const candidates = sortedIds([
        ...((expected[layerId] || {})[kind] || []),
        ...Object.keys((applied[layerId] || {})[kind] || {}),
      ]);
      entry[kind] = candidates.filter(id => map.getFeatureState(featureOf(target, id))[key]);
    });
    if (entry.feature.length || entry.table.length) displayed[layerId] = entry;
  });

  return displayed;
};
