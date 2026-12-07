import React from 'react';
import { act, render } from '@testing-library/react';

import { HighlightStyleLayers, highlightLayerProps } from './HighlightStyleLayers';
import { useLayersStore } from './store';

const rendered = [];

vi.mock('react-map-gl/maplibre', () => ({
  Layer: props => {
    rendered.push(props);
    return null;
  },
}));

const layers = [
  { id: 'aaa', type: 'fill', source: 'terra_1', 'source-layer': 'occ' },
  { id: 'bbb', type: 'circle', source: 'terra_2', paint: { 'circle-radius': 7 } },
];

describe('highlightLayerProps', () => {
  it('puts detail layers right above their layer and table layers on top', () => {
    const props = highlightLayerProps(layers, 'anchor', new Set(['feature|aaa', 'feature|bbb', 'table|aaa']));
    expect(props.map(({ id, beforeId, source }) => [id, beforeId, source])).toEqual([
      ['line-aaa-highlight', 'bbb', 'terra_1'],
      ['fill-aaa-highlight', 'bbb', 'terra_1'],
      ['circle-bbb-highlight', 'anchor', 'terra_2'],
      ['table-selection-highlight-fill-aaa', undefined, 'terra_1'],
      ['table-selection-highlight-line-aaa', undefined, 'terra_1'],
    ]);
    expect(props[0]['source-layer']).toBe('occ');
    expect(props[2].paint['circle-radius']).toBe(7);
  });

  it('skips layers that are not rendered', () => {
    expect(highlightLayerProps(layers, undefined, new Set(['feature|zzz']))).toEqual([]);
  });
});

describe('HighlightStyleLayers', () => {
  afterEach(() => act(() => useLayersStore.getState().reset()));

  it('keeps the highlight layers once a feature of the layer was highlighted', () => {
    render(<HighlightStyleLayers renderedLayers={layers} />);
    expect(rendered).toEqual([]);

    act(() => useLayersStore.getState().setTableSelection('bbb', ['1']));
    expect(rendered.at(-1).id).toBe('table-selection-highlight-fill-bbb');

    rendered.length = 0;
    act(() => useLayersStore.getState().setTableSelection(null, []));
    expect(rendered.map(({ id }) => id)).toEqual(['table-selection-highlight-fill-bbb']);
  });
});
