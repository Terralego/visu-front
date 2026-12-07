import React from 'react';
import { act, render } from '@testing-library/react';

import ClusterLayer from './ClusterLayer';

const rendered = { sources: [], layers: [] };

vi.mock('react-map-gl/maplibre', () => ({
  Source: props => {
    rendered.sources.push(props);
    return null;
  },
  Layer: props => {
    rendered.layers.push(props);
    return null;
  },
}));

const fakeMap = ids => {
  const handlers = {};
  return {
    handlers,
    ids,
    getMaxZoom: () => 18,
    getZoom: () => 5,
    querySourceFeatures: vi.fn(() => ids.current.map(id => ({ properties: { _id: id } }))),
    on: vi.fn((event, handler) => { handlers[event] = [...(handlers[event] || []), handler]; }),
    off: vi.fn((event, handler) => { handlers[event] = (handlers[event] || []).filter(h => h !== handler); }),
    fire: (event, payload) => (handlers[event] || []).forEach(handler => handler(payload)),
  };
};

const layer = {
  id: 'ports',
  type: 'circle',
  source: 'src',
  'source-layer': 'sl',
  cluster: { radius: 25, steps: [10], sizes: [1, 2], colors: ['red', 'blue'] },
};

const lastData = () => rendered.sources.at(-1).data.features.map(({ properties: { _id: id } }) => id);

beforeEach(() => {
  rendered.sources = [];
  rendered.layers = [];
});

describe('ClusterLayer', () => {
  it('renders the ghost layer, the cluster source and its layers before the given layer', () => {
    render(<ClusterLayer map={fakeMap({ current: [] })} layer={layer} beforeId="next" />);
    expect(rendered.sources.at(-1).id).toBe('ports-cluster-source-0');
    expect([...new Set(rendered.layers.map(({ id }) => id))])
      .toEqual(['ports-cluster-data', 'ports-0', 'ports-unclustered-0', 'ports-count-0']);
    expect(rendered.layers.every(({ beforeId }) => beforeId === 'next')).toBe(true);
  });

  it('feeds the source from the tiles on mount, on move and when the tiles source is loaded', () => {
    const ids = { current: [1, 2] };
    const map = fakeMap(ids);
    const onMapUpdate = vi.fn();
    render(<ClusterLayer map={map} layer={layer} onMapUpdate={onMapUpdate} />);
    expect(lastData()).toEqual([1, 2]);

    ids.current = [3];
    act(() => map.fire('moveend'));
    expect(lastData()).toEqual([3]);

    ids.current = [4];
    act(() => map.fire('sourcedata', { sourceId: 'other', isSourceLoaded: true }));
    expect(lastData()).toEqual([3]);
    act(() => map.fire('sourcedata', { sourceId: 'src', isSourceLoaded: true }));
    expect(lastData()).toEqual([4]);
    expect(onMapUpdate).toHaveBeenCalledTimes(1);
  });

  it('applies the overrides through layerPropsOf', () => {
    const layerPropsOf = clusterLayer => ({ ...clusterLayer, layout: { visibility: 'none' } });
    render(<ClusterLayer map={fakeMap({ current: [] })} layer={layer} layerPropsOf={layerPropsOf} />);
    const count = rendered.layers.find(({ id }) => id === 'ports-count-0');
    expect(count.layout).toEqual({ visibility: 'none' });
  });

  it('stops listening to the map once unmounted', () => {
    const map = fakeMap({ current: [] });
    const { unmount } = render(<ClusterLayer map={map} layer={layer} />);
    unmount();
    expect(Object.values(map.handlers).flat()).toEqual([]);
  });
});
