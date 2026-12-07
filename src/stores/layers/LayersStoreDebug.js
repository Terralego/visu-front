import React, { useCallback, useEffect, useMemo, useState } from 'react';
import PropTypes from 'prop-types';

import { processWarningAccordingToZoom } from '@terralego/core/modules/Visualizer/services/warningZoom';

import { flattenLayersTree, layerOwnsMapboxId } from '../../views/Visualizer/View/layerOwnership';
import { useLayersStore } from './store';
import { diffWithMap, layerProperties } from './layerProperties';
import { diffHighlights, expectedHighlights } from './highlights';
import { nodeKey } from './stateHelpers';
import { LayersStoreDebugTree } from './LayersStoreDebugTree';
import { hashToState, roundTripGaps, stateToHash } from './urlState';
import { displayedStateHighlights } from './highlightLayers';
import { configFiltersOf } from './LayersStoreApplicator';

const debugMode = () =>
  (typeof window === 'undefined' ? null : new URLSearchParams(window.location.search).get('debugLayers'));

export const isLayersDebugEnabled = () => debugMode() !== null;

const panelStyle = {
  position: 'absolute',
  left: 8,
  bottom: 32,
  zIndex: 1000,
  maxWidth: 520,
  maxHeight: '60vh',
  overflow: 'auto',
  padding: 8,
  background: 'rgba(255, 255, 255, 0.92)',
  color: '#1a1a1a',
  font: '11px/1.4 monospace',
  border: '1px solid #999',
  borderRadius: 4,
  pointerEvents: 'auto',
};

const summaryColor = count => (count ? '#b00020' : '#1b7f1b');

const format = value => (value === undefined ? '—' : JSON.stringify(value));

const mapVisibilityOf = (map, nodes) => Object.fromEntries(nodes.map(node => {
  const ids = (node.layers || []).filter(id => typeof id === 'string' && map.getLayer(id));
  if (!ids.length) return [nodeKey(node), undefined];
  const { showWarning, minZoomLayer } = processWarningAccordingToZoom(map, node);
  return [nodeKey(node), {
    visible: ids.some(id => (map.getLayoutProperty(id, 'visibility') ?? 'visible') === 'visible'),
    outOfZoom: !!showWarning,
    minzoom: minZoomLayer,
  }];
}));

const gapsByNodeOf = (mapGaps, nodes) => {
  const byNode = {};
  const push = (key, text) => {
    byNode[key] = [...(byNode[key] || []), text];
  };
  mapGaps.forEach(({ nodeId, layerId, field, expected, actual }) => {
    const owner = nodeId ?? nodes.find(node => layerOwnsMapboxId(node, layerId));
    const key = typeof owner === 'string' ? owner : owner ? nodeKey(owner) : layerId;
    push(key, `store → carte ${layerId} ${field} : attendu ${format(expected)} / carte ${format(actual)}`);
  });
  return byNode;
};

const UrlPreview = ({ state, nodes }) => {
  const current = typeof window === 'undefined' ? '' : window.location.hash;
  const fromCurrent = hashToState(current, nodes);
  const simulated = stateToHash(state, nodes, fromCurrent.passthrough);
  const losses = roundTripGaps(state, nodes);
  const currentActive = Object.keys(fromCurrent.layers).filter(key => fromCurrent.layers[key].active);

  return (
    <div style={{ marginTop: 6, paddingTop: 4, borderTop: '1px solid #ccc' }} data-testid="layers-store-debug-url">
      <div>
        <strong>URL simulée</strong>
        {` ${simulated.length} car. (actuelle ${current.length}) · aller-retour `}
        <strong style={{ color: summaryColor(losses.length) }}>
          {losses.length ? `${losses.length} perte(s)` : 'complet'}
        </strong>
      </div>
      <div style={{ wordBreak: 'break-all', color: '#1565c0' }}>{decodeURIComponent(simulated) || '—'}</div>
      {losses.slice(0, 5).map(({ nodeId, field, before, after }) => (
        <div key={`${nodeId}-${field}`} style={{ color: '#b00020' }}>
          {`#${nodeId} ${field} : ${format(before)} → ${format(after)}`}
        </div>
      ))}
      <div style={{ color: '#555' }}>
        {`URL actuelle relue : actifs ${currentActive.join(', ') || '—'}`}
        {fromCurrent.legacy.length ? ` · ${fromCurrent.legacy.length} id(s) legacy convertis` : ''}
        {fromCurrent.unknown.length ? ` · inconnus : ${fromCurrent.unknown.join(', ')}` : ''}
      </div>
    </div>
  );
};

