import React, { useContext, useMemo } from 'react';
import PropTypes from 'prop-types';
import { useShallow } from 'zustand/react/shallow';

import CustomStyleLayers from '@terralego/core/modules/Map/Map/CustomStyleLayers';
import { MapContext } from '@terralego/core/modules/Map/Map/Map';
import { declaredLayers } from '@terralego/core/modules/Map/Map/customLayers';
import { flattenLayersTree } from '../../views/Visualizer/View/layerOwnership';
import { useLayersStore } from './store';
import { layerProperties } from './layerProperties';
import { LayersStoreApplicator, configFiltersOf } from './LayersStoreApplicator';
import HighlightStyleLayers from './HighlightStyleLayers';
import TableExtentLayer from './TableExtentLayer';

const selectLayerState = ({ layers, story, searchIds }) => ({ layers, story, searchIds });

export const StoreLayers = ({ layersTree, customStyle, hideHighlights, onClusterUpdate, onMapUpdate }) => {
  const { map, anchorId } = useContext(MapContext);
  const state = useLayersStore(useShallow(selectLayerState));
  const styleLayers = customStyle?.layers;
  const nodes = useMemo(() => flattenLayersTree(layersTree), [layersTree]);
  const declared = useMemo(() => declaredLayers(styleLayers), [styleLayers]);
  const configFilters = useMemo(() => configFiltersOf(styleLayers), [styleLayers]);
  const overrides = useMemo(
    () => layerProperties(state, nodes, declared, configFilters),
    [state, nodes, declared, configFilters],
  );

  return (
    <>
      <CustomStyleLayers
        map={map}
        customStyle={customStyle}
        overrides={overrides}
        anchorId={anchorId}
        onClusterUpdate={onClusterUpdate}
        onMapUpdate={onMapUpdate}
      />
      <HighlightStyleLayers renderedLayers={declared} anchorId={anchorId} />
      <TableExtentLayer />
      <LayersStoreApplicator map={map} hideHighlights={hideHighlights} />
    </>
  );
};

StoreLayers.propTypes = {
  layersTree: PropTypes.arrayOf(PropTypes.shape({})),
  customStyle: PropTypes.shape({}),
  hideHighlights: PropTypes.bool,
  onClusterUpdate: PropTypes.func,
  onMapUpdate: PropTypes.func,
};

StoreLayers.defaultProps = {
  layersTree: [],
  customStyle: {},
  hideHighlights: false,
  onClusterUpdate: undefined,
  onMapUpdate: undefined,
};

export default StoreLayers;
