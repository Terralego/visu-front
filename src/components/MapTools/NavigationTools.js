import AddIcon from '@mui/icons-material/Add';
import FormatListBulletedIcon from '@mui/icons-material/FormatListBulleted';
import PublicIcon from '@mui/icons-material/Public';
import RemoveIcon from '@mui/icons-material/Remove';
import { Box } from '@mui/material';
import PropTypes from 'prop-types';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

import { BoundingBoxProps } from '../TerritorySelector/extentUtils';

import CompassIcon from './CompassIcon';
import ToolButton from './ToolButton';
import ToolGroup from './ToolGroup';
import useToolsContainer from './useToolsContainer';

const ROTATION_THRESHOLD = 0.5;
const BUTTON_SIZE = { width: 29, height: 29 };
const GLOBE_SPACE_COLOR = '#0b1220';
const NO_PADDING = { top: 0, right: 0, bottom: 0, left: 0 };

const getVisiblePadding = (map, box) => {
  if (!box?.width || !box?.height) return NO_PADDING;
  const mapRect = map.getContainer().getBoundingClientRect();
  return {
    top: Math.max(0, box.top - mapRect.top),
    left: Math.max(0, box.left - mapRect.left),
    right: Math.max(0, mapRect.right - (box.left + box.width)),
    bottom: Math.max(0, mapRect.bottom - (box.top + box.height)),
  };
};

const isSamePadding = (a, b) => ['top', 'right', 'bottom', 'left'].every(side => a[side] === b[side]);

const NavigationTools = ({
  map,
  translate,
  hasLegends,
  areLegendsVisible,
  onToggleLegends,
  visibleBoundingBox,
}) => {
  const container = useToolsContainer(map, 'bottom-right', 'map-navigation-tools');
  const [view, setView] = useState(null);
  const [isGlobe, setIsGlobe] = useState(false);

  useEffect(() => {
    if (!map) return undefined;

    const update = () => setView({
      zoom: map.getZoom(),
      bearing: map.getBearing(),
      pitch: map.getPitch(),
      canZoomIn: map.getZoom() < map.getMaxZoom(),
      canZoomOut: map.getZoom() > map.getMinZoom(),
    });

    update();
    map.on('move', update);

    return () => map.off('move', update);
  }, [map]);

  const wasGlobe = useRef(isGlobe);

  useEffect(() => {
    if (!map?.setProjection || !map.getPadding) return;

    const padding = isGlobe ? getVisiblePadding(map, visibleBoundingBox) : NO_PADDING;
    const isToggle = wasGlobe.current !== isGlobe;
    wasGlobe.current = isGlobe;
    if (isSamePadding(map.getPadding(), padding)) return;

    if (!isToggle) {
      map.easeTo({ padding, duration: 300 });
      return;
    }

    const { width, height } = map.getContainer().getBoundingClientRect();
    const center = map.unproject([
      padding.left + (width - padding.left - padding.right) / 2,
      padding.top + (height - padding.top - padding.bottom) / 2,
    ]);
    map.jumpTo({ padding, center });
  }, [map, isGlobe, visibleBoundingBox]);

  useEffect(() => {
    if (!map?.setProjection) return undefined;

    const applyProjection = () => map.setProjection({ type: isGlobe ? 'globe' : 'mercator' });

    applyProjection();
    map.getContainer().style.backgroundColor = isGlobe ? GLOBE_SPACE_COLOR : '';
    map.on('style.load', applyProjection);

    return () => map.off('style.load', applyProjection);
  }, [map, isGlobe]);

  const zoomIn = useCallback(() => map.zoomIn(), [map]);
  const zoomOut = useCallback(() => map.zoomOut(), [map]);
  const resetNorth = useCallback(() => map.easeTo({ bearing: 0, pitch: 0 }), [map]);
  const toggleGlobe = useCallback(() => setIsGlobe(value => !value), []);

  if (!container || !view) return null;

  const isRotated = Math.abs(view.bearing) > ROTATION_THRESHOLD || view.pitch > ROTATION_THRESHOLD;

  return createPortal(
    <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 1 }}>
      <ToolGroup light>
        <ToolButton
          label={translate('terralego.map.zoom_in_control.title')}
          icon={<AddIcon sx={{ fontSize: 18 }} />}
          onClick={zoomIn}
          sx={BUTTON_SIZE}
          disabled={!view.canZoomIn}
        />
        <ToolButton
          label={translate('terralego.map.zoom_out_control.title')}
          icon={<RemoveIcon sx={{ fontSize: 18 }} />}
          onClick={zoomOut}
          sx={BUTTON_SIZE}
          disabled={!view.canZoomOut}
        />
        {isRotated && (
          <ToolButton
            label={translate('terralego.map.compass_arrow_control.title')}
            icon={(
              <CompassIcon
                sx={{ fontSize: 20 }}
                style={{ transform: `rotate(${-view.bearing}deg)` }}
              />
            )}
            onClick={resetNorth}
            sx={BUTTON_SIZE}
          />
        )}
      </ToolGroup>
      {map.setProjection && (
        <ToolGroup light>
          <ToolButton
            label={translate(isGlobe
              ? 'terralego.map.globe_control.disable'
              : 'terralego.map.globe_control.enable')}
            icon={<PublicIcon sx={{ fontSize: 18 }} />}
            onClick={toggleGlobe}
            isActive={isGlobe}
            sx={BUTTON_SIZE}
          />
        </ToolGroup>
      )}
      {hasLegends && (
        <ToolGroup light>
          <ToolButton
            label={translate(areLegendsVisible
              ? 'terralego.map.legend_control.hide'
              : 'terralego.map.legend_control.show')}
            icon={<FormatListBulletedIcon sx={{ fontSize: 18 }} />}
            onClick={onToggleLegends}
            sx={{
              ...BUTTON_SIZE,
              ...(areLegendsVisible ? {} : { color: 'text.disabled' }),
            }}
          />
        </ToolGroup>
      )}
    </Box>,
    container,
  );
};

NavigationTools.propTypes = {
  map: PropTypes.shape({
    addControl: PropTypes.func.isRequired,
    removeControl: PropTypes.func.isRequired,
  }),
  translate: PropTypes.func.isRequired,
  hasLegends: PropTypes.bool,
  areLegendsVisible: PropTypes.bool,
  onToggleLegends: PropTypes.func,
  visibleBoundingBox: BoundingBoxProps,
};

NavigationTools.defaultProps = {
  map: null,
  hasLegends: false,
  areLegendsVisible: true,
  onToggleLegends: undefined,
  visibleBoundingBox: undefined,
};

export default NavigationTools;
