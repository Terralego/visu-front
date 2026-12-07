import { layerPropsOf } from './CustomStyleLayers';

vi.mock('react-map-gl/maplibre', () => ({ Source: () => null, Layer: () => null }));

const layer = {
  id: 'a',
  type: 'fill',
  source: 's',
  layout: { 'fill-sort-key': 1 },
  paint: { 'fill-color': 'red' },
  filter: ['==', 'x', 1],
};

describe('layerPropsOf', () => {
  it('returns the config layer untouched without override', () => {
    expect(layerPropsOf(layer, undefined)).toBe(layer);
  });

  it('sets visibility and keeps the config filter when the override has none', () => {
    expect(layerPropsOf(layer, { visibility: 'none' })).toEqual({
      ...layer,
      layout: { 'fill-sort-key': 1, visibility: 'none' },
    });
  });

  it('applies opacity and the expected filter', () => {
    const props = layerPropsOf(layer, {
      visibility: 'visible',
      opacity: { property: 'fill-opacity', value: 0.3 },
      filter: ['in', ['id'], ['literal', ['1']]],
    });
    expect(props.paint).toEqual({ 'fill-color': 'red', 'fill-opacity': 0.3 });
    expect(props.filter).toEqual(['in', ['id'], ['literal', ['1']]]);
  });

  it('drops the filter key when the expected filter is empty', () => {
    expect(layerPropsOf(layer, { visibility: 'visible', filter: null })).not.toHaveProperty('filter');
  });

  it('leaves a default opacity of 1 unset', () => {
    expect(layerPropsOf(layer, { visibility: 'visible', opacity: { property: 'fill-opacity', value: 1 } }).paint)
      .toEqual({ 'fill-color': 'red' });
  });
});
