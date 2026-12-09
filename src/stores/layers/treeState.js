import { defaultSublayerIndex } from '@terralego/core/modules/Visualizer/services/layersTreeUtils';
import { flattenLayersTree } from '../../views/Visualizer/View/layerOwnership';
import { nodeKey } from './stateHelpers';

const withoutTable = layers =>
  Object.fromEntries(Object.entries(layers).map(([key, state]) => [key, { ...state, table: false }]));

export const layersWithLayerState = (layers, node, state, reset) => {
  if (node.group) {
    const defaultIndex = defaultSublayerIndex(node.layers);
    return node.layers.reduce((acc, sublayer, index) => layersWithLayerState(
      acc,
      sublayer,
      state.active && index !== defaultIndex ? { ...state, active: false } : state,
    ), layers);
  }

  const key = nodeKey(node);
  const prev = layers[key];
  if (!prev) return layers;

  const next = { ...state };
  if (next.active === false) next.table = false;

  const base = next.table ? withoutTable(layers) : layers;
  return { ...base, [key]: { ...(reset ? {} : prev), ...next } };
};

export const layersFromTreeState = layersTreeState =>
  Object.fromEntries(Array.from(layersTreeState, ([node, state]) => [nodeKey(node), state]));

export const treeStateFromLayers = (layersTree, layers) =>
  new Map(flattenLayersTree(layersTree)
    .filter(node => layers[nodeKey(node)])
    .map(node => [node, layers[nodeKey(node)]]));
