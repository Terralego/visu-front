import { isMarkerLayer, markerLayerOf } from './markerLayer';

describe('markerLayerOf', () => {
  it('turns a piechart layer into the circle layer its markers follow', () => {
    expect(markerLayerOf({
      id: 'p',
      type: 'piechart',
      source: 's',
      'source-layer': 'sl',
      minzoom: 3,
      filter: ['==', 'a', 1],
      paint: { 'piechart-radius': 40, 'piechart-color': 'red' },
      advanced_style: {},
    })).toEqual({
      id: 'p',
      type: 'circle',
      source: 's',
      'source-layer': 'sl',
      minzoom: 3,
      filter: ['==', 'a', 1],
      paint: {
        'circle-opacity': 1,
        'circle-color': 'red',
        'circle-radius': 40,
        'circle-pitch-scale': 'viewport',
      },
    });
  });

  it('only flags known marker types', () => {
    expect(isMarkerLayer({ type: 'piechart' })).toBe(true);
    expect(isMarkerLayer({ type: 'circle' })).toBe(false);
  });
});
