import { create } from 'zustand';
import { devtools } from 'zustand/middleware';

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

const devtoolsEnabled = typeof window !== 'undefined'
  && new URLSearchParams(window.location.search).has('debugLayers');

export const useLayersStore = create(devtools(set => ({
  ...initialState,
  initLayers: layersTreeState => set({ layers: layersFromTreeState(layersTreeState) }, false, 'initLayers'),
  setLayerStates: changes => set(({ layers }) => ({
    layers: changes.reduce((acc, { layer, state, reset }) => layersWithLayerState(acc, layer, state, reset), layers),
  }), false, 'setLayerStates'),
  setTotals: results => set(({ layers }) => ({ layers: layersWithTotals(layers, results) }), false, 'setTotals'),
  setSearchIds: features => set({ searchIds: searchIdsFromFeatures(features) }, false, 'setSearchIds'),
  setStory: (step, node) => set({ story: { step, nodeId: node ? nodeKey(node) : null } }, false, 'setStory'),
  setDetails: details => set({ details }, false, 'setDetails'),
  setTableSelection: (layerId, ids) => set({ tableSelection: { layerId, ids } }, false, 'setTableSelection'),
  updateHover: change => set(({ hover, hoverColors }) => ({
    hover: hoverWith(hover, change),
    hoverColors: change.highlightColor ? { ...hoverColors, [change.layerId]: change.highlightColor } : hoverColors,
  }), false, 'updateHover'),
  setBasemap: basemap => set({ basemap }, false, 'setBasemap'),
  setTableExtent: tableExtent => set({ tableExtent }, false, 'setTableExtent'),
  reset: () => set(initialState, false, 'reset'),
}), { name: 'layers store', enabled: devtoolsEnabled }));

export default useLayersStore;
