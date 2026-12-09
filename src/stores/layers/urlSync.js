import { useEffect } from 'react';
import PropTypes from 'prop-types';

import { initLayersStateAction } from '@terralego/core/modules/Visualizer/services/layersTreeUtils';
import { flattenLayersTree } from '../../views/Visualizer/View/layerOwnership';
import { nodeKey } from './stateHelpers';
import { useLayersStore } from './store';
import { hashToState, parseHash, stateToHash } from './urlState';

const URL_FIELDS = ['opacity', 'table', 'widgets', 'filters'];

const currentHash = () => (typeof window === 'undefined' ? '' : window.location.hash);

export const layersTreeStateFromHash = (layersTree, hash) => {
  const base = initLayersStateAction(layersTree);
  const { layers } = hashToState(hash, flattenLayersTree(layersTree));
  const hasActive = Object.values(layers).some(({ active }) => active);

  return new Map(Array.from(base, ([node, state]) => {
    const fromUrl = layers[nodeKey(node)] || {};
    const next = { ...state };
    if (hasActive) next.active = !!fromUrl.active;
    URL_FIELDS.forEach(field => {
      if (fromUrl[field] !== undefined) next[field] = fromUrl[field];
    });
    return [node, next];
  }));
};

export const buildInitialStateFromUrl = layersTree => layersTreeStateFromHash(layersTree, currentHash());

export const detailsTargetFromHash = (hash, layersTree, interactions = []) => {
  const nodes = flattenLayersTree(layersTree);
  const { details } = hashToState(hash, nodes);
  if (!details) return null;
  const node = nodes.find(candidate => nodeKey(candidate) === details.nodeId);
  const interaction = node && interactions.find(({ interaction: type, id }) =>
    type === 'displayDetails' && (node.layers || []).includes(id));
  return interaction ? { interaction, featureId: details.featureId } : null;
};

export const detailsFeatureOf = (map, layerId, featureId) => {
  const styleLayer = map.getLayer(layerId);
  return {
    type: 'Feature',
    properties: { _id: featureId },
    layer: { id: layerId },
    source: styleLayer?.source,
    sourceLayer: styleLayer?.sourceLayer,
  };
};

export const hashFromStore = (state, nodes, hash, { treeHidden = false } = {}) => {
  const { map, basemap } = parseHash(hash);
  return stateToHash(state, nodes, {
    map,
    basemap: state.basemap ?? basemap,
    tree: treeHidden ? 'false' : undefined,
  });
};

export const writeHash = hash => {
  if (hash === currentHash() || (!hash && !currentHash())) return;
  const { href } = window.location;
  window.history.replaceState(window.history.state, '', `${href.replace(/#.*$/, '')}${hash}`);
};

export const LayersStoreUrlWriter = ({ layersTree, treeHidden }) => {
  useEffect(() => {
    const nodes = flattenLayersTree(layersTree);
    let frame = null;

    const write = () => {
      frame = null;
      const state = useLayersStore.getState();
      if (!Object.keys(state.layers).length) return;
      writeHash(hashFromStore(state, nodes, currentHash(), { treeHidden }));
    };
    const schedule = () => {
      if (frame === null) frame = requestAnimationFrame(write);
    };

    schedule();
    const unsubscribe = useLayersStore.subscribe(schedule);

    return () => {
      unsubscribe();
      if (frame !== null) cancelAnimationFrame(frame);
    };
  }, [layersTree, treeHidden]);

  return null;
};

LayersStoreUrlWriter.propTypes = {
  layersTree: PropTypes.arrayOf(PropTypes.shape({})),
  treeHidden: PropTypes.bool,
};

LayersStoreUrlWriter.defaultProps = {
  layersTree: [],
  treeHidden: false,
};

export default LayersStoreUrlWriter;
