import { create } from 'zustand';

import {
  hoverWith,
  layersWithTotals,
  nodeKey,
  searchIdsFromFeatures,
} from './stateHelpers';
import { layersFromTreeState, layersWithLayerState } from './treeState';

const initialState = {
  layers: {},
  searchIds: {},
  story: null,
  details: null,
  tableSelection: { layerId: null, ids: [] },
  hover: {},
  hoverColors: {},
  basemap: null,
  tableExtent: null,
};

export const useLayersStore = create(set => ({
  ...initialState,
  initLayers: layersTreeState => set({ layers: layersFromTreeState(layersTreeState) }),
  setLayerStates: changes => set(({ layers }) => ({
    layers: changes.reduce((acc, { layer, state, reset }) => layersWithLayerState(acc, layer, state, reset), layers),
  })),
  setTotals: results => set(({ layers }) => ({ layers: layersWithTotals(layers, results) })),
  setSearchIds: features => set({ searchIds: searchIdsFromFeatures(features) }),
  setStory: (step, node) => set({ story: { step, nodeId: node ? nodeKey(node) : null } }),
  setDetails: details => set({ details }),
  setTableSelection: (layerId, ids) => set({ tableSelection: { layerId, ids } }),
  updateHover: change => set(({ hover, hoverColors }) => ({
    hover: hoverWith(hover, change),
    hoverColors: change.highlightColor ? { ...hoverColors, [change.layerId]: change.highlightColor } : hoverColors,
  })),
  setBasemap: basemap => set({ basemap }),
  setTableExtent: tableExtent => set({ tableExtent }),
  reset: () => set(initialState),
}));

export default useLayersStore;
