import React from 'react';
import PropTypes from 'prop-types';
import { Switch } from '@mui/material';
import ArticleIcon from '@mui/icons-material/Article';
import AutoStoriesIcon from '@mui/icons-material/AutoStories';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import CloudDoneIcon from '@mui/icons-material/CloudDone';
import CloudOffIcon from '@mui/icons-material/CloudOff';
import ErrorIcon from '@mui/icons-material/Error';
import FilterAltIcon from '@mui/icons-material/FilterAlt';
import FolderOpenIcon from '@mui/icons-material/FolderOpen';
import HourglassEmptyIcon from '@mui/icons-material/HourglassEmpty';
import MouseIcon from '@mui/icons-material/Mouse';
import OpacityIcon from '@mui/icons-material/Opacity';
import RadioButtonCheckedIcon from '@mui/icons-material/RadioButtonChecked';
import RadioButtonUncheckedIcon from '@mui/icons-material/RadioButtonUnchecked';
import TuneIcon from '@mui/icons-material/Tune';
import ZoomInIcon from '@mui/icons-material/ZoomIn';
import TableChartIcon from '@mui/icons-material/TableChart';
import VisibilityIcon from '@mui/icons-material/Visibility';
import VisibilityOffIcon from '@mui/icons-material/VisibilityOff';
import WidgetsIcon from '@mui/icons-material/Widgets';

import { nodeKey } from './stateHelpers';

const COLORS = {
  on: '#1565c0',
  ok: '#1b7f1b',
  off: '#9e9e9e',
  gap: '#b00020',
  wait: '#ef6c00',
};

const iconSx = color => ({ fontSize: 14, color, verticalAlign: 'middle' });

const rowStyle = depth => ({
  display: 'flex',
  alignItems: 'center',
  gap: 4,
  minHeight: 20,
  paddingLeft: depth * 14,
  whiteSpace: 'nowrap',
});

const Badge = ({ title, Icon, color, text }) => (
  <span title={title} style={{ display: 'inline-flex', alignItems: 'center', color }}>
    <Icon sx={iconSx(color)} />
    {text !== undefined && <span style={{ marginLeft: 1 }}>{text}</span>}
  </span>
);

Badge.propTypes = {
  title: PropTypes.string.isRequired,
  Icon: PropTypes.elementType.isRequired,
  color: PropTypes.string.isRequired,
  text: PropTypes.node,
};

Badge.defaultProps = {
  text: undefined,
};

const ReadOnlySwitch = ({ checked }) => (
  <Switch
    checked={checked}
    size="small"
    tabIndex={-1}
    sx={{ pointerEvents: 'none', my: '-6px', mx: '-4px' }}
    inputProps={{ readOnly: true, 'aria-label': checked ? 'actif' : 'inactif' }}
  />
);

ReadOnlySwitch.propTypes = {
  checked: PropTypes.bool.isRequired,
};

const loadBadge = (fetched, loading) => {
  if (loading) return <Badge title="chargement en cours" Icon={HourglassEmptyIcon} color={COLORS.wait} />;
  if (fetched) return <Badge title="données de la couche chargées" Icon={CloudDoneIcon} color={COLORS.ok} />;
  return <Badge title="données de la couche pas encore chargées" Icon={CloudOffIcon} color={COLORS.off} />;
};

const mapBadge = onMap => {
  if (!onMap) return null;
  if (onMap.visible && onMap.outOfZoom) {
    return <Badge title={`visible sur la carte mais hors de sa plage de zoom (dès z${onMap.minzoom})`} Icon={ZoomInIcon} color={COLORS.wait} />;
  }
  return onMap.visible
    ? <Badge title="visible sur la carte" Icon={VisibilityIcon} color={COLORS.on} />
    : <Badge title="masquée sur la carte" Icon={VisibilityOffIcon} color={COLORS.off} />;
};

const Radio = ({ checked }) => {
  const Icon = checked ? RadioButtonCheckedIcon : RadioButtonUncheckedIcon;
  return <Icon sx={{ ...iconSx(checked ? COLORS.on : COLORS.off), fontSize: 16, mx: '6px' }} />;
};

Radio.propTypes = {
  checked: PropTypes.bool.isRequired,
};

const gapBadge = gaps => (gaps.length
  ? <Badge title={gaps.join('\n')} Icon={ErrorIcon} color={COLORS.gap} text={gaps.length} />
  : <Badge title="aucun écart" Icon={CheckCircleIcon} color={COLORS.ok} />);

const countOf = (record = {}, mapLayers = []) =>
  mapLayers.reduce((sum, id) => sum + (record[id] || []).length, 0);

const variablesOf = node => Object.values(node.variables || {}).filter(v => v !== null && v !== '').join(' - ');

