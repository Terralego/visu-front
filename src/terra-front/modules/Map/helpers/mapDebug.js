import maplibregl from 'maplibre-gl';
import MaplibreInspect from '@maplibre/maplibre-gl-inspect';
import '@maplibre/maplibre-gl-inspect/dist/maplibre-gl-inspect.css';

export const addMapDebug = map => {
  const mapDebugMode = global.localStorage.getItem('mapDebug');
  const debugToPopup = ['*', 'popup'].includes(mapDebugMode);
  const debugToConsole = ['*', 'console'].includes(mapDebugMode);

  if (!debugToPopup && !debugToConsole) {
    return map;
  }

  const popup = new maplibregl.Popup({
    closeButton: false,
    closeOnClick: false,
  });

  if (!debugToPopup) {
    popup.on('open', ({ target }) => target.remove());
  }

  const inspect = new MaplibreInspect({
    popup,
    showMapPopup: true,
    showMapPopupOnHover: false,

    showInspectButton: false,
    showInspectMap: false,
    showInspectMapPopupOnHover: false,
  });

  if (debugToConsole) {
    const renderPopup = inspect.options.renderPopup;
    inspect.options.renderPopup = features => {
      console.log(features); // eslint-disable-line no-console
      return renderPopup(features);
    };
  }

  map.addControl(inspect);

  return map;
};

export default {
  addMapDebug,
};
