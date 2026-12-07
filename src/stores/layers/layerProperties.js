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

const sameFilter = (actual, expected) =>
  (actual ?? null) === (expected ?? null) || JSON.stringify(actual) === JSON.stringify(expected);

const sameOpacity = (actual, expected) =>
  actual === expected
  || (actual === undefined && expected === 1)
  || JSON.stringify(actual) === JSON.stringify(expected);

export const diffWithMap = (map, properties) => {
  const gaps = [];

  properties.forEach(({ nodeId, visibility, opacity, ...rest }, layerId) => {
    if (!map.getLayer(layerId)) return;

    const actualVisibility = map.getLayoutProperty(layerId, 'visibility') ?? 'visible';
    if (actualVisibility !== visibility) {
      gaps.push({ nodeId, layerId, field: 'visibility', expected: visibility, actual: actualVisibility });
    }

    if (opacity) {
      const actual = map.getPaintProperty(layerId, opacity.property);
      if (!sameOpacity(actual, opacity.value)) {
        gaps.push({ nodeId, layerId, field: opacity.property, expected: opacity.value, actual });
      }
    }

    if ('filter' in rest) {
      const actual = map.getFilter(layerId);
      if (!sameFilter(actual, rest.filter)) {
        gaps.push({ nodeId, layerId, field: 'filter', expected: rest.filter, actual });
      }
    }
  });

  return gaps;
};