const LayerRow = ({ node, depth, context, radio }) => {
  const key = nodeKey(node);
  const { layers, searchIds, story, details, tableSelection, hover, gapsByNode, mapVisibility } = context;
  const state = layers[key] || {};
  const mapLayers = node.layers || [];
  const { active = false, opacity, table, widgets = [], filters, total, loading, hidden } = state;
  const ids = searchIds[key];
  const selected = mapLayers.includes(tableSelection.layerId) ? tableSelection.ids.length : 0;
  const hovered = countOf(hover, mapLayers);
  const hasFilters = !!filters && Object.keys(filters).length > 0;

  return (
    <div style={{ ...rowStyle(depth), opacity: active ? 1 : 0.6 }} data-testid={`debug-node-${key}`}>
      {radio ? <Radio checked={!!active} /> : <ReadOnlySwitch checked={!!active} />}
      {loadBadge(node.fetched, loading)}
      {mapBadge(mapVisibility[key])}
      <span
        title={`#${key} · ${mapLayers.join(', ')}`}
        style={{ textDecoration: hidden ? 'line-through' : 'none', overflow: 'hidden', textOverflow: 'ellipsis' }}
      >
        {radio && variablesOf(node) ? `${node.label} (${variablesOf(node)})` : node.label}
        <span style={{ color: COLORS.off }}>{` #${key}`}</span>
      </span>
      {typeof total === 'number' && (
        <span title="total ES / ids filtrés" style={{ color: COLORS.on }}>
          {`(${total}${ids ? ` · ${ids.length}` : ''})`}
        </span>
      )}
      {active && opacity !== undefined && (
        <Badge
          title="opacité"
          Icon={OpacityIcon}
          color={opacity < 1 ? COLORS.on : COLORS.off}
          text={`${Math.round(opacity * 100)}%`}
        />
      )}
      {table && <Badge title="vue tabulaire ouverte" Icon={TableChartIcon} color={COLORS.on} />}
      {selected > 0 && <Badge title="lignes sélectionnées dans la table" Icon={TableChartIcon} color={COLORS.wait} text={selected} />}
      {details?.nodeId === key && (
        <Badge
          title={`mini-fiche ouverte : ${details.featureId}${details.highlightColor ? '' : ' (sans surbrillance)'}`}
          Icon={ArticleIcon}
          color={COLORS.on}
        />
      )}
      {widgets.length > 0 && <Badge title={`widgets : ${widgets.map(w => (typeof w === 'string' ? w : w.component || JSON.stringify(w))).join(', ')}`} Icon={WidgetsIcon} color={COLORS.on} text={widgets.length} />}
      {hasFilters && <Badge title={`filtres : ${JSON.stringify(filters)}`} Icon={FilterAltIcon} color={COLORS.on} />}
      {hovered > 0 && <Badge title="entités survolées" Icon={MouseIcon} color={COLORS.on} text={hovered} />}
      {story?.nodeId === key && <Badge title={`étape de story ${story.step}`} Icon={AutoStoriesIcon} color={COLORS.on} />}
      <span style={{ marginLeft: 'auto', paddingLeft: 6 }}>{gapBadge(gapsByNode[key] || [])}</span>
    </div>
  );
};

const nodeShape = PropTypes.shape({});
const contextShape = PropTypes.shape({});

LayerRow.propTypes = {
  node: nodeShape.isRequired,
  depth: PropTypes.number.isRequired,
  context: contextShape.isRequired,
  radio: PropTypes.bool,
};

LayerRow.defaultProps = {
  radio: false,
};

const leavesOf = nodes => nodes.flatMap(node => (node.group ? leavesOf(node.layers || []) : [node]));

const ExclusiveGroup = ({ node, depth, context, activeCount, leaves }) => (
  <>
    <div style={{ ...rowStyle(depth), fontWeight: 'bold' }}>
      <ReadOnlySwitch checked={activeCount > 0} />
      {node.byVariable
        ? <Badge title="groupe par variable : une couche choisie par ses variables" Icon={TuneIcon} color={COLORS.wait} />
        : <Badge title="groupe exclusif : une seule couche à la fois" Icon={RadioButtonCheckedIcon} color={COLORS.wait} />}
      <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{node.group}</span>
      <span style={{ color: activeCount > 1 ? COLORS.gap : COLORS.off, fontWeight: 'normal' }}>
        {`${activeCount}/${leaves.length}`}
      </span>
    </div>
    {(node.layers || []).map(child => (
      <LayerRow key={nodeKey(child)} node={child} depth={depth + 1} context={context} radio />
    ))}
  </>
);

ExclusiveGroup.propTypes = {
  node: nodeShape.isRequired,
  depth: PropTypes.number.isRequired,
  context: contextShape.isRequired,
  activeCount: PropTypes.number.isRequired,
  leaves: PropTypes.arrayOf(nodeShape).isRequired,
};

const TreeNodes = ({ nodes, depth, context }) => nodes.map(node => {
  if (!node.group) {
    return <LayerRow key={nodeKey(node)} node={node} depth={depth} context={context} />;
  }
  const leaves = leavesOf(node.layers || []);
  const activeCount = leaves.filter(leaf => context.layers[nodeKey(leaf)]?.active).length;
  const key = `group-${depth}-${node.group}`;
  if (node.exclusive) {
    return <ExclusiveGroup key={key} node={node} depth={depth} context={context} activeCount={activeCount} leaves={leaves} />;
  }
  return (
    <React.Fragment key={key}>
      <div style={{ ...rowStyle(depth), fontWeight: 'bold' }}>
        <FolderOpenIcon sx={iconSx(activeCount ? COLORS.on : COLORS.off)} />
        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{node.group}</span>
        <span style={{ color: COLORS.off, fontWeight: 'normal' }}>{`${activeCount}/${leaves.length}`}</span>
      </div>
      <TreeNodes nodes={node.layers || []} depth={depth + 1} context={context} />
    </React.Fragment>
  );
});

export const LayersStoreDebugTree = ({ layersTree, context }) => (
  <div data-testid="layers-store-debug-tree">
    <TreeNodes nodes={layersTree} depth={0} context={context} />
  </div>
);

LayersStoreDebugTree.propTypes = {
  layersTree: PropTypes.arrayOf(nodeShape).isRequired,
  context: contextShape.isRequired,
};

export default LayersStoreDebugTree;