UrlPreview.propTypes = {
  state: PropTypes.shape({}).isRequired,
  nodes: PropTypes.arrayOf(PropTypes.shape({})).isRequired,
};

const highlightsOf = map => {
  const expected = expectedHighlights(useLayersStore.getState());
  return { expected, displayed: map ? displayedStateHighlights(map, expected) : {} };
};

export const LayersStoreDebug = ({ map, layersTree, customStyleLayers }) => {
  const layers = useLayersStore(state => state.layers);
  const searchIds = useLayersStore(state => state.searchIds);
  const story = useLayersStore(state => state.story);
  const details = useLayersStore(state => state.details);
  const tableSelection = useLayersStore(state => state.tableSelection);
  const hover = useLayersStore(state => state.hover);

  const [mapGaps, setMapGaps] = useState([]);
  const [mapVisibility, setMapVisibility] = useState({});

  const computeProperties = useCallback(() => (
    map && map.getStyle()
      ? layerProperties(
        useLayersStore.getState(),
        flattenLayersTree(layersTree),
        map.getStyle().layers,
        configFiltersOf(customStyleLayers),
      )
      : new Map()
  ), [map, layersTree, customStyleLayers]);

  const computeMapGaps = useCallback(
    () => (map && map.getStyle()
      ? [
        ...diffWithMap(map, computeProperties()),
        ...(({ expected, displayed }) => diffHighlights(expected, displayed))(highlightsOf(map)),
      ]
      : []),
    [map, computeProperties],
  );

  useEffect(() => {
    window.__layersStore = {
      getState: useLayersStore.getState,
      mapDiff: computeMapGaps,
      properties: () => Object.fromEntries(computeProperties()),
      highlights: () => highlightsOf(map),
    };
    return () => {
      delete window.__layersStore;
    };
  }, [map, computeMapGaps, computeProperties]);

  useEffect(() => {
    if (!map || debugMode() === 'hook') return undefined;
    const refresh = () => {
      setMapGaps(computeMapGaps());
      if (map.getStyle()) setMapVisibility(mapVisibilityOf(map, flattenLayersTree(layersTree)));
    };
    refresh();
    map.on('idle', refresh);
    return () => {
      map.off('idle', refresh);
    };
  }, [map, computeMapGaps, layersTree]);

  const nodes = useMemo(() => flattenLayersTree(layersTree), [layersTree]);
  const gapsByNode = useMemo(() => gapsByNodeOf(mapGaps, nodes), [mapGaps, nodes]);
  const orphanGaps = Object.keys(gapsByNode).filter(key => !nodes.some(node => nodeKey(node) === key));

  if (debugMode() === 'hook') return null;

  const context = { layers, searchIds, story, details, tableSelection, hover, gapsByNode, mapVisibility };

  return (
    <div style={panelStyle} data-testid="layers-store-debug">
      <div style={{ display: 'flex', gap: 12, marginBottom: 4 }}>
        <strong style={{ color: summaryColor(mapGaps.length) }}>{`store → carte : ${mapGaps.length}`}</strong>
      </div>
      <LayersStoreDebugTree layersTree={layersTree} context={context} />
      {orphanGaps.map(key => (
        <div key={key} style={{ color: '#b00020' }}>{`#${key} hors arbre : ${gapsByNode[key].join(' ; ')}`}</div>
      ))}
      <UrlPreview state={{ layers, story, details }} nodes={nodes} />
      <div style={{ marginTop: 4, color: '#555' }}>
        {`story ${story ? `étape ${story.step} → #${story.nodeId}` : '—'}`}
        {` · fiche ${details ? `#${details.nodeId} ${details.featureId}` : '—'}`}
        {` · sélection ${tableSelection.layerId ? `${tableSelection.layerId} (${tableSelection.ids.length})` : '—'}`}
      </div>
    </div>
  );
};

LayersStoreDebug.propTypes = {
  map: PropTypes.shape({}),
  layersTree: PropTypes.arrayOf(PropTypes.shape({})),
  customStyleLayers: PropTypes.arrayOf(PropTypes.shape({})),
};

LayersStoreDebug.defaultProps = {
  map: undefined,
  layersTree: [],
  customStyleLayers: [],
};

export default LayersStoreDebug;
