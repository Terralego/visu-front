import { nodeKey } from './stateHelpers';

const PASSTHROUGH_KEYS = ['map', 'basemap', 'tree'];

const enc = value => encodeURIComponent(String(value))
  .replace(/[!'()*~.]/g, char => `%${char.charCodeAt(0).toString(16).toUpperCase()}`);
const dec = value => decodeURIComponent(value);

const isEmptyFilter = value =>
  value === undefined || value === null || value === '' || (Array.isArray(value) && !value.length);

const cleanFilters = filters => Object.fromEntries(Object.entries(filters || {})
  .filter(([, value]) => !isEmptyFilter(value)));

const encodeFilters = filters => Object.entries(cleanFilters(filters))
  .map(([property, value]) => `${enc(property)}=${(Array.isArray(value) ? value : [value]).map(enc).join('|')}`)
  .join(';');

const formOf = node => node?.filters?.form || [];

const decodeValue = (raw, type) => {
  const values = raw.split('|').map(dec);
  if (type === 'range') return values.map(Number);
  if (type === 'many') return values;
  if (type === 'boolean' || type === 'bool') return values[0] === 'true';
  return values.length > 1 ? values : values[0];
};

const decodeFilters = (raw, node) => Object.fromEntries(raw.split(';').filter(Boolean).map(entry => {
  const [property, value = ''] = entry.split('=');
  const name = dec(property);
  const { type } = formOf(node).find(field => field.property === name) || {};
  return [name, decodeValue(value, type)];
}));

const widgetIndexes = (node, widgets = []) => widgets
  .map(widget => (node.widgets || []).findIndex(candidate =>
    candidate === widget || JSON.stringify(candidate) === JSON.stringify(widget)))
  .filter(index => index >= 0);

const splitTopLevel = (text, separator) => {
  const parts = [];
  let depth = 0;
  let current = '';
  [...text].forEach(char => {
    if (char === '(') depth += 1;
    if (char === ')') depth -= 1;
    if (char === separator && depth === 0) {
      parts.push(current);
      current = '';
    } else {
      current += char;
    }
  });
  parts.push(current);
  return parts.filter(Boolean);
};

const insideParentheses = option => option.slice(2, -1);

export const parseHash = hash => Object.fromEntries((hash || '').replace(/^#/, '').split('&').filter(Boolean).map(part => {
  const index = part.indexOf('=');
  return index < 0 ? [part, ''] : [part.slice(0, index), part.slice(index + 1)];
}));

export const hashLayerKeys = hash => splitTopLevel(parseHash(hash).layers || '', ',')
  .map(token => dec(splitTopLevel(token, ':')[0] || ''))
  .filter(Boolean);

const layerToken = (node, key, state, details) => {
  const options = [enc(key)];
  if (state.opacity !== undefined && state.opacity !== 1) options.push(`o${Math.round(state.opacity * 100)}`);
  if (state.table) options.push('t');
  const widgets = widgetIndexes(node, state.widgets);
  if (widgets.length) options.push(`w${widgets.join('.')}`);
  const filters = encodeFilters(state.filters);
  if (filters) options.push(`f(${filters})`);
  if (details?.nodeId === key && details.featureId !== null && details.featureId !== undefined) {
    options.push(`d(${enc(details.featureId)})`);
  }
  return options.join(':');
};

export const stateToHash = ({ layers = {}, story, details } = {}, nodes = [], passthrough = {}) => {
  const params = [];
  const push = (key, value) => {
    if (value !== undefined && value !== null && value !== '') params.push(`${key}=${value}`);
  };

  PASSTHROUGH_KEYS.forEach(key => push(key, passthrough[key]));
  push('layers', nodes
    .map(node => [node, nodeKey(node), layers[nodeKey(node)] || {}])
    .filter(([, , state]) => state.active)
    .map(([node, key, state]) => layerToken(node, key, state, details))
    .join(','));
  if (story) push('story', story.step);

  return params.length ? `#${params.join('&')}` : '';
};

const nodeResolver = nodes => {
  const byKey = new Map(nodes.map(node => [nodeKey(node), node]));
  const byLayerId = new Map(nodes.flatMap(node =>
    (node.layers || []).filter(id => typeof id === 'string').map(id => [id, node])));
  return raw => {
    const id = dec(raw);
    return byKey.get(id) || byLayerId.get(id) || null;
  };
};

export const hashToState = (hash, nodes = []) => {
  const params = parseHash(hash);
  const resolve = nodeResolver(nodes);
  const layers = {};
  const legacy = [];
  const unknown = [];
  let details = null;

  const find = raw => {
    const node = resolve(raw);
    if (!node) unknown.push(dec(raw));
    else if (nodeKey(node) !== dec(raw)) legacy.push(dec(raw));
    return node;
  };
  const ensure = node => {
    const key = nodeKey(node);
    layers[key] = layers[key] || {};
    return layers[key];
  };

  splitTopLevel(params.layers || '', ',').forEach(token => {
    const [raw, ...options] = splitTopLevel(token, ':');
    const node = find(raw);
    if (!node) return;
    const state = ensure(node);
    state.active = true;
    options.forEach(option => {
      if (option === 't') state.table = true;
      else if (option.startsWith('o')) state.opacity = Number(option.slice(1)) / 100;
      else if (option.startsWith('w')) {
        const widgets = option.slice(1).split('.').map(Number).map(index => (node.widgets || [])[index]).filter(Boolean);
        if (widgets.length) state.widgets = widgets;
      } else if (option.startsWith('f(')) state.filters = decodeFilters(insideParentheses(option), node);
      else if (option.startsWith('d(')) details = { nodeId: nodeKey(node), featureId: dec(insideParentheses(option)) };
    });
  });

  if (params.table) {
    const node = find(params.table);
    if (node) ensure(node).table = true;
  }

  return {
    layers,
    story: params.story !== undefined ? { step: Number(params.story) } : null,
    details,
    passthrough: Object.fromEntries(PASSTHROUGH_KEYS.filter(key => params[key] !== undefined).map(key => [key, params[key]])),
    legacy,
    unknown,
  };
};

const INTENT = ['active', 'opacity', 'table', 'widgets', 'filters'];

const normalize = (state = {}, node) => ({
  active: !!state.active,
  opacity: state.active && state.opacity !== undefined && state.opacity !== 1 ? Math.round(state.opacity * 100) : 100,
  table: !!state.table,
  widgets: state.active ? widgetIndexes(node, state.widgets) : [],
  filters: state.active ? cleanFilters(state.filters) : {},
});

export const roundTripGaps = (state, nodes) => {
  const parsed = hashToState(stateToHash(state, nodes), nodes);
  return nodes.flatMap(node => {
    const key = nodeKey(node);
    const before = normalize(state.layers?.[key], node);
    const after = normalize(parsed.layers[key], node);
    return INTENT
      .filter(field => JSON.stringify(before[field]) !== JSON.stringify(after[field]))
      .map(field => ({ nodeId: key, field, before: before[field], after: after[field] }));
  });
};

export default { stateToHash, hashToState, roundTripGaps };
