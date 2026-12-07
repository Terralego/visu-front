export const flattenLayersTree = (nodes = []) =>
  nodes.reduce(
    (acc, node) => (node.group ? [...acc, ...flattenLayersTree(node.layers)] : [...acc, node]),
    [],
  );

export const layerOwnsMapboxId = ({ layers = [] } = {}, mapboxLayerId) =>
  !!mapboxLayerId && layers.includes(mapboxLayerId);

export default { flattenLayersTree, layerOwnsMapboxId };
