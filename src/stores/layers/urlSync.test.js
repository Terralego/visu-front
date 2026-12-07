import {
  detailsFeatureOf, detailsTargetFromHash, hashFromStore, layersTreeStateFromHash, writeHash,
} from './urlSync';
import { hashLayerKeys } from './urlState';

const widgetA = { component: 'synthesis', title: 'A' };

const diagramme = { id: 14, label: 'Diagramme', layers: ['mb-14'], widgets: [widgetA], initialState: { active: true } };
const communes = {
  id: 16,
  label: 'Communes RG',
  layers: ['mb-16'],
  filters: { form: [{ property: 'COMM_NAME', type: 'single' }] },
};
const grid = { id: 19, label: 'Grid', layers: ['mb-19'] };
const layersTree = [diagramme, { group: true, label: 'Groupe', layers: [communes, grid] }];

const stateOf = (map, node) => map.get(node);

describe('layersTreeStateFromHash', () => {
  it('keeps the config defaults without layers in the hash', () => {
    const state = layersTreeStateFromHash(layersTree, '#map=5/46/2');
    expect(stateOf(state, diagramme)).toEqual({ active: true, opacity: 1 });
    expect(stateOf(state, communes)).toEqual({ active: false, opacity: 1 });
  });

  it('restores layers and their options from business ids', () => {
    const state = layersTreeStateFromHash(layersTree, '#layers=16:o40:t:f(COMM_NAME=Toulouse),19');
    expect(stateOf(state, diagramme).active).toBe(false);
    expect(stateOf(state, communes)).toEqual({
      active: true, opacity: 0.4, table: true, filters: { COMM_NAME: 'Toulouse' },
    });
    expect(stateOf(state, grid)).toEqual({ active: true, opacity: 1 });
  });

  it('restores widgets by position', () => {
    const state = layersTreeStateFromHash(layersTree, '#layers=14:w0');
    expect(stateOf(state, diagramme).widgets).toEqual([widgetA]);
  });

  it('reads legacy mapbox ids and table', () => {
    const state = layersTreeStateFromHash(layersTree, '#layers=mb-16,mb-19&table=mb-16');
    expect(stateOf(state, communes)).toEqual({ active: true, opacity: 1, table: true });
    expect(stateOf(state, diagramme).active).toBe(false);
  });

  it('ignores unknown ids', () => {
    const state = layersTreeStateFromHash(layersTree, '#layers=nope');
    expect(stateOf(state, diagramme).active).toBe(true);
  });
});

describe('hashFromStore', () => {
  const nodes = [diagramme, communes, grid];
  const store = { layers: { 14: { active: true }, 16: { active: true, table: true } }, basemap: null };

  it('keeps map and basemap from the current hash and drops legacy keys', () => {
    expect(hashFromStore(store, nodes, '#map=5/46/2&basemap=3&layers=mb-14&table=mb-16'))
      .toBe('#map=5/46/2&basemap=3&layers=14,16:t');
  });

  it('writes the basemap chosen in the store and the hidden tree', () => {
    expect(hashFromStore({ ...store, basemap: 7 }, nodes, '#basemap=3', { treeHidden: true }))
      .toBe('#basemap=7&tree=false&layers=14,16:t');
  });
});

describe('hashLayerKeys', () => {
  it('returns the node part of each layer token', () => {
    expect(hashLayerKeys('#layers=14:o30:f(A=a%2Cb),mb-16&map=1/2/3')).toEqual(['14', 'mb-16']);
    expect(hashLayerKeys('#map=1/2/3')).toEqual([]);
  });
});

describe('writeHash', () => {
  afterEach(() => window.history.replaceState(null, '', '/'));

  it('replaces the hash without adding a history entry', () => {
    window.history.replaceState(null, '', '/view/vue?debugLayers#layers=1');
    const { length } = window.history;
    writeHash('#layers=2');
    expect(window.location.hash).toBe('#layers=2');
    expect(window.location.search).toBe('?debugLayers');
    expect(window.history.length).toBe(length);
  });
});

describe('detailsTargetFromHash', () => {
  const interactions = [
    { id: 'mb-16', interaction: 'displayTooltip' },
    { id: 'mb-16', interaction: 'displayDetails', highlight_color: 'red' },
  ];

  it('finds the details interaction of the node and the feature id', () => {
    expect(detailsTargetFromHash('#layers=16:d(FR%2D31555)', layersTree, interactions)).toEqual({
      interaction: interactions[1],
      featureId: 'FR-31555',
    });
  });

  it('returns null without details or interaction', () => {
    expect(detailsTargetFromHash('#layers=16', layersTree, interactions)).toBeNull();
    expect(detailsTargetFromHash('#layers=19:d(1)', layersTree, interactions)).toBeNull();
  });
});

describe('detailsFeatureOf', () => {
  it('builds a minimal feature on the style layer source', () => {
    const map = { getLayer: () => ({ source: 'terra_10', sourceLayer: 'communes' }) };
    expect(detailsFeatureOf(map, 'mb-16', 'FR-1')).toEqual({
      type: 'Feature',
      properties: { _id: 'FR-1' },
      layer: { id: 'mb-16' },
      source: 'terra_10',
      sourceLayer: 'communes',
    });
  });
});
