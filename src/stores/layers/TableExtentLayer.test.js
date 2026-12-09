import React from 'react';
import { act, render } from '@testing-library/react';

import TableExtentLayer, { EXTENT_LAYER_ID, EXTENT_SOURCE_ID } from './TableExtentLayer';
import { useLayersStore } from './store';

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

const ring = [[0, 0], [1, 0], [1, 1], [0, 1], [0, 0]];

describe('TableExtentLayer', () => {
  afterEach(() => act(() => useLayersStore.getState().reset()));

  it('draws the table extent from the store and nothing without it', () => {
    render(<TableExtentLayer />);
    expect(rendered.layers).toEqual([]);

    act(() => useLayersStore.getState().setTableExtent(ring));
    expect(rendered.sources.at(-1)).toMatchObject({
      id: EXTENT_SOURCE_ID,
      type: 'geojson',
      data: { type: 'Feature', geometry: { type: 'Polygon', coordinates: [ring] } },
    });
    expect(rendered.layers.at(-1)).toMatchObject({ id: EXTENT_LAYER_ID, type: 'line', source: EXTENT_SOURCE_ID });
  });
});
