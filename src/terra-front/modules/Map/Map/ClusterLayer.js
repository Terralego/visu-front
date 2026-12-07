import React, { useEffect, useMemo, useState } from 'react';
import PropTypes from 'prop-types';
import * as ReactMaplibre from 'react-map-gl/maplibre';

import { clusterFeatures, clusterStyle } from '../services/cluster';

const { Source, Layer } = ReactMaplibre;

const EMPTY = [];
const REFRESH_EVENTS = ['moveend', 'zoomend', 'refreshCluster'];

export const ClusterLayer = ({ map, layer, beforeId, layerPropsOf, onClusterUpdate, onMapUpdate }) => {
  const { ghost, groups } = useMemo(() => clusterStyle(layer, map.getMaxZoom()), [layer, map]);
  const [features, setFeatures] = useState(EMPTY);

  useEffect(() => {
    let loaded = false;
    const update = () => {
      const next = clusterFeatures(map, layer, onClusterUpdate);
      if (next) setFeatures(next);
    };
    const onSourceData = ({ sourceId, isSourceLoaded }) => {
      if (sourceId !== layer.source || !isSourceLoaded) return;
      if (!loaded) {
        loaded = true;
        onMapUpdate(map);
      }
      update();
    };

    REFRESH_EVENTS.forEach(event => map.on(event, update));
    map.on('sourcedata', onSourceData);
    update();

    return () => {
      REFRESH_EVENTS.forEach(event => map.off(event, update));
      map.off('sourcedata', onSourceData);
    };
  }, [map, layer, onClusterUpdate, onMapUpdate]);

  const data = useMemo(() => ({ type: 'FeatureCollection', features }), [features]);

  return (
    <>
      <Layer key={ghost.id} {...ghost} beforeId={beforeId} />
      {groups.map(({ source, layers }) => (
        <React.Fragment key={source.id}>
          <Source {...source} data={data} />
          {layers.map(clusterLayer => (
            <Layer key={clusterLayer.id} {...layerPropsOf(clusterLayer)} beforeId={beforeId} />
          ))}
        </React.Fragment>
      ))}
    </>
  );
};

ClusterLayer.propTypes = {
  map: PropTypes.shape({}).isRequired,
  layer: PropTypes.shape({}).isRequired,
  beforeId: PropTypes.string,
  layerPropsOf: PropTypes.func,
  onClusterUpdate: PropTypes.func,
  onMapUpdate: PropTypes.func,
};

ClusterLayer.defaultProps = {
  beforeId: undefined,
  layerPropsOf: layer => layer,
  onClusterUpdate: undefined,
  onMapUpdate () {},
};

export default ClusterLayer;
