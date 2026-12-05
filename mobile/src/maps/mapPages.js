// The pages shown inside the app's map WebViews, built on Leaflet (the map library the website uses for
// home visits) with the website's satellite and street map tiles. Leaflet comes from inside the app
// (leafletAssets.generated.js), not from the internet. Plain JavaScript, so it can be checked outside
// the app (see scripts and tests).
//
// Why not Google's embedded map: Google refuses to show it unless it sits in a browser <iframe>, and in
// Android's browser engine it stayed blank even inside one. Directions still open in Google Maps.
import { translate } from '../i18n';
import { colors } from '../theme/colors';
import { LEAFLET_CSS, LEAFLET_JS } from './leafletAssets.generated';

// Text placed inside <style> or <script> must not be able to close the tag early
const insideTag = (text, tag) => text.replace(new RegExp(`</${tag}`, 'gi'), `<\\/${tag}`);

// A value written into a <script> as JSON. Escaping < and > means text such as "</script>" in a lab name
// stays text and cannot end the script early.
const scriptJson = value =>
  JSON.stringify(value).replace(/</g, '\\u003c').replace(/>/g, '\\u003e').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');

const PIN_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="36" height="48" viewBox="0 0 36 48"><path d="M18 1C8.6 1 1 8.6 1 18c0 12.4 17 29 17 29s17-16.6 17-29C35 8.6 27.4 1 18 1z" fill="${colors.primary}" stroke="${colors.onPrimary}" stroke-width="2"/><circle cx="18" cy="18" r="6.5" fill="${colors.onPrimary}"/></svg>`;

/**
 * @param {{ latitude: number, longitude: number }} position
 * @param {{ draggable: boolean, label?: string }} options draggable: the patient can move the pin
 *   (home visits). label: text shown beside the pin; it is set as plain text, never as HTML.
 */
function buildMapPage(position, { draggable, label }) {
  const start = scriptJson({ lat: Number(position.latitude), lng: Number(position.longitude) });
  // Layer names follow the app language when the page is built; they are written as JSON, never as HTML
  const layerNames = scriptJson({ satellite: translate('map.satellite'), street: translate('map.street') });
  return `<!doctype html>
<html>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no">
<style>${insideTag(LEAFLET_CSS, 'style')}
html, body, #map { height: 100%; margin: 0; background: ${colors.background}; }
.leaflet-control-layers { font: 14px sans-serif; }
.leaflet-control-layers label { padding: 4px 2px; }
.pin { width: 36px; height: 48px; }
.pin-label { font: 600 13px sans-serif; }
</style>
</head>
<body>
<div id="map"></div>
<script>${insideTag(LEAFLET_JS, 'script')}</script>
<script>
(function () {
  var start = ${start};
  var draggable = ${draggable ? 'true' : 'false'};
  var label = ${scriptJson(label ?? '')};
  var map = L.map('map', { maxZoom: 19 }).setView([start.lat, start.lng], draggable ? 18 : 17);
  function esri(service, attribution) {
    return L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/' + service + '/MapServer/tile/{z}/{y}/{x}',
      { maxZoom: 19, maxNativeZoom: 18, attribution: attribution });
  }
  var satellite = L.layerGroup([
    esri('World_Imagery', 'Imagery &copy; Esri'),
    esri('Reference/World_Transportation'),
    esri('Reference/World_Boundaries_and_Places')
  ]).addTo(map);
  var street = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',
    { maxZoom: 19, attribution: '&copy; OpenStreetMap contributors' });
  var names = ${layerNames};
  var layers = {};
  layers[names.satellite] = satellite;
  layers[names.street] = street;
  L.control.layers(layers, null, { collapsed: false }).addTo(map);

  var icon = L.divIcon({ className: 'pin', html: ${scriptJson(PIN_SVG)}, iconSize: [36, 48], iconAnchor: [18, 47], tooltipAnchor: [16, -30] });
  var marker = L.marker([start.lat, start.lng], { draggable: draggable, autoPan: draggable, icon: icon }).addTo(map);
  if (label) {
    var text = document.createElement('span');
    text.className = 'pin-label';
    text.textContent = label;
    marker.bindTooltip(text, { permanent: true, direction: 'right' });
  }

  function send(message) {
    if (window.ReactNativeWebView) window.ReactNativeWebView.postMessage(JSON.stringify(message));
  }
  if (draggable) {
    var moveTo = function (latlng) {
      marker.setLatLng(latlng);
      send({ type: 'moved', latitude: latlng.lat, longitude: latlng.lng });
    };
    marker.on('dragend', function () { moveTo(marker.getLatLng()); });
    map.on('click', function (event) { moveTo(event.latlng); });
    // Called by the app after a new GPS reading
    window.recenterPin = function (lat, lng) {
      marker.setLatLng([lat, lng]);
      map.setView([lat, lng], 18);
    };
  }
  send({ type: 'ready' });
})();
</script>
</body>
</html>`;
}

// The website's home-visit pin: the patient drags it (or taps the map) onto their roof
export const buildPinPickerHtml = position => buildMapPage(position, { draggable: true });

// The lab's position, the same point the Google Maps directions lead to
export const buildLabMapHtml = labInfo =>
  buildMapPage({ latitude: labInfo.latitude, longitude: labInfo.longitude }, { draggable: false, label: labInfo.labName });
