import { Marker } from 'maplibre-gl';
import { getLayerOpacity } from '../../services/mapUtils';
import { MARKER_TYPES } from './markerLayer';

export const syncCustomMarkers = (layer, map) => {
  const customMarker = MARKER_TYPES[layer.type];
  const updateParameters = customMarker.getUpdateParameters(layer);
  const markers = {};
  let markersOnScreen = {};
  let opacity = 1;

  const removeOnScreen = () => {
    Object.values(markersOnScreen).forEach(marker => marker.remove());
    markersOnScreen = {};
  };

  const updateMarkers = () => {
    const mapLayer = map.getLayer(layer.id);
    if (!mapLayer || mapLayer.visibility === 'none') {
      removeOnScreen();
      return;
    }
    const newMarkers = {};
    const features = map.queryRenderedFeatures({ layers: [layer.id] });
    const layerOpacity = getLayerOpacity(map, layer.id);

    features.forEach(feature => {
      const coords = feature.geometry.coordinates;
      const idCoords = coords.join('');
      const { paint: layerPaint = {} } = feature.layer;

      let marker = markers[idCoords];
      if (!marker) {
        const el = customMarker.createMarker(feature.properties, updateParameters, layerPaint);
        el.style.pointerEvents = 'none';
        marker = new Marker({ element: el }).setLngLat(coords);
        markers[idCoords] = marker;
      }
      newMarkers[idCoords] = marker;

      if (!markersOnScreen[idCoords]) marker.addTo(map);
    });
    Object.keys(markersOnScreen).forEach(markerId => {
      if (!newMarkers[markerId]) markersOnScreen[markerId].remove();
    });
    markersOnScreen = newMarkers;

    if (layerOpacity !== opacity) {
      Object.values(markers).forEach(marker => customMarker.updateLayerOpacity(marker, layerOpacity));
      opacity = layerOpacity;
    }
  };

  const onRender = () => {
    if (!map.getSource(layer.source) || !map.isSourceLoaded(layer.source)) return;
    updateMarkers();
  };

  map.on('render', onRender);

  return () => {
    map.off('render', onRender);
    removeOnScreen();
  };
};

export default syncCustomMarkers;
