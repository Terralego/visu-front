import bbox from '@turf/bbox';
import debounce from 'lodash.debounce';

import { PREFIXES } from './cluster';

export const PREV_STATE = {};
export const LAYER_TYPES_ORDER = ['background', 'raster', 'hillshade', 'fill', 'line', 'heatmap', 'fill-extrusion', 'circle', 'symbol'];

export const getRelatedLayers = (map, layerId) => {
  const regexp = new RegExp(`^${layerId}(-(${PREFIXES.join('|')}))?(-[0-9]+)?$`);
  return map.getStyle().layers
    .filter(({ id }) => id.match(regexp) || id === `${layerId}-label`);
};

export function getOpacityProperty (type) {
  switch (type) {
    case 'background':
      return 'background-opacity';
    case 'fill':
      return 'fill-opacity';
    case 'line':
      return 'line-opacity';
    case 'symbol':
      return 'icon-opacity';
    case 'raster':
      return 'raster-opacity';
    case 'circle':
      return 'circle-opacity';
    case 'fill-extrusion':
      return 'fill-extrusion-opacity';
    case 'heatmap':
      return 'heatmap-opacity';
    default:
      return null;
  }
}

export function getLayerOpacity (map, layerId) {
  const layer = map.getLayer(layerId);
  const property = getOpacityProperty(layer.type);
  if (property) {
    return map.getPaintProperty(layerId, property);
  }
  return 1;
}

export const checkContraints = ({
  map,
  constraints = [],
  feature: { properties: { cluster } = {} } = {},
}) => {
  if (!constraints.length) return true;
  const currentZoom = map.getZoom();
  return constraints.reduce((prev, {
    minZoom = 0,
    maxZoom = Infinity,
    withLayers = [],
    isCluster,
  }) => {
    const checkZoom = currentZoom <= maxZoom && currentZoom >= minZoom;

    const checkLayers = withLayers.reduce((prevCheck, layer) => {
      const match = layer.match(/^(!)?(.+)$/);

      const visible = match[1] !== '!';
      const layerId = match[2];
      return prevCheck && visible
        ? getRelatedLayers(map, layerId).reduce((subCheck, { id }) =>
          (subCheck ||
          map.getLayoutProperty(id, 'visibility') === 'visible'), false)
        : getRelatedLayers(map, layerId).reduce((subCheck, { id }) =>
          (subCheck &&
          map.getLayoutProperty(id, 'visibility') === 'none'), true);
    }, true);

    const checkCluster = isCluster === undefined
      || !!cluster === !!isCluster;

    return prev || (checkZoom && checkLayers && checkCluster);
  }, false);
};

export function getInteractionsOnEvent ({
  eventType,
  map,
  point,
  interactions: eventInteractions,
  features = map.queryRenderedFeatures(point),
}) {
  let interactions = false;

  features.some(feature => {
    const { layer: { id: layerId } } = feature;

    const foundInteractions = eventInteractions.filter(({ id, trigger = 'click', constraints }) => {
      if (eventType !== (trigger === 'mouseover' ? 'mousemove' : trigger)) return false;

      const found = getRelatedLayers(map, id)
        .find(({ id: compatibleId }) => layerId === compatibleId);

      if (!found) {
        return false;
      }

      if (!constraints) {
        return true;
      }

      return checkContraints({ map, constraints, feature });
    });

    if (!foundInteractions.length) return false;

    interactions = {
      interactions: foundInteractions,
      feature,
      layerId,
    };

    return true;
  });

  return interactions;
}

const EVENT_PROPS = {
  click: 'onClick',
  dblclick: 'onDblClick',
  mousedown: 'onMouseDown',
  mouseup: 'onMouseUp',
  mousemove: 'onMouseMove',
  contextmenu: 'onContextMenu',
};

const hoveredLayersOf = (map, interactions, features) => {
  const featureLayerIds = new Set(features.map(({ layer: { id } }) => id));
  const hovered = new Map();
  interactions
    .filter(({ trigger }) => trigger === 'mouseover')
    .forEach(interaction => getRelatedLayers(map, interaction.id)
      .filter(({ id }) => featureLayerIds.has(id))
      .forEach(({ id }) => hovered.set(`${interaction.id}\u0000${id}`, interaction)));
  return hovered;
};

export function interactionHandlers ({ map, interactions = [], callback }) {
  if (!map) return {};

  const eventsTypes = new Set(interactions.map(({ trigger = 'click' }) => (trigger === 'mouseover' ? 'mousemove' : trigger)));

  const listener = event => {
    const { point, type: eventType } = event;

    let features;
    if (eventType === 'mousemove') {
      features = map.queryRenderedFeatures(point);
      PREV_STATE.features = features;
    }
    const interactionsSpec = getInteractionsOnEvent({ eventType, map, point, interactions, features });

    if (!interactionsSpec) return;

    const { interactions: filteredInteractionsSpec, feature, layerId } = interactionsSpec;
    filteredInteractionsSpec.forEach(interaction =>
      callback({ event, map, layerId, feature, interaction, eventType }));
  };

  const debounceListener = debounce(listener, 200);

  const handlers = {};
  eventsTypes.forEach(eventType => {
    if (EVENT_PROPS[eventType]) handlers[EVENT_PROPS[eventType]] = debounceListener;
  });

  let hovered = new Map();
  const leave = (event, left) => left.forEach(interaction => {
    const { features = [] } = PREV_STATE;
    const feature = features.find(({ layer: { id: layerId } }) => interaction.id === layerId);
    callback({ event, map, layerId: interaction.id, interaction, feature, eventType: 'mouseleave' });
  });

  const onInteractiveMove = handlers.onMouseMove;
  handlers.onMouseMove = event => {
    const features = map.queryRenderedFeatures(event.point);
    const nextHovered = hoveredLayersOf(map, interactions, features);
    leave(event, [...hovered].filter(([key]) => !nextHovered.has(key)).map(([, interaction]) => interaction));
    hovered = nextHovered;

    const clickable = getInteractionsOnEvent({ eventType: 'click', map, point: event.point, interactions, features });
    map.getCanvas().style.cursor = clickable ? 'pointer' : '';

    onInteractiveMove?.(event);
  };

  handlers.onMouseOut = event => {
    leave(event, [...hovered.values()]);
    hovered = new Map();
  };

  return handlers;
}

export function fitZoom ({ feature, map, padding = 0 }) {
  const features = feature.length ? feature : [feature];
  map.fitBounds(bbox({ type: 'FeatureCollection', features }), { padding });
}

export default {
  LAYER_TYPES_ORDER,
  getOpacityProperty,
  getInteractionsOnEvent,
  interactionHandlers,
  checkContraints,
  fitZoom,
};
