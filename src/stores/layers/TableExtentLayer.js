import React, { useMemo } from 'react';
import * as ReactMaplibre from 'react-map-gl/maplibre';

import { useLayersStore } from './store';

const { Source, Layer } = ReactMaplibre;

export const EXTENT_SOURCE_ID = 'extent-indicator-source';
export const EXTENT_LAYER_ID = 'extent-indicator-layer';

const PAINT = {
  'line-color': '#000000',
  'line-width': 3,
  'line-dasharray': [4, 2],
  'line-opacity': 0.4,
};

export const extentPolygon = ring => ({
  type: 'Feature',
  properties: {},
  geometry: { type: 'Polygon', coordinates: [ring] },
});

export const TableExtentLayer = () => {
  const ring = useLayersStore(({ tableExtent }) => tableExtent);
  const data = useMemo(() => ring && extentPolygon(ring), [ring]);
  if (!data) return null;

  return (
    <>
      <Source id={EXTENT_SOURCE_ID} type="geojson" data={data} />
      <Layer id={EXTENT_LAYER_ID} type="line" source={EXTENT_SOURCE_ID} paint={PAINT} />
    </>
  );
};

export default TableExtentLayer;
