import React, { useEffect, useMemo } from 'react';
import PropTypes from 'prop-types';
import * as ReactMaplibre from 'react-map-gl/maplibre';

import { syncCustomMarkers } from './CustomMarkers/customMarker';
import { markerLayerOf } from './CustomMarkers/markerLayer';

const { Layer } = ReactMaplibre;

export const MarkerLayer = ({ map, layer, beforeId, layerPropsOf }) => {
  const markerLayer = useMemo(() => markerLayerOf(layer), [layer]);

  useEffect(() => syncCustomMarkers(layer, map), [map, layer]);

  return <Layer {...layerPropsOf(markerLayer)} beforeId={beforeId} />;
};

MarkerLayer.propTypes = {
  map: PropTypes.shape({}).isRequired,
  layer: PropTypes.shape({}).isRequired,
  beforeId: PropTypes.string,
  layerPropsOf: PropTypes.func,
};

MarkerLayer.defaultProps = {
  beforeId: undefined,
  layerPropsOf: layer => layer,
};

export default MarkerLayer;
