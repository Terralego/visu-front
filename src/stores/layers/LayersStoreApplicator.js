import { useEffect } from 'react';
import PropTypes from 'prop-types';

import { flattenLayersTree } from '../../views/Visualizer/View/layerOwnership';
import { useLayersStore } from './store';
import { diffWithMap, layerProperties } from './layerProperties';
import { applyHighlights, wantedHighlights } from './highlightLayers';

export const configFiltersOf = (styleLayers = []) =>
  Object.fromEntries(styleLayers.filter(({ filter }) => filter !== undefined).map(({ id, filter }) => [id, filter]));

const setters = {
  visibility: (map, layerId, value) => map.setLayoutProperty(layerId, 'visibility', value),
  filter: (map, layerId, value) => map.setFilter(layerId, value ?? null),
};

export const applyGaps = (map, gaps) => gaps.forEach(({ layerId, field, expected }) => {
  const set = setters[field] || ((target, id, value) => target.setPaintProperty(id, field, value));
  set(map, layerId, expected);
});

export const applyStore = (map, state, nodes, configFilters, { hideHighlights = false } = {}) => {
  const gaps = diffWithMap(map, layerProperties(state, nodes, map.getStyle().layers, configFilters));
  applyGaps(map, gaps);
  applyHighlights(map, wantedHighlights(state, { hideFeatures: hideHighlights }));
  return gaps;
};

export const LayersStoreApplicator = ({ map, layersTree, customStyleLayers, hideHighlights }) => {
  useEffect(() => {
    if (!map) return undefined;

    const nodes = flattenLayersTree(layersTree);
    const configFilters = configFiltersOf(customStyleLayers);
    let frame = null;

    const apply = () => {
      frame = null;
      if (!map.getStyle()) return;
      applyStore(map, useLayersStore.getState(), nodes, configFilters, { hideHighlights });
    };
    const schedule = () => {
      if (frame === null) frame = requestAnimationFrame(apply);
    };

    apply();
    const unsubscribe = useLayersStore.subscribe(schedule);
    map.on('styledata', schedule);

    return () => {
      unsubscribe();
      map.off('styledata', schedule);
      if (frame !== null) cancelAnimationFrame(frame);
    };
  }, [map, layersTree, customStyleLayers, hideHighlights]);

  return null;
};

LayersStoreApplicator.propTypes = {
  map: PropTypes.shape({}),
  layersTree: PropTypes.arrayOf(PropTypes.shape({})),
  customStyleLayers: PropTypes.arrayOf(PropTypes.shape({})),
  hideHighlights: PropTypes.bool,
};

LayersStoreApplicator.defaultProps = {
  map: undefined,
  layersTree: [],
  customStyleLayers: [],
  hideHighlights: false,
};

export default LayersStoreApplicator;
