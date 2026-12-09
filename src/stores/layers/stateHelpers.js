export const nodeKey = ({ id, layers: [firstLayer] = [] } = {}) => String(id ?? firstLayer);

export const layersWithTotals = (layers, results) => {
  const next = { ...layers };
  results.forEach(({ layer, state: { total } = {} }) => {
    const key = nodeKey(layer);
    if (next[key]) next[key] = { ...next[key], total };
  });
  return next;
};

export const hoverWith = (hover, { layerId, featureId, remove, unique }) => {
  const ids = hover[layerId] || [];
  if (remove) return { ...hover, [layerId]: ids.filter(id => id !== featureId) };
  if (unique) return { ...hover, [layerId]: [featureId] };
  return { ...hover, [layerId]: ids.includes(featureId) ? ids : [...ids, featureId] };
};

export const searchIdsFromFeatures = (features = {}) =>
  Object.fromEntries(Object.entries(features).map(([id, { features: ids = [] } = {}]) => [String(id), ids]));
