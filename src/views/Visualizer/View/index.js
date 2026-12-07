import React, { useCallback, useMemo } from 'react';
import { connectAuthProvider } from '@terralego/core/modules/Auth';
import { withTranslation } from 'react-i18next';

import { connectView } from './context';
import View from './View';
import ViewProvider from './Provider';
import { useLayersStore } from '../../../stores/layers/store';
import { treeStateFromLayers } from '../../../stores/layers/treeState';

const ConnectedView = connectAuthProvider('authenticated')(connectView(
  'layersTreeState',
  'query',
  'map',
  'setMap',
  'setMapState',
  'mapIsResizing',
  'searchQuery',
  'setVisibleBoundingBox',
  'visibleBoundingBox',
)(withTranslation()(View)));

const LayersStoreView = props => {
  const { view: { layersTree } = {} } = props;
  const layers = useLayersStore(state => state.layers);
  const layersTreeState = useMemo(() => treeStateFromLayers(layersTree, layers), [layersTree, layers]);
  const setLayerState = useCallback(({ layer, state, reset }) =>
    useLayersStore.getState().setLayerStates([{ layer, state, reset }]), []);

  return (
    <ViewProvider {...props} layersTreeState={layersTreeState} setLayerState={setLayerState}>
      <ConnectedView {...props} />
    </ViewProvider>
  );
};

export default LayersStoreView;
