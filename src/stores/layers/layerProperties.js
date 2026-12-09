import { PREFIXES } from '@terralego/core/modules/Map/services/cluster';
import { getOpacityProperty } from '@terralego/core/modules/Map/services/mapUtils';
import { filterFromFeatureIds, isCluster } from '@terralego/core/modules/Visualizer/services/layersTreeUtils';

import { nodeKey } from './stateHelpers';

export const relatedLayerIds = (styleLayerIds, layerId) => {
  const regexp = new RegExp(`^${layerId}(-(${PREFIXES.join('|')}))?(-[0-9]+)?$`);
  return styleLayerIds.filter(id => regexp.test(id) || id === `${layerId}-label`);
};

const expectedFilter = (layerId, ids, configFilters) =>
  (ids ? filterFromFeatureIds(ids) : configFilters[layerId]);

export const layerProperties = ({ layers, story, searchIds = {} }, nodes, styleLayers, configFilters = {}) => {
  const styleLayerIds = styleLayers.map(({ id }) => id);
  const types = Object.fromEntries(styleLayers.map(({ id, type }) => [id, type]));
  const sources = Object.fromEntries(styleLayers.map(({ id, source = '' }) => [id, source]));
  const properties = new Map();

  nodes.forEach(node => {
    const key = nodeKey(node);
    const state = layers[key];
    if (!state) return;

    const visible = story ? story.nodeId === key : !!state.active;
    const { layers: mapLayers = [], ignore: { opacity: ignoreOpacity = [] } = {} } = node;

    mapLayers
      .filter(layerId => typeof layerId === 'string')
      .forEach(layerId => {
        relatedLayerIds(styleLayerIds, layerId).forEach(id => {
          const property = getOpacityProperty(types[id]);
          const withOpacity = state.opacity !== undefined && property && !ignoreOpacity.includes(layerId);
          const withFilter = id === layerId && state.active && !isCluster(sources[id], layerId);
          properties.set(id, {
            nodeId: key,
            visibility: visible ? 'visible' : 'none',
            ...(withOpacity && { opacity: { property, value: state.opacity } }),
            ...(withFilter && { filter: expectedFilter(layerId, searchIds[key], configFilters) }),
          });
        });
      });
  });

  return properties;
};
