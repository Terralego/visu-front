export const hasMapHash = hash => {
  if (!hash) return false;
  const hashParts = global.location.hash.replace(/^#/, '').split('&');
  return hash === true ? !!hashParts[0] : hashParts.some(part => part.split('=')[0] === hash);
};

const mapHashValue = (fullHash, name) => fullHash.replace(/^#/, '').split('&')
  .map(part => part.split('='))
  .find(([key]) => key === name)?.[1];

export const restoreMapHash = (name, saved) => {
  if (typeof name !== 'string' || !saved || saved.pathname !== global.location.pathname) return;
  const position = mapHashValue(saved.hash, name);
  if (!position || hasMapHash(name)) return;
  const rest = global.location.hash.replace(/^#/, '');
  const next = `#${[`${name}=${position}`, rest].filter(Boolean).join('&')}`;
  global.history.replaceState(global.history.state, '', `${global.location.href.replace(/#.*$/, '')}${next}`);
};
