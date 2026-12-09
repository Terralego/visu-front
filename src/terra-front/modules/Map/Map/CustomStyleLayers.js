import React from 'react';
import PropTypes from 'prop-types';
import * as ReactMaplibre from 'react-map-gl/maplibre';

import ClusterLayer from './ClusterLayer';
import MarkerLayer from './MarkerLayer';
import { inlineSourcesOf, styleLayerEntries, withBeforeIds } from './customLayers';

const { Source, Layer } = ReactMaplibre;

const sourcePropsOf = ({ id, ...attrs }) => ({
  id,
  ...(attrs.type === 'vector' ? { promoteId: '_id', ...attrs } : attrs),
});

export const layerPropsOf = (layer, override) => {
  if (!override) return layer;
  const { visibility, opacity, ...rest } = override;
  const { filter: configFilter, ...base } = layer;
  const filter = 'filter' in rest ? rest.filter : configFilter;
  const defaultOpacity = opacity?.value === 1 && layer.paint?.[opacity.property] === undefined;
  return {
    ...base,
    layout: { ...layer.layout, visibility },
    ...(opacity && !defaultOpacity && { paint: { ...layer.paint, [opacity.property]: opacity.value } }),
    ...(filter != null && { filter }),
  };
};

export const CustomStyleLayers = ({
  map,
  customStyle: { sources = [], layers = [] } = {},
  overrides,
  anchorId,
  onClusterUpdate,
  onMapUpdate,
}) => {
  const entries = withBeforeIds(styleLayerEntries(layers), anchorId).toReversed();

  return (
    <>
      {[...sources, ...inlineSourcesOf(layers)].map(source => <Source key={source.id} {...sourcePropsOf(source)} />)}
      {entries.map(({ id, layer, beforeId, cluster, marker }) => {
        const propsOf = rendered => layerPropsOf(rendered, overrides.get(rendered.id));
        if (marker) return <MarkerLayer key={id} map={map} layer={layer} beforeId={beforeId} layerPropsOf={propsOf} />;
        if (cluster) {
          return (
            <ClusterLayer
              key={id}
              map={map}
              layer={layer}
              beforeId={beforeId}
              layerPropsOf={propsOf}
              onClusterUpdate={onClusterUpdate}
              onMapUpdate={onMapUpdate}
            />
          );
        }
        return <Layer key={id} {...layerPropsOf(layer, overrides.get(id))} beforeId={beforeId} />;
      })}
    </>
  );
};

CustomStyleLayers.propTypes = {
  map: PropTypes.shape({}).isRequired,
  customStyle: PropTypes.shape({}),
  overrides: PropTypes.instanceOf(Map),
  anchorId: PropTypes.string,
  onClusterUpdate: PropTypes.func,
  onMapUpdate: PropTypes.func,
};

CustomStyleLayers.defaultProps = {
  customStyle: {},
  overrides: new Map(),
  anchorId: undefined,
  onClusterUpdate: undefined,
  onMapUpdate () {},
};

export default CustomStyleLayers;
