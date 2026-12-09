import {
  hoverWith,
  layersWithTotals,
  nodeKey,
  searchIdsFromFeatures,
} from './stateHelpers';
import { useLayersStore } from './store';

const nodeA = { id: 6, layers: ['aaa'] };
const nodeB = { id: 14, layers: ['bbb', 'ccc'] };
const nodeWithoutId = { layers: ['ddd'] };

const treeState = () => new Map([
  [nodeA, { active: true, opacity: 0.5, filters: { name: 'x' }, total: 3 }],
  [nodeB, { active: false, opacity: 1, loading: false }],
]);

describe('nodeKey', () => {
  it('uses the node id, then its first map layer', () => {
    expect(nodeKey(nodeA)).toBe('6');
    expect(nodeKey(nodeWithoutId)).toBe('ddd');
  });
});

describe('layersWithTotals', () => {
  it('sets the total of each known layer', () => {
    const layers = layersWithTotals({ 6: { active: true } }, [
      { layer: nodeA, state: { total: 12 } },
      { layer: nodeB, state: { total: null } },
    ]);
    expect(layers).toEqual({ 6: { active: true, total: 12 } });
  });
});

describe('hoverWith', () => {
  it('adds, replaces and removes hovered ids by map layer', () => {
    const one = hoverWith({}, { layerId: 'aaa', featureId: '1' });
    expect(one).toEqual({ aaa: ['1'] });
    expect(hoverWith(one, { layerId: 'aaa', featureId: '2' })).toEqual({ aaa: ['1', '2'] });
    expect(hoverWith(one, { layerId: 'aaa', featureId: '1' })).toEqual({ aaa: ['1'] });
    expect(hoverWith(one, { layerId: 'aaa', featureId: '2', unique: true })).toEqual({ aaa: ['2'] });
    expect(hoverWith(one, { layerId: 'aaa', featureId: '1', remove: true })).toEqual({ aaa: [] });
  });
});

describe('searchIdsFromFeatures', () => {
  it('maps node ids to feature ids', () => {
    expect(searchIdsFromFeatures({ 6: { features: ['a', 'b'], layers: ['aaa'] } }))
      .toEqual({ 6: ['a', 'b'] });
    expect(searchIdsFromFeatures(undefined)).toEqual({});
  });
});

describe('useLayersStore', () => {
  beforeEach(() => useLayersStore.getState().reset());

  it('holds the tree state, totals and search ids', () => {
    const { initLayers, setTotals, setSearchIds } = useLayersStore.getState();
    initLayers(treeState());
    setTotals([{ layer: nodeA, state: { total: 3 } }]);
    setSearchIds({ 6: { features: ['a'] } });

    const { layers, searchIds } = useLayersStore.getState();
    expect(layers).toEqual({
      6: { active: true, opacity: 0.5, filters: { name: 'x' }, total: 3 },
      14: { active: false, opacity: 1, loading: false },
    });
    expect(searchIds).toEqual({ 6: ['a'] });
  });

  it('records story step, details and table selection', () => {
    const { setStory, setDetails, setTableSelection } = useLayersStore.getState();
    setStory(1, nodeB);
    setDetails({ nodeId: '6', layerId: 'aaa', featureId: 'f1' });
    setTableSelection('aaa', ['f1', 'f2']);

    const { story, details, tableSelection } = useLayersStore.getState();
    expect(story).toEqual({ step: 1, nodeId: '14' });
    expect(details).toEqual({ nodeId: '6', layerId: 'aaa', featureId: 'f1' });
    expect(tableSelection).toEqual({ layerId: 'aaa', ids: ['f1', 'f2'] });
  });

  it('tracks hovered features', () => {
    useLayersStore.getState().updateHover({ layerId: 'aaa', featureId: '1', unique: true });
    expect(useLayersStore.getState().hover).toEqual({ aaa: ['1'] });
  });

  it('resets to an empty state', () => {
    useLayersStore.getState().initLayers(treeState());
    useLayersStore.getState().reset();
    expect(useLayersStore.getState().layers).toEqual({});
  });
});
