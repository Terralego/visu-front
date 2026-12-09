import { useEffect } from 'react';
import PropTypes from 'prop-types';

import { useLayersStore } from './store';
import { applyHighlights, wantedHighlights } from './highlightLayers';

export const configFiltersOf = (styleLayers = []) =>
  Object.fromEntries(styleLayers.filter(({ filter }) => filter !== undefined).map(({ id, filter }) => [id, filter]));

export const LayersStoreApplicator = ({ map, hideHighlights }) => {
  useEffect(() => {
    if (!map) return undefined;

    let frame = null;

    const apply = () => {
      frame = null;
      if (!map.getStyle()) return;
      applyHighlights(map, wantedHighlights(useLayersStore.getState(), { hideFeatures: hideHighlights }));
    };
    const schedule = () => {
      if (frame === null) frame = requestAnimationFrame(apply);
    };

    apply();
    const unsubscribe = useLayersStore.subscribe(schedule);
    map.on('styledata', schedule);

    return () => {
      unsubscribe();
      map.off('styledata', schedule);
      if (frame !== null) cancelAnimationFrame(frame);
    };
  }, [map, hideHighlights]);

  return null;
};

LayersStoreApplicator.propTypes = {
  map: PropTypes.shape({}),
  hideHighlights: PropTypes.bool,
};

LayersStoreApplicator.defaultProps = {
  map: undefined,
  hideHighlights: false,
};

export default LayersStoreApplicator;
