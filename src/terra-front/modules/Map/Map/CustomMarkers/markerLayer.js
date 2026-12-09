import piechart from './piechartMarker';

export const MARKER_TYPES = { piechart };

export const isMarkerLayer = layer => layer.type in MARKER_TYPES;

export const markerLayerOf = layer => {
  const customMarker = MARKER_TYPES[layer.type];
  const paint = Object.fromEntries(
    Object.entries(layer.paint || {})
      .map(([key, value]) => [key.replace(`${layer.type}-`, `${customMarker.targetType}-`), value]),
  );
  const mergedPaint = { ...customMarker.defaultPaint, ...paint };

  return {
    type: customMarker.targetType,
    id: layer.id,
    paint: customMarker.getLayerPaint ? customMarker.getLayerPaint(mergedPaint) : mergedPaint,
    source: layer.source,
    ...(layer['source-layer'] ? { 'source-layer': layer['source-layer'] } : {}),
    ...(layer.minzoom !== undefined ? { minzoom: layer.minzoom } : {}),
    ...(layer.maxzoom !== undefined ? { maxzoom: layer.maxzoom } : {}),
    ...(layer.filter ? { filter: layer.filter } : {}),
  };
};
