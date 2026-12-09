import { layersFromTreeState, layersWithLayerState, treeStateFromLayers } from './treeState';
import { useLayersStore } from './store';

const nodeA = { id: 6, layers: ['aaa'] };
const nodeB = { id: 14, layers: ['bbb'] };
const sub1 = { id: 21, layers: ['s1'] };
const sub2 = { id: 22, layers: ['s2'], default: true };
const group = { group: 'Exclusive', exclusive: true, layers: [sub1, sub2] };
const tree = [nodeA, { group: 'G', layers: [nodeB, group] }];

const initial = () => ({
  6: { active: true, opacity: 1, table: true },
  14: { active: false, opacity: 0.4 },
  21: { active: false, opacity: 1 },
  22: { active: false, opacity: 1 },
});

describe('layersWithLayerState', () => {
  it('merges the new state into the layer', () => {
    expect(layersWithLayerState(initial(), nodeB, { active: true })[14]).toEqual({ active: true, opacity: 0.4 });
  });

  it('replaces the state on reset', () => {
    expect(layersWithLayerState(initial(), nodeB, { active: true }, true)[14]).toEqual({ active: true });
  });

  it('closes the table of a layer turned off', () => {
    expect(layersWithLayerState(initial(), nodeA, { active: false })[6]).toEqual({ active: false, opacity: 1, table: false });
  });

  it('keeps a single table open', () => {
    const layers = layersWithLayerState(initial(), nodeB, { table: true });
    expect(layers[6].table).toBe(false);
    expect(layers[14].table).toBe(true);
  });

  it('activates only the default layer of a group', () => {
    const layers = layersWithLayerState(initial(), group, { active: true });
    expect(layers[21].active).toBe(false);
    expect(layers[22].active).toBe(true);
  });

  it('keeps the table open when another property changes', () => {
    expect(layersWithLayerState(initial(), nodeA, { opacity: 0.5 })[6]).toEqual({ active: true, opacity: 0.5, table: true });
  });

  it('does not mutate the previous state', () => {
    const layers = initial();
    const snapshot = JSON.stringify(layers);
    layersWithLayerState(layers, nodeB, { table: true });
    layersWithLayerState(layers, group, { active: true });
    expect(JSON.stringify(layers)).toBe(snapshot);
  });

  it('ignores an unknown layer', () => {
    const layers = initial();
    expect(layersWithLayerState(layers, { id: 99 }, { active: true })).toBe(layers);
  });
});

describe('tree state and store', () => {
  beforeEach(() => useLayersStore.getState().reset());

  it('round-trips between the tree map and the store shape', () => {
    const map = treeStateFromLayers(tree, initial());
    expect(Array.from(map.keys())).toEqual([nodeA, nodeB, sub1, sub2]);
    expect(layersFromTreeState(map)).toEqual(initial());
  });

  it('leaves out nodes the store does not know', () => {
    expect(Array.from(treeStateFromLayers(tree, { 14: { active: true } }).keys())).toEqual([nodeB]);
  });

  it('applies successive changes against the latest state', () => {
    const { initLayers, setLayerStates } = useLayersStore.getState();
    initLayers(treeStateFromLayers(tree, initial()));
    setLayerStates([{ layer: sub2, state: { active: false } }]);
    setLayerStates([{ layer: sub1, state: { active: true } }, { layer: sub1, state: { loading: true } }]);
    const { layers } = useLayersStore.getState();
    expect(layers[21]).toEqual({ active: true, opacity: 1, loading: true });
    expect(layers[22].active).toBe(false);
  });
});
