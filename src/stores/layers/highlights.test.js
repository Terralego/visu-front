import { diffHighlights, expectedHighlights } from './highlights';

describe('expectedHighlights', () => {
  it('collects details, hover and table selection ids by map layer', () => {
    expect(expectedHighlights({
      details: { layerId: 'aaa', featureId: 2, highlightColor: 'red' },
      hover: { aaa: ['5'], bbb: [] },
      tableSelection: { layerId: 'ccc', ids: ['x', 'y', 'x'] },
    })).toEqual({
      aaa: { feature: ['2', '5'], table: [] },
      ccc: { feature: [], table: ['x', 'y'] },
    });
  });

  it('ignores details without highlight color', () => {
    expect(expectedHighlights({ details: { layerId: 'aaa', featureId: 2 } })).toEqual({});
  });
});

describe('diffHighlights', () => {
  it('finds nothing when both sides match', () => {
    const side = { aaa: { feature: ['2'], table: [] } };
    expect(diffHighlights(side, side)).toEqual([]);
  });

  it('lists missing and stale highlights', () => {
    expect(diffHighlights(
      { aaa: { feature: ['2'], table: [] } },
      { bbb: { feature: [], table: ['x'] } },
    )).toEqual([
      { layerId: 'aaa', field: 'highlight:feature', expected: ['2'], actual: [] },
      { layerId: 'bbb', field: 'highlight:table', expected: [], actual: ['x'] },
    ]);
  });
});
