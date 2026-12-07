const uniqueSorted = ids => [...new Set(ids.map(String))].toSorted();

const emptyEntry = () => ({ feature: [], table: [] });

export const expectedHighlights = ({ details, tableSelection = {}, hover = {} }) => {
  const byLayer = {};
  const add = (layerId, ids, kind) => {
    if (!layerId || !ids.length) return;
    byLayer[layerId] = byLayer[layerId] || emptyEntry();
    byLayer[layerId][kind].push(...ids);
  };

  if (details && details.highlightColor && details.featureId !== null && details.featureId !== undefined) {
    add(details.layerId, [details.featureId], 'feature');
  }
  Object.entries(hover).forEach(([layerId, ids]) => add(layerId, ids, 'feature'));
  add(tableSelection.layerId, tableSelection.ids || [], 'table');

  return Object.fromEntries(Object.entries(byLayer).map(([layerId, { feature, table }]) =>
    [layerId, { feature: uniqueSorted(feature), table: uniqueSorted(table) }]));
};

export const diffHighlights = (expected, displayed) => {
  const layerIds = uniqueSorted([...Object.keys(expected), ...Object.keys(displayed)]);
  const gaps = [];
  layerIds.forEach(layerId => {
    ['feature', 'table'].forEach(kind => {
      const want = (expected[layerId] || emptyEntry())[kind];
      const have = (displayed[layerId] || emptyEntry())[kind];
      if (JSON.stringify(want) !== JSON.stringify(have)) {
        gaps.push({ layerId, field: `highlight:${kind}`, expected: want, actual: have });
      }
    });
  });
  return gaps;
};
