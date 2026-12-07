import React, { useMemo } from 'react';
import PropTypes from 'prop-types';
import { useShallow } from 'zustand/react/shallow';

import CustomStyleLayers from '@terralego/core/modules/Map/Map/CustomStyleLayers';
import { declaredLayers } from '@terralego/core/modules/Map/Map/customLayers';
import { flattenLayersTree } from '../../views/Visualizer/View/layerOwnership';
import { useLayersStore } from './store';
import { layerProperties } from './layerProperties';
import { configFiltersOf } from './LayersStoreApplicator';
import HighlightStyleLayers from './HighlightStyleLayers';
import TableExtentLayer from './TableExtentLayer';

const selectLayerState = ({ layers, story, searchIds }) => ({ layers, story, searchIds });

export const StoreLayers = ({ layersTree, customStyle, ...props }) => {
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
      <CustomStyleLayers {...props} customStyle={customStyle} overrides={overrides} />
      <HighlightStyleLayers renderedLayers={declared} anchorId={props.anchorId} />
      <TableExtentLayer />
    </>
  );
};

StoreLayers.propTypes = {
  layersTree: PropTypes.arrayOf(PropTypes.shape({})),
  customStyle: PropTypes.shape({}),
};

StoreLayers.defaultProps = {
  layersTree: [],
  customStyle: {},
};

export default StoreLayers;
