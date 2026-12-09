import React, { useRef } from 'react';
import PropTypes from 'prop-types';
import * as ReactMaplibre from 'react-map-gl/maplibre';
import { useShallow } from 'zustand/react/shallow';

import { useLayersStore } from './store';
import { DETAIL, highlightLayersOf, wantedHighlights } from './highlightLayers';

const { Layer } = ReactMaplibre;

const selectHighlights = ({ details, tableSelection, hover, hoverColors }) =>
  ({ details, tableSelection, hover, hoverColors });

const SEPARATOR = '|';

export const highlightTargetsOf = wanted => Object.entries(wanted)
  .flatMap(([layerId, kinds]) => Object.keys(kinds).map(kind => `${kind}${SEPARATOR}${layerId}`));

export const highlightLayerProps = (renderedLayers, anchorId, targetKeys) => {
  const indexes = new Map(renderedLayers.map(({ id }, index) => [id, index]));

  return [...targetKeys].flatMap(key => {
    const at = key.indexOf(SEPARATOR);
    const kind = key.slice(0, at);
    const index = indexes.get(key.slice(at + 1));
    if (index === undefined) return [];
    const target = renderedLayers[index];
    const beforeId = kind === DETAIL ? (renderedLayers[index + 1]?.id ?? anchorId) : undefined;

    return highlightLayersOf(target, kind).map(layer => ({
      ...layer,
      source: target.source,
      ...(target['source-layer'] && { 'source-layer': target['source-layer'] }),
      ...(beforeId && { beforeId }),
    }));
  });
};

const useAccumulatedTargets = (renderedLayers, keys) => {
  const ref = useRef({ renderedLayers, keys: new Set() });
  if (ref.current.renderedLayers !== renderedLayers) ref.current = { renderedLayers, keys: new Set() };
  keys.forEach(key => ref.current.keys.add(key));
  return ref.current.keys;
};

export const HighlightStyleLayers = ({ renderedLayers, anchorId }) => {
  const state = useLayersStore(useShallow(selectHighlights));
  const targetKeys = useAccumulatedTargets(renderedLayers, highlightTargetsOf(wantedHighlights(state)));

  return highlightLayerProps(renderedLayers, anchorId, targetKeys)
    .map(layer => <Layer key={layer.id} {...layer} />);
};

HighlightStyleLayers.propTypes = {
  renderedLayers: PropTypes.arrayOf(PropTypes.shape({})),
  anchorId: PropTypes.string,
};

HighlightStyleLayers.defaultProps = {
  renderedLayers: [],
  anchorId: undefined,
};

export default HighlightStyleLayers;
