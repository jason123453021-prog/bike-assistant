/**
 * LeafletMapView
 *
 * WebView-based map component using Leaflet.js + OpenStreetMap.
 * Uses Leaflet in a WebView for Expo Go compatibility.
 *
 * Supports:
 * - Dark tile layer (CartoDB Dark Matter)
 * - Current position marker (blue dot)
 * - GPX route polyline (red)
 * - Passed route polyline (dark red)
 * - Live trail polyline (green)
 * - Return route polyline (orange)
 * - Start/end circle markers
 * - animateToPosition(lat, lon, zoom)
 * - fitToCoordinates(coords)
 * - onPanDrag callback
 */

import React, {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from "react";
import { StyleSheet, View } from "react-native";
import { WebView } from "react-native-webview";
import type { PoiMarker } from "@/lib/poi-layer";
import {
  buildTrailAppendUpdate,
  buildTrailUpdate,
  toLeafletSegments,
  type LeafletSegments,
} from "@/lib/leaflet-trail-sync";

export interface LatLng {
  latitude: number;
  longitude: number;
  /** 安全軌跡斷點；此點開始新的折線，不與前一點相連。 */
  segmentStart?: boolean;
}

/** 顯示於地圖的導航路徑圖層；每個圖層各自管理折線、起訖點與方向箭頭。 */
export interface NavigationRouteOverlay {
  id: string;
  coordinates: LatLng[];
  color: string;
  showDirectionArrows?: boolean;
}

export interface KilometerMarker {
  kilometer: number;
  lat: number;
  lon: number;
  elevation: number;
}

/** 由本機 EXIF 或拍攝時間與 GPS 軌跡對應後顯示的照片標記。 */
export interface PhotoMapMarker {
  id: string;
  lat: number;
  lon: number;
  altitude?: number;
  label: string;
  source: "exif" | "route-time";
}

/** 使用者開關啟用後，依目前地圖範圍載入的公開補水／景點候選點。 */
export type MapPoiMarker = PoiMarker;

export interface LeafletMapProps {
  style?: object;
  initialRegion?: {
    latitude: number;
    longitude: number;
    latitudeDelta?: number;
    longitudeDelta?: number;
  };
  onPanDrag?: () => void;
  onMapReady?: () => void;
  onMapLongPress?: (lat: number, lon: number) => void;
  /**
   * 使用者在 WebView 內觸控地圖（拖曳、縮放、點擊）時回報一次。
   * 供自動調暗在觸控地圖時立即還原亮度；以 500ms 節流。
   */
  onUserInteraction?: () => void;
  // Map data
  currentPos?: { lat: number; lon: number; heading: number } | null;
  gpxPolyline?: LatLng[];
  routeOverlays?: NavigationRouteOverlay[];
  passedPolyline?: LatLng[];
  /**
   * R23：穩定身分的完整路線座標。搭配 `passedRouteCount` 使用時，父層不必為每個
   * GPS 取樣重新配置一條與路線等長的新陣列（數千個物件 → Hermes GC 壓力）。
   */
  passedRouteCoords?: LatLng[];
  /** R23：`passedRouteCoords` 的前幾個點屬於「已通過路徑」。 */
  passedRouteCount?: number;
  liveTrail?: LatLng[];
  returnPolyline?: LatLng[];
  isOffRoute?: boolean;
  centerPinLocation?: { lat: number; lon: number } | null;
  /**
   * R86：釘選目的地（地址搜尋／地圖選點／POI 設為導航點後的位置）。
   * 以黃點 marker 顯示（與釘選模式的中心圖釘同款），讓使用者在計算路線前
   * 就能看到「釘選後會出現的黃點」；關閉釘選卡片或清除導航圖層時傳 null 移除。
   */
  pinnedDestination?: { lat: number; lon: number } | null;
  /**
   * R86：釘選「計算路線」的預覽軌跡（紅色 polyline）。導航正式開始後由
   * map 層清空 `pinRouteInfo`，讓位給正式導航圖層（gpxPolyline／routeOverlays）。
   */
  pinRoutePolyline?: LatLng[] | null;
  /**
   * 本輪：團騎隊友即時位置（已過濾自己；`stale`＝超過 60 秒無更新，灰色顯示）。
   * 未加入房間時傳 null／空陣列即清空 markers。
   */
  groupMembers?: { id: string; name: string; lat: number; lon: number; stale: boolean }[] | null;
  onMapCenterChanged?: (lat: number, lon: number) => void;
  onMapMoveEnd?: (bounds: {
    northEast: { lat: number; lon: number };
    southWest: { lat: number; lon: number };
  }) => void;
  /** 使用者完成雙指旋轉後回報目前 bearing；相機置中不得覆寫此方向。 */
  onMapRotateEnd?: (bearing: number) => void;
  kilometersMarkers?: KilometerMarker[];
  photoMarkers?: PhotoMapMarker[];
  onPhotoMarkerPress?: (id: string) => void;
  poiMarkers?: MapPoiMarker[];
  onPoiMarkerPress?: (id: string) => void;
}

export interface LeafletMapHandle {
  animateCamera: (
    opts: { center: { latitude: number; longitude: number }; zoom?: number },
    anim?: { duration: number },
  ) => void;
  fitToCoordinates: (
    coords: LatLng[],
    opts?: {
      edgePadding?: {
        top: number;
        right: number;
        bottom: number;
        left: number;
      };
      animated?: boolean;
    },
  ) => void;
  clearNavigationGraphics: (clearLiveTrail?: boolean) => void;
  setBearing: (bearing: number, headingUp: boolean) => void;
  setPitch: (pitch: number) => void; // 俯視角設定 (0-60 度)
  setPlaybackMarker: (lat: number, lon: number, color: string) => void; // 彩色回放標點
  animatePlaybackMarker: (
    lat: number,
    lon: number,
    color: string,
    duration: number,
  ) => void; // 平滑動畫回放標點
  highlightPlayedTrail: (coords: LatLng[], color?: string) => void; // 高亮已走過的軌跡
  addDirectionArrows: (
    coords: LatLng[],
    color?: string,
    interval?: number,
  ) => void; // 添加方向箭头
  refreshBaseTiles: () => void;
}

const LEAFLET_HTML = `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
<link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
<script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
<script src="https://cdn.jsdelivr.net/npm/leaflet-rotate@0.2.7/dist/leaflet-rotate-src.js"></script>
<style>
  * { margin: 0; padding: 0; box-sizing: border-box; }
  html, body, #map { width: 100%; height: 100%; background: #f5f3ee; }
  .leaflet-container { background: #f5f3ee; }
  /* 車頭方向指示器 - 改稱圓點 */
    .heading-arrow {
      width: 12px;
      height: 12px;
      border-radius: 50%;
      background-color: #007AFF;
      filter: drop-shadow(0 1px 3px rgba(0,0,0,0.4));
    }
    .marker-cluster-small {
      background-color: rgba(181, 226, 140, 0.6);
    }
    .marker-cluster-small div {
      background-color: rgba(110, 204, 57, 0.6);
    }
    .marker-cluster-medium {
      background-color: rgba(241, 211, 87, 0.6);
    }
    .marker-cluster-medium div {
      background-color: rgba(240, 194, 12, 0.6);
    }
    .marker-cluster-large {
      background-color: rgba(253, 156, 115, 0.6);
    }
    .marker-cluster-large div {
      background-color: rgba(241, 128, 23, 0.6);
    }

    .marker-cluster {
      background-clip: padding-box;
      border-radius: 20px;
    }
    .marker-cluster div {
      width: 30px;
      height: 30px;
      margin-left: 5px;
      margin-top: 5px;

      text-align: center;
      border-radius: 15px;
      font: 12px "Helvetica Neue", Arial, Helvetica, sans-serif;
    }
    .marker-cluster span {
      line-height: 30px;
    }
</style>
</head>
<body>
<div id="map"></div>
    <script>
    // Init map (with leaflet-rotate plugin)
var map = L.map('map', {
  zoomControl: false,
  attributionControl: true,
  tap: true,
  dragging: true,
  touchZoom: true,
  doubleClickZoom: true,
  scrollWheelZoom: false,
  rotate: true,        // leaflet-rotate: enable bearing rotation
  touchRotate: true,    // leaflet-rotate: enable two-finger rotation gesture
  rotateControl: false, // hide built-in rotate control UI
  bearing: 0,
}).setView([25.0478, 121.5319], 14);

var currentBearing = 0;
var headingUpMode = false;

// OpenStreetMap 標準道路圖磚不需要 Carto API key，避免圖上出現 API key 錯誤浮水印。
var baseTileUrl = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';

// ── 離線圖磚快取（R50） ─────────────────────────────────────────
// 只做「被動快取」：使用者看過的圖磚才寫入 IndexedDB，**不做批量預下載**
// （遵守 OSM 圖磚使用政策）。容量以 TILE_CACHE_MAX_ENTRIES 為上限，
// 超過時依寫入時間淘汰最舊的 25%。IndexedDB 不可用時自動回退為直接連網。
var TILE_CACHE_DB = 'bike-assistant-tiles';
var TILE_CACHE_STORE = 'tiles';
var TILE_CACHE_MAX_ENTRIES = 3000;
var tileCacheCount = 0;

function openTileCache() {
  return new Promise(function(resolve) {
    try {
      if (typeof indexedDB === 'undefined') { resolve(null); return; }
      var request = indexedDB.open(TILE_CACHE_DB, 1);
      request.onupgradeneeded = function() {
        var db = request.result;
        if (!db.objectStoreNames.contains(TILE_CACHE_STORE)) {
          db.createObjectStore(TILE_CACHE_STORE);
        }
      };
      request.onsuccess = function() { resolve(request.result); };
      request.onerror = function() { resolve(null); };
    } catch (error) {
      resolve(null);
    }
  });
}

var tileCachePromise = openTileCache();

function readCachedTile(url) {
  return tileCachePromise.then(function(db) {
    if (!db) return null;
    return new Promise(function(resolve) {
      try {
        var tx = db.transaction(TILE_CACHE_STORE, 'readonly');
        var req = tx.objectStore(TILE_CACHE_STORE).get(url);
        req.onsuccess = function() { resolve(req.result || null); };
        req.onerror = function() { resolve(null); };
      } catch (error) {
        resolve(null);
      }
    });
  });
}

function pruneTileCache(db) {
  return new Promise(function(resolve) {
    try {
      var tx = db.transaction(TILE_CACHE_STORE, 'readwrite');
      var store = tx.objectStore(TILE_CACHE_STORE);
      var entries = [];
      var cursorReq = store.openCursor();
      cursorReq.onsuccess = function() {
        var cursor = cursorReq.result;
        if (!cursor) {
          entries.sort(function(a, b) { return a.at - b.at; });
          var removeCount = Math.floor(entries.length * 0.25);
          for (var i = 0; i < removeCount; i += 1) store.delete(entries[i].key);
          tileCacheCount = entries.length - removeCount;
          return;
        }
        var value = cursor.value;
        entries.push({ key: cursor.key, at: value && value.at ? value.at : 0 });
        cursor.continue();
      };
      tx.oncomplete = function() { resolve(); };
      tx.onerror = function() { resolve(); };
    } catch (error) {
      resolve();
    }
  });
}

function writeCachedTile(url, blob) {
  return tileCachePromise.then(function(db) {
    if (!db) return;
    return new Promise(function(resolve) {
      try {
        var tx = db.transaction(TILE_CACHE_STORE, 'readwrite');
        tx.objectStore(TILE_CACHE_STORE).put({ blob: blob, at: Date.now() }, url);
        tx.oncomplete = function() {
          tileCacheCount += 1;
          if (tileCacheCount > TILE_CACHE_MAX_ENTRIES) pruneTileCache(db);
          resolve();
        };
        tx.onerror = function() { resolve(); };
      } catch (error) {
        resolve();
      }
    });
  });
}

/** 清空離線圖磚快取（供設定頁或除錯使用）。 */
function clearTileCache() {
  return tileCachePromise.then(function(db) {
    if (!db) return;
    return new Promise(function(resolve) {
      try {
        var tx = db.transaction(TILE_CACHE_STORE, 'readwrite');
        tx.objectStore(TILE_CACHE_STORE).clear();
        tx.oncomplete = function() { tileCacheCount = 0; resolve(); };
        tx.onerror = function() { resolve(); };
      } catch (error) {
        resolve();
      }
    });
  });
}

// 先查 IndexedDB，命中就以 blob URL 顯示；未命中才連網並寫入快取。
var CachedTileLayer = L.TileLayer.extend({
  createTile: function(coords, done) {
    var tile = document.createElement('img');
    tile.alt = '';
    tile.setAttribute('role', 'presentation');
    var url = this.getTileUrl(coords);
    var finished = false;
    function finish(error) {
      if (finished) return;
      finished = true;
      done(error || null, tile);
    }
    function showBlob(blob) {
      var objectUrl = URL.createObjectURL(blob);
      tile.onload = function() {
        URL.revokeObjectURL(objectUrl);
        finish(null);
      };
      tile.src = objectUrl;
    }
    readCachedTile(url).then(function(cached) {
      if (cached && cached.blob) { showBlob(cached.blob); return; }
      fetch(url, { mode: 'cors' })
        .then(function(response) {
          if (!response.ok) throw new Error('tile ' + response.status);
          return response.blob();
        })
        .then(function(blob) {
          writeCachedTile(url, blob);
          showBlob(blob);
        })
        .catch(function() {
          // 回退：交給瀏覽器直接載入（仍可能命中 HTTP 快取）。
          tile.onload = function() { finish(null); };
          tile.src = url;
        });
    });
    tile.onerror = function() { finish(new Error('tile error')); };
    return tile;
  },
});

var baseTileLayer = new CachedTileLayer(baseTileUrl, {
  maxZoom: 19,
  attribution: '&copy; OpenStreetMap contributors',
  crossOrigin: true,
  // R20：改為「移動結束才更新圖磚」。預設（3D 瀏覽器）會在每次 move／rotate
  // 以 updateInterval 節流重算整張圖磚網格；騎乘中鏡頭每 1.2 秒移動一次，
  // 等於整段騎乘都在重算。改成只在移動結束更新，並以 keepBuffer 預留外圈圖磚，
  // 避免轉向或快速移動時出現空白邊。
  updateWhenIdle: true,
  updateInterval: 300,
  keepBuffer: 4,
}).addTo(map);

function refreshBaseTiles() {
  // 重新抓取上游圖磚，保留目前中心點、縮放及旋轉角度。
  baseTileLayer.setUrl(baseTileUrl + '?refresh=' + Date.now());
}

// Layers
var gpxLayer = L.polyline([], { color: '#FF3B30', weight: 4, opacity: 0.9 }).addTo(map);
var passedLayer = L.polyline([], { color: '#8B0000', weight: 4, opacity: 0.9 }).addTo(map);
var trailLayers = [];
var returnLayer = L.polyline([], { color: '#FF9500', weight: 4, opacity: 0.9 }).addTo(map);
var routeOverlayPolylines = [];
var routeOverlayArrowMarkers = [];
var routeOverlayEndpointMarkers = [];
var arrowMarkers = [];

function clearRouteOverlays() {
  routeOverlayPolylines.forEach(function(layer) { map.removeLayer(layer); });
  routeOverlayArrowMarkers.forEach(function(marker) { map.removeLayer(marker); });
  routeOverlayEndpointMarkers.forEach(function(marker) { map.removeLayer(marker); });
  routeOverlayPolylines = [];
  routeOverlayArrowMarkers = [];
  routeOverlayEndpointMarkers = [];

  // 同步移除舊版單一路徑的折線與起訖標記，避免切換模式後殘留。
  gpxLayer.setLatLngs([]);
  if (startMarker) { map.removeLayer(startMarker); startMarker = null; }
  if (endMarker) { map.removeLayer(endMarker); endMarker = null; }

  // 清理舊版 setGpxPolyline 留下、未保存引用的小方向箭頭。
  var legacyArrows = [];
  map.eachLayer(function(layer) {
    var className = layer && layer.options && layer.options.icon && layer.options.icon.options
      ? layer.options.icon.options.className
      : '';
    if (className === 'gpx-arrow' || className === 'route-direction-arrow') legacyArrows.push(layer);
  });
  legacyArrows.forEach(function(marker) { map.removeLayer(marker); });
}

// 每段軌跡再切成固定長度的小折線：Leaflet 的 addLatLng 會對「整條折線」重新投影
// 並重建 SVG path（成本隨總點數線性成長），切片後每次追加的成本固定，
// 騎乘再久也不會越騎越卡（R23）。
var TRAIL_CHUNK_SIZE = 200;

function makeTrailLayer(coords) {
  return L.polyline(coords, { color: '#00E676', weight: 3, opacity: 0.9 }).addTo(map);
}

function renderLiveTrailSegments(segments) {
  trailLayers.forEach(function(chunks) {
    (chunks || []).forEach(function(layer) { map.removeLayer(layer); });
  });
  trailLayers = [];
  (segments || []).forEach(function(coords) {
    if (!coords || !coords.length) return;
    var chunks = [];
    for (var start = 0; start < coords.length; start += TRAIL_CHUNK_SIZE) {
      chunks.push(makeTrailLayer(coords.slice(start, start + TRAIL_CHUNK_SIZE)));
    }
    trailLayers.push(chunks);
  });
}

// 騎乘期間每秒只追加新點，避免用整段軌跡重建折線；追加點一律落在最後一個未滿的切片。
function appendLiveTrailSegments(additions) {
  (additions || []).forEach(function(addition) {
    var coords = (addition && addition.coords) || [];
    if (!coords.length) return;
    var index = addition.segmentIndex || 0;
    var chunks = trailLayers[index];
    if (!chunks) { chunks = []; trailLayers[index] = chunks; }
    var layer = chunks[chunks.length - 1];
    var count = layer ? layer.getLatLngs().length : 0;
    for (var i = 0; i < coords.length; i++) {
      if (!layer || count >= TRAIL_CHUNK_SIZE) {
        layer = makeTrailLayer([]);
        chunks.push(layer);
        count = 0;
      }
      layer.addLatLng(coords[i]);
      count += 1;
    }
  });
}

// 由 React Native 的「清除所有導航圖層」動作直接呼叫；避免等待 state 渲染期間殘留數字或折線。
function clearNavigationGraphics(clearLiveTrail) {
  clearRouteOverlays();
  if (clearLiveTrail) renderLiveTrailSegments([]);
  passedLayer.setLatLngs([]);
  returnLayer.setLatLngs([]);
  if (returnEndMarker) { map.removeLayer(returnEndMarker); returnEndMarker = null; }
  arrowMarkers.forEach(function(marker) { map.removeLayer(marker); });
  arrowMarkers = [];
  kilometerMarkersLayer.forEach(function(marker) { map.removeLayer(marker); });
  kilometerMarkersLayer = [];
}

function renderRouteOverlays(layers) {
  clearRouteOverlays();
  (layers || []).forEach(function(route) {
    var coords = route.coords || [];
    if (!coords.length) return;
    var color = route.color || '#FF3B30';
    var polyline = L.polyline(coords, { color: color, weight: 4, opacity: 0.9 }).addTo(map);
    routeOverlayPolylines.push(polyline);

    var start = L.marker(coords[0], {
      icon: makeCircleIcon(color, 14, '#fff'),
      zIndexOffset: 500,
    }).addTo(map);
    routeOverlayEndpointMarkers.push(start);
    if (coords.length > 1) {
      var end = L.marker(coords[coords.length - 1], {
        icon: makeCircleIcon(color, 14, '#fff'),
        zIndexOffset: 500,
      }).addTo(map);
      routeOverlayEndpointMarkers.push(end);
    }

    if (!route.showDirectionArrows || coords.length < 2) return;
    var interval = Math.max(1, Math.floor(coords.length / 12));
    if (coords.length < 30) interval = Math.max(1, Math.floor(coords.length / 3));
    if (coords.length > 500) interval = Math.ceil(coords.length / 20);
    for (var i = interval; i < coords.length; i += interval) {
      var prev = coords[i - 1];
      var curr = coords[i];
      var bearing = Math.atan2(curr[1] - prev[1], curr[0] - prev[0]) * 180 / Math.PI;
      var arrowIcon = L.divIcon({
        html: '<div style="width:0;height:0;border-left:5px solid transparent;border-right:5px solid transparent;border-bottom:8px solid ' + color + ';transform:rotate(' + bearing + 'deg);"></div>',
        iconSize: [10, 8],
        className: 'route-direction-arrow'
      });
      var arrow = L.marker(curr, { icon: arrowIcon, zIndexOffset: 100 }).addTo(map);
      routeOverlayArrowMarkers.push(arrow);
    }
  });
}

// 里程標記層
var kilometerMarkers = [];
function makeKilometerIcon(km) {
  return L.divIcon({
    html: '<div style="width: 32px; height: 32px; background-color: #007AFF; border-radius: 50%; display: flex; align-items: center; justify-content: center; color: white; font-weight: bold; font-size: 14px; box-shadow: 0 2px 8px rgba(0,0,0,0.3); border: 2px solid white;"><span>' + km + '</span></div>',
    iconSize: [32, 32],
    iconAnchor: [16, 16],
    className: 'kilometer-marker-icon'
  });
}

// Markers
var posMarker = null;
var posAccMarker = null;
var startMarker = null;
var kilometerMarkersLayer = [];
var endMarker = null;
var returnEndMarker = null;
var centerPinMarker = null; // 中心圖釘標記
var pinnedDestinationMarker = null; // R86：釘選目的地黃點標記
var pinRoutePolylineLayer = null; // R86：釘選路線預覽軌跡
var groupMembersLayer = []; // 本輪：團騎隊友 markers
var photoMarkersLayer = [];
var poiMarkersLayer = [];
var poiMarkersData = [];

// 更新位置標記（統一以圓形定位點呈現；地圖方向由使用者自行旋轉控制）
var directionArrowMarker = null;
var headingUpMode = false;
function updatePosMarkerWithHeading(bearing) {
  if (!posMarker) return;
  var lat = posMarker.getLatLng().lat;
  var lon = posMarker.getLatLng().lng;
  map.removeLayer(posMarker);
  posMarker = null;
  if (directionArrowMarker) { map.removeLayer(directionArrowMarker); directionArrowMarker = null; }
  posMarker = L.marker([lat, lon], {
    icon: makeCircleIcon('#007AFF', 18, '#fff'),
    zIndexOffset: 1000,
  }).addTo(map);
}

// Custom dot icon
function makeDotIcon(color, size, border) {
  return L.divIcon({
    className: '',
    html: '<div style="width:' + size + 'px;height:' + size + 'px;border-radius:50%;background:' + color + ';border:' + border + ';box-shadow:0 0 4px rgba(0,0,0,0.5);"></div>',
    iconSize: [size, size],
    iconAnchor: [size/2, size/2],
  });
}

function makeCircleIcon(color, size, borderColor) {
  return L.divIcon({
    className: '',
    html: '<div style="width:' + size + 'px;height:' + size + 'px;border-radius:50%;background:' + color + ';border:2.5px solid ' + borderColor + ';box-shadow:0 0 4px rgba(0,0,0,0.5);"></div>',
    iconSize: [size, size],
    iconAnchor: [size/2, size/2],
  });
}

function clearPoiMarkers() {
  poiMarkersLayer.forEach(function(marker) { map.removeLayer(marker); });
  poiMarkersLayer = [];
}

function shouldClusterPoiMarkers() {
  return map.getZoom() < 13;
}

function getPoiClusterCellDegrees() {
  return Math.max(0.006, 0.12 / Math.pow(2, Math.max(0, map.getZoom() - 8)));
}

function makePoiIcon(kind) {
  var isWater = kind === 'water_refill';
  var color = isWater ? '#0A84FF' : '#FF9500';
  var glyph = isWater ? '&#128167;' : '&#128247;';
  return L.divIcon({
    html: '<div style="width:34px;height:34px;border-radius:17px;background:' + color + ';border:3px solid #fff;box-shadow:0 2px 8px rgba(0,0,0,.48);display:flex;align-items:center;justify-content:center;font-size:18px;line-height:1;">' + glyph + '</div>',
    iconSize: [34, 34], iconAnchor: [17, 17], className: 'bike-assistant-poi-marker'
  });
}

function makePoiClusterIcon(count) {
  return L.divIcon({
    html: '<div style="min-width:36px;height:36px;padding:0 7px;border-radius:18px;background:#1F2937;border:3px solid #fff;color:#fff;box-shadow:0 2px 8px rgba(0,0,0,.48);display:flex;align-items:center;justify-content:center;font-weight:800;font-size:13px;">' + count + '</div>',
    iconSize: [36, 36], iconAnchor: [18, 18], className: 'bike-assistant-poi-cluster'
  });
}

function postPoiMarkerPress(id) {
  if (window.ReactNativeWebView) {
    window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'poiMarkerPress', id: id }));
  }
}

function renderPoiMarkers() {
  clearPoiMarkers();
  if (!poiMarkersData || !poiMarkersData.length) return;
  if (!shouldClusterPoiMarkers()) {
    poiMarkersData.forEach(function(poi) {
      if (!Number.isFinite(poi.latitude) || !Number.isFinite(poi.longitude)) return;
      var marker = L.marker([poi.latitude, poi.longitude], {
        icon: makePoiIcon(poi.kind), zIndexOffset: 620, title: poi.name || ''
      }).addTo(map);
      marker.on('click', function() { postPoiMarkerPress(poi.id); });
      poiMarkersLayer.push(marker);
    });
    return;
  }

  var cellDegrees = getPoiClusterCellDegrees();
  var groups = {};
  poiMarkersData.forEach(function(poi) {
    if (!Number.isFinite(poi.latitude) || !Number.isFinite(poi.longitude)) return;
    var key = Math.floor(poi.latitude / cellDegrees) + ':' + Math.floor(poi.longitude / cellDegrees);
    if (!groups[key]) groups[key] = [];
    groups[key].push(poi);
  });
  Object.keys(groups).forEach(function(key) {
    var members = groups[key];
    var lat = members.reduce(function(sum, poi) { return sum + poi.latitude; }, 0) / members.length;
    var lon = members.reduce(function(sum, poi) { return sum + poi.longitude; }, 0) / members.length;
    if (members.length === 1) {
      var poi = members[0];
      var marker = L.marker([lat, lon], {
        icon: makePoiIcon(poi.kind), zIndexOffset: 620, title: poi.name || ''
      }).addTo(map);
      marker.on('click', function() { postPoiMarkerPress(poi.id); });
      poiMarkersLayer.push(marker);
      return;
    }
    var cluster = L.marker([lat, lon], {
      icon: makePoiClusterIcon(members.length), zIndexOffset: 620, title: String(members.length)
    }).addTo(map);
    cluster.on('click', function() {
      map.setView([lat, lon], Math.min(17, map.getZoom() + 2), { animate: true, duration: 0.35 });
    });
    poiMarkersLayer.push(cluster);
  });
}

// Pan drag detection and center pin update
map.on('dragstart', function() {
  if (window.ReactNativeWebView) {
    window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'panDrag' }));
  }
});

// Update center pin location when map is dragged
map.on('drag', function() {
  var center = map.getCenter();
  if (window.ReactNativeWebView && centerPinMarker) {
    window.ReactNativeWebView.postMessage(JSON.stringify({
      type: 'mapCenterChanged',
      lat: center.lat,
      lon: center.lng
    }));
  }
});

function postMapMoveEnd() {
  if (!window.ReactNativeWebView) return;
  var bounds = map.getBounds();
  window.ReactNativeWebView.postMessage(JSON.stringify({
    type: 'mapMoveEnd',
    northEast: { lat: bounds.getNorthEast().lat, lon: bounds.getNorthEast().lng },
    southWest: { lat: bounds.getSouthWest().lat, lon: bounds.getSouthWest().lng }
  }));
}

map.on('dragend', function() {
  var center = map.getCenter();
  if (window.ReactNativeWebView && centerPinMarker) {
    window.ReactNativeWebView.postMessage(JSON.stringify({
      type: 'mapCenterChanged',
      lat: center.lat,
      lon: center.lng
    }));
  }
});

map.on('zoomend', function() {
  renderPoiMarkers();
});

// moveend 同時涵蓋初始相機、GPS 自動置中、GPX fitBounds、手動平移與縮放。
map.on('moveend', postMapMoveEnd);

// 定位更新與置中只移動相機，不旋轉地圖；此事件僅回報使用者雙指旋轉的結果。
map.on('rotateend', function() {
  if (window.ReactNativeWebView && typeof map.getBearing === 'function') {
    window.ReactNativeWebView.postMessage(JSON.stringify({
      type: 'mapRotateEnd',
      bearing: map.getBearing()
    }));
  }
});

// Long press detection (700ms hold)
var longPressTimer = null;
var longPressStart = null;
var longPressCoord = null;
var MIN_DRAG_DISTANCE = 15; // pixels

function startLongPress(e) {
  var clientX = e.originalEvent.clientX || (e.originalEvent.touches && e.originalEvent.touches[0].clientX);
  var clientY = e.originalEvent.clientY || (e.originalEvent.touches && e.originalEvent.touches[0].clientY);
  longPressStart = { x: clientX, y: clientY };
  longPressCoord = e.latlng;
  longPressTimer = setTimeout(function() {
    if (window.ReactNativeWebView && longPressCoord) {
      window.ReactNativeWebView.postMessage(JSON.stringify({
        type: 'mapLongPress',
        lat: longPressCoord.lat,
        lon: longPressCoord.lng
      }));
    }
  }, 700);
}

function cancelLongPress() {
  if (longPressTimer) {
    clearTimeout(longPressTimer);
    longPressTimer = null;
  }
  longPressStart = null;
  longPressCoord = null;
}

function checkDragDistance(e) {
  if (longPressStart) {
    var clientX = e.originalEvent.clientX || (e.originalEvent.touches && e.originalEvent.touches[0].clientX);
    var clientY = e.originalEvent.clientY || (e.originalEvent.touches && e.originalEvent.touches[0].clientY);
    var dx = clientX - longPressStart.x;
    var dy = clientY - longPressStart.y;
    var dist = Math.sqrt(dx * dx + dy * dy);
    if (dist > MIN_DRAG_DISTANCE && longPressTimer) {
      cancelLongPress();
    }
  }
}

map.on('mousedown', startLongPress);
map.on('mousemove', checkDragDistance);
map.on('mouseup', cancelLongPress);
map.on('mouseleave', cancelLongPress);

map.on('touchstart', startLongPress);
map.on('touchmove', checkDragDistance);
map.on('touchend', cancelLongPress);
map.on('touchcancel', cancelLongPress);
map.on('touchleave', cancelLongPress);

// 使用者互動訊號（R43）：地圖佔畫面絕大部分，WebView 內的觸控不會冒泡到 RN 根 View，
// 因此由 HTML 端主動回報，讓自動調暗能在觸控地圖時立即還原亮度。
// 以 500ms 節流，避免拖曳期間產生大量 bridge 訊息。
var lastUserInteractionPost = 0;
function postUserInteraction() {
  var now = Date.now();
  if (now - lastUserInteractionPost < 500) return;
  lastUserInteractionPost = now;
  if (window.ReactNativeWebView) {
    window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'userInteraction' }));
  }
}
document.addEventListener('touchstart', postUserInteraction, { passive: true });
document.addEventListener('mousedown', postUserInteraction, { passive: true });
document.addEventListener('wheel', postUserInteraction, { passive: true });

// Message handler
function handleMessage(data) {
  try {
    var msg = JSON.parse(data);
    switch(msg.type) {
      case 'setCurrentPos':
        var lat = msg.lat, lon = msg.lon;
        // 就地更新（R19）：remove + 重建會讓每次 GPS 取樣都重建圖層與 DOM，
        // 是騎乘中卡頓的主因之一；只有第一次定位才建立圖層。
        if (!posAccMarker) {
          posAccMarker = L.circle([lat, lon], {
            radius: 30,
            color: 'rgba(0,122,255,0.3)',
            fillColor: 'rgba(0,122,255,0.15)',
            fillOpacity: 1,
            weight: 1,
          }).addTo(map);
        } else {
          posAccMarker.setLatLng([lat, lon]);
        }
        // Position marker is intentionally a circular blue dot. Heading is retained for wind/navigation calculations only.
        if (directionArrowMarker) { map.removeLayer(directionArrowMarker); directionArrowMarker = null; }
        if (!posMarker) {
          posMarker = L.marker([lat, lon], {
            icon: makeCircleIcon('#007AFF', 18, '#fff'),
            zIndexOffset: 1000,
          }).addTo(map);
        } else {
          posMarker.setLatLng([lat, lon]);
        }
        // 跟隨鏡頭改由 RN 端節流後用 animateCamera 下達，WebView 不再自行啟動第二個動畫，
        // 避免兩個 setView 互相 cancel 造成按下開始後畫面抖動。
        break;
      case 'setGpxPolyline':
        renderRouteOverlays((msg.segments || []).map(function(coords, index) {
          return { id: 'legacy-' + index, coords: coords, color: '#FF3B30', showDirectionArrows: true };
        }));
        break;
      case 'setRouteOverlays':
        renderRouteOverlays(msg.layers || []);
        break;
      case 'clearNavigationGraphics':
        clearNavigationGraphics(Boolean(msg.clearLiveTrail));
        break;
      case 'setPassedPolyline':
        passedLayer.setLatLngs(msg.coords);
        break;
      // R20：導航中「已通過路徑」只追加新點。整段重送會讓 Leaflet 對數千個點
      // 重新投影並重建 SVG path，是騎乘中每 3 秒一次的主執行緒長停頓主因。
      case 'appendPassedPolyline':
        (msg.additions || []).forEach(function(coord) {
          passedLayer.addLatLng(coord);
        });
        break;
      case 'setLiveTrail':
        renderLiveTrailSegments(msg.segments || []);
        break;
      case 'appendLiveTrail':
        appendLiveTrailSegments(msg.additions || []);
        break;
      case 'setReturnPolyline':
        returnLayer.setLatLngs(msg.coords);
        if (returnEndMarker) { map.removeLayer(returnEndMarker); returnEndMarker = null; }
        if (msg.coords.length > 1) {
          returnEndMarker = L.circle(msg.coords[msg.coords.length - 1], {
            radius: 12,
            color: '#FF9500',
            fillColor: 'rgba(255,149,0,0.3)',
            fillOpacity: 1,
            weight: 2,
          }).addTo(map);
        }
        break;
      case 'clearReturnPolyline':
        returnLayer.setLatLngs([]);
        if (returnEndMarker) { map.removeLayer(returnEndMarker); returnEndMarker = null; }
        break;
      case 'animateCamera':
        // duration 由 RN 以毫秒傳入；限制在 0.2～0.6 秒，避免動畫比取樣間隔還長而互相打斷。
        var cameraDurationSec = Math.min(0.6, Math.max(0.2, (Number(msg.duration) || 600) / 1000));
        map.setView([msg.lat, msg.lon], msg.zoom || map.getZoom(), {
          animate: true,
          duration: cameraDurationSec,
          noMoveStart: true,
        });
        break;
      case 'setBearing':
        // 僅由 App 的定位模式狀態機呼叫：平滑 COG 朝前或正北置中；自由模式不送此命令。
        var requestedBearing = Number(msg.bearing);
        if (!Number.isFinite(requestedBearing)) break;
        currentBearing = ((requestedBearing % 360) + 360) % 360;
        headingUpMode = Boolean(msg.headingUp);
        if (typeof map.setBearing === 'function') map.setBearing(currentBearing);
        break;
      case 'fitToCoordinates':
        if (msg.coords && msg.coords.length > 0) {
          var bounds = L.latLngBounds(msg.coords);
          var pad = msg.padding || { top: 80, right: 40, bottom: 200, left: 40 };
          map.fitBounds(bounds, {
            paddingTopLeft: [pad.left, pad.top],
            paddingBottomRight: [pad.right, pad.bottom],
            animate: true,
            duration: 0.8,
          });
        }
        break;
      case 'setZoom':
        map.setZoom(msg.zoom);
        break;
      case 'setPitch':
        var pitch = msg.pitch || 0;
        if (typeof map.setPitch === 'function') {
          map.setPitch(pitch);
        }
        break;
      case 'setPlaybackMarker':
        var lat = msg.lat, lon = msg.lon, color = msg.color || '#007AFF';
        if (posMarker) {
          posMarker.setLatLng([lat, lon]);
          posMarker.setIcon(makeCircleIcon(color, 16, '#fff'));
        } else {
          posMarker = L.marker([lat, lon], {
            icon: makeCircleIcon(color, 16, '#fff'),
            zIndexOffset: 1000,
          }).addTo(map);
        }
        break;
      case 'animatePlaybackMarker':
        var lat = msg.lat, lon = msg.lon, color = msg.color || '#007AFF', duration = msg.duration || 100;
        if (posMarker) {
          posMarker.setLatLng([lat, lon]);
          posMarker.setIcon(makeCircleIcon(color, 16, '#fff'));
        } else {
          posMarker = L.marker([lat, lon], {
            icon: makeCircleIcon(color, 16, '#fff'),
            zIndexOffset: 1000,
          }).addTo(map);
        }
        break;
      case 'highlightPlayedTrail':
        var coords = msg.coords || [];
        var color = msg.color || '#10B981';
        if (highlightedTrailPolyline) { map.removeLayer(highlightedTrailPolyline); highlightedTrailPolyline = null; }
        if (coords.length > 0) {
          highlightedTrailPolyline = L.polyline(coords, {
            color: color,
            weight: 5,
            opacity: 0.8,
            lineCap: 'round',
            lineJoin: 'round',
            zIndexOffset: 500,
          }).addTo(map);
        }
        break;
      case 'addDirectionArrows':
        var coords = msg.coords || [];
        var color = msg.color || '#10B981';
        var interval = msg.interval || 10;
        if (arrowMarkers) {
          arrowMarkers.forEach(function(marker) { map.removeLayer(marker); });
          arrowMarkers = [];
        }
        for (var i = interval; i < coords.length; i += interval) {
          var prev = coords[i - 1];
          var curr = coords[i];
          var bearing = Math.atan2(curr[1] - prev[1], curr[0] - prev[0]) * 180 / Math.PI;
          var arrowIcon = L.divIcon({
            html: '<div style="width: 0; height: 0; border-left: 6px solid transparent; border-right: 6px solid transparent; border-bottom: 10px solid ' + color + '; transform: rotate(' + bearing + 'deg);"></div>',
            iconSize: [12, 10],
            className: 'arrow-icon'
          });
          var arrowMarker = L.marker(curr, { icon: arrowIcon }).addTo(map);
          arrowMarkers.push(arrowMarker);
        }
        break;
      case 'setCenterPin':
        if (centerPinMarker) { map.removeLayer(centerPinMarker); centerPinMarker = null; }
        if (msg.lat && msg.lon) {
          centerPinMarker = L.marker([msg.lat, msg.lon], {
            icon: makeCircleIcon('#FFD60A', 20, '#fff'),
            zIndexOffset: 900,
          }).addTo(map);
        }
        break;
      case 'setPinnedDestination':
        // R86：釘選目的地黃點（與中心圖釘同款），選定地址後持續顯示。
        if (pinnedDestinationMarker) { map.removeLayer(pinnedDestinationMarker); pinnedDestinationMarker = null; }
        if (msg.lat && msg.lon) {
          pinnedDestinationMarker = L.marker([msg.lat, msg.lon], {
            icon: makeCircleIcon('#FFD60A', 20, '#fff'),
            zIndexOffset: 890,
          }).addTo(map);
        }
        break;
      case 'setPinRoutePolyline':
        // R86：釘選「計算路線」的預覽軌跡；coords 為空時移除圖層。
        if (pinRoutePolylineLayer) { map.removeLayer(pinRoutePolylineLayer); pinRoutePolylineLayer = null; }
        var pinRouteCoords = msg.coords || [];
        if (pinRouteCoords.length > 1) {
          pinRoutePolylineLayer = L.polyline(pinRouteCoords, {
            color: '#FF3B30',
            weight: 5,
            opacity: 0.85,
            lineCap: 'round',
            lineJoin: 'round',
            zIndexOffset: 400,
          }).addTo(map);
        }
        break;
      case 'setGroupMembers':
        // 本輪：團騎隊友 markers（藍綠圓點＋名稱；離線成員灰色）。
        groupMembersLayer.forEach(function(marker) { map.removeLayer(marker); });
        groupMembersLayer = [];
        var groupMembers = msg.members || [];
        groupMembers.forEach(function(m) {
          var color = m.stale ? '#8E8E93' : '#30B0C7';
          var marker = L.circleMarker([m.lat, m.lon], {
            radius: 9,
            color: '#fff',
            weight: 2,
            fillColor: color,
            fillOpacity: 0.95,
          }).addTo(map);
          marker.bindTooltip(m.name, { permanent: false, direction: 'top' });
          groupMembersLayer.push(marker);
        });
        break;
      case 'setKilometerMarkers':
        // 移除舊的里程標記
        kilometerMarkersLayer.forEach(function(marker) { map.removeLayer(marker); });
        kilometerMarkersLayer = [];
        // 添加新的里程標記
        var markers = msg.markers || [];
        markers.forEach(function(m) {
          var marker = L.marker([m.lat, m.lon], {
            icon: makeKilometerIcon(m.kilometer),
            zIndexOffset: 600,
            title: m.kilometer + ' km (高度: ' + m.elevation + 'm)'
          }).addTo(map);
          kilometerMarkersLayer.push(marker);
        });
        break;
      case 'setPhotoMarkers':
        photoMarkersLayer.forEach(function(marker) { map.removeLayer(marker); });
        photoMarkersLayer = [];
        (msg.markers || []).forEach(function(photo) {
          if (!Number.isFinite(photo.lat) || !Number.isFinite(photo.lon)) return;
          var photoIcon = L.divIcon({
            html: '<div style="width:30px;height:30px;border-radius:15px;background:#FF8A4C;border:2px solid #fff;box-shadow:0 2px 7px rgba(0,0,0,.42);display:flex;align-items:center;justify-content:center;font-size:15px;">&#128247;</div>',
            iconSize: [30, 30], iconAnchor: [15, 15], className: 'photo-route-marker'
          });
          var photoMarker = L.marker([photo.lat, photo.lon], { icon: photoIcon, zIndexOffset: 650 }).addTo(map);
          photoMarker.on('click', function() {
            window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'photoMarkerPress', id: photo.id }));
          });
          photoMarkersLayer.push(photoMarker);
        });
        break;
      case 'setPoiMarkers':
        poiMarkersData = msg.markers || [];
        renderPoiMarkers();
        break;
      case 'setHeadingUpMode':
        headingUpMode = msg.enabled || false;
        break;
      case 'refreshBaseTiles':
        refreshBaseTiles();
        break;
      case 'clearTileCache':
        clearTileCache();
        break;
    }
  } catch {
    // WebView 訊息處理失敗不影響地圖互動，刻意忽略。
  }
}

// Listen for messages from React Native
document.addEventListener('message', function(e) { handleMessage(e.data); });
window.addEventListener('message', function(e) { handleMessage(e.data); });

// Notify ready
setTimeout(function() {
  if (window.ReactNativeWebView) {
    window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'ready' }));
    postMapMoveEnd();
  }
}, 300);
</script>
</body>
</html>`;

/**
 * WebView 的 `source` 必須維持穩定身分。
 *
 * 舊版寫成行內物件（每次 render 都把新建立的 `{ html: LEAFLET_HTML }` 傳給 `source`），
 * 讓 react-native-webview 重新比對來源；騎乘中每個 GPS 取樣都會白白付一次成本（R23）。
 */
const LEAFLET_SOURCE = { html: LEAFLET_HTML };

const LeafletMapView = forwardRef<LeafletMapHandle, LeafletMapProps>(
  (
    {
      style,
      initialRegion,
      onPanDrag,
      onMapReady,
      onMapLongPress,
      onUserInteraction,
      currentPos,
      gpxPolyline,
      routeOverlays,
      passedPolyline,
      passedRouteCoords,
      passedRouteCount,
      liveTrail,
      returnPolyline,
      isOffRoute,
      centerPinLocation,
      pinnedDestination,
      pinRoutePolyline,
      groupMembers,
      onMapCenterChanged,
      kilometersMarkers,
      onMapMoveEnd,
      onMapRotateEnd,
      photoMarkers,
      onPhotoMarkerPress,
      poiMarkers,
      onPoiMarkerPress,
    },
    ref,
  ) => {
    const webViewRef = useRef<WebView>(null);
    const [isReady, setIsReady] = useState(false);
    /** 上次已送到 WebView 的軌跡分段；用於只傳增量。 */
    const trailSyncRef = useRef<LeafletSegments | null>(null);
    /** 上次已送到 WebView 的「已通過路徑」點數；用於只傳增量（R20）。 */
    const passedSyncRef = useRef(0);
    /**
     * R23：上次已轉換的即時軌跡點陣列（`liveTrail` 只會往後追加，前綴保留物件身分），
     * 用最後一個點的身分即可 O(1) 判定純追加，只轉換新增點。
     */
    const trailPointsRef = useRef<LatLng[] | null>(null);
    /** 上次已送到 WebView 的 headingUp 狀態；低頻狀態不需每次旋轉重送。 */
    const headingUpSyncRef = useRef<boolean | null>(null);

    // Expose imperative API
    useImperativeHandle(ref, () => ({
      setBearing: (bearing: number, headingUp: boolean) => {
        if (!webViewRef.current) return;
        webViewRef.current.postMessage(
          JSON.stringify({ type: "setBearing", bearing, headingUp }),
        );
        // R20：headingUp 是低頻狀態（只有切換定位模式才會變），每次旋轉都重送
        // 只是白白多一則 bridge 訊息。
        if (headingUpSyncRef.current !== headingUp) {
          headingUpSyncRef.current = headingUp;
          webViewRef.current.postMessage(
            JSON.stringify({ type: "setHeadingUpMode", enabled: headingUp }),
          );
        }
      },
      animateCamera: (opts, anim) => {
        if (!webViewRef.current) return;
        webViewRef.current.postMessage(
          JSON.stringify({
            type: "animateCamera",
            lat: opts.center.latitude,
            lon: opts.center.longitude,
            zoom: opts.zoom ?? 17,
            duration: anim?.duration ?? 600,
          }),
        );
      },
      fitToCoordinates: (coords, opts) => {
        if (!webViewRef.current || coords.length === 0) return;
        const mapped = coords.map((c) => [c.latitude, c.longitude]);
        webViewRef.current.postMessage(
          JSON.stringify({
            type: "fitToCoordinates",
            coords: mapped,
            padding: opts?.edgePadding,
          }),
        );
      },
      clearNavigationGraphics: (clearLiveTrail = false) => {
        if (!webViewRef.current) return;
        // 地圖端軌跡已被清除，增量基準必須失效，下一次同步改為整段重建。
        if (clearLiveTrail) trailSyncRef.current = null;
        // R23：點陣列鏡像同樣失效，否則重設後的新取樣會被當成已同步而漏畫。
        if (clearLiveTrail) trailPointsRef.current = null;
        // 地圖端的 passedLayer 一律被清空，基準一律失效（R20）。
        passedSyncRef.current = 0;
        webViewRef.current.postMessage(
          JSON.stringify({ type: "clearNavigationGraphics", clearLiveTrail }),
        );
      },
      setPitch: (pitch: number) => {
        if (!webViewRef.current) return;
        webViewRef.current.postMessage(
          JSON.stringify({
            type: "setPitch",
            pitch: Math.max(0, Math.min(60, pitch)),
          }),
        );
      },
      setPlaybackMarker: (lat: number, lon: number, color: string) => {
        if (!webViewRef.current) return;
        webViewRef.current.postMessage(
          JSON.stringify({ type: "setPlaybackMarker", lat, lon, color }),
        );
      },
      animatePlaybackMarker: (
        lat: number,
        lon: number,
        color: string,
        duration: number,
      ) => {
        if (!webViewRef.current) return;
        webViewRef.current.postMessage(
          JSON.stringify({
            type: "animatePlaybackMarker",
            lat,
            lon,
            color,
            duration,
          }),
        );
      },
      highlightPlayedTrail: (coords: LatLng[], color = "#10B981") => {
        if (!webViewRef.current) return;
        const mapped = coords.map((c) => [c.latitude, c.longitude]);
        webViewRef.current.postMessage(
          JSON.stringify({
            type: "highlightPlayedTrail",
            coords: mapped,
            color,
          }),
        );
      },
      addDirectionArrows: (
        coords: LatLng[],
        color = "#10B981",
        interval = 10,
      ) => {
        if (!webViewRef.current) return;
        const mapped = coords.map((c) => [c.latitude, c.longitude]);
        webViewRef.current.postMessage(
          JSON.stringify({
            type: "addDirectionArrows",
            coords: mapped,
            color,
            interval,
          }),
        );
      },
      refreshBaseTiles: () => {
        if (!webViewRef.current) return;
        webViewRef.current.postMessage(
          JSON.stringify({ type: "refreshBaseTiles" }),
        );
      },
    }));

    // Send current position
    useEffect(() => {
      if (!isReady || !webViewRef.current) return;
      if (currentPos) {
        webViewRef.current.postMessage(
          JSON.stringify({
            type: "setCurrentPos",
            lat: currentPos.lat,
            lon: currentPos.lon,
            heading: currentPos.heading,
          }),
        );
      }
    }, [currentPos, isReady]);

    // Send route overlays. When supplied, this replaces the legacy single GPX layer.
    useEffect(() => {
      if (!isReady || !webViewRef.current) return;
      if (routeOverlays !== undefined) {
        webViewRef.current.postMessage(
          JSON.stringify({
            type: "setRouteOverlays",
            layers: routeOverlays.map((route) => ({
              id: route.id,
              coords: route.coordinates.map((c) => [c.latitude, c.longitude]),
              color: route.color,
              showDirectionArrows: route.showDirectionArrows ?? false,
            })),
          }),
        );
        return;
      }
      const segments = toLeafletSegments(gpxPolyline);
      webViewRef.current.postMessage(
        JSON.stringify({ type: "setGpxPolyline", segments }),
      );
    }, [gpxPolyline, isReady, routeOverlays]);

    // Send passed polyline（R20：導航中只傳新增尾段；R23：未變動就完全不做事）
    // 整段重送會讓 WebView 對數千個點重新投影並重建 SVG path；導航時
    // nearestIdx 每筆取樣都會變，等於每 3 秒一次長時間卡頓。
    // R23：父層改傳「穩定路線陣列 + 已通過點數」，本處只轉換新增尾段，避免
    // 每個取樣都配置一條與整條路線等長的新陣列（數千個物件 → Hermes GC 壓力）。
    useEffect(() => {
      if (!isReady || !webViewRef.current) {
        passedSyncRef.current = 0;
        return;
      }
      const routeCoords = passedRouteCoords ?? passedPolyline ?? [];
      const total = passedRouteCoords
        ? Math.min(Math.max(passedRouteCount ?? 0, 0), routeCoords.length)
        : routeCoords.length;
      const sent = passedSyncRef.current;
      if (total === 0) {
        if (sent === 0) return;
        passedSyncRef.current = 0;
        webViewRef.current.postMessage(
          JSON.stringify({ type: "setPassedPolyline", coords: [] }),
        );
        return;
      }
      if (total === sent) return;
      if (total < sent) {
        // 路線被替換或重設（已通過路徑不再是延伸）：整段重送並重建基準。
        passedSyncRef.current = total;
        webViewRef.current.postMessage(
          JSON.stringify({
            type: "setPassedPolyline",
            coords: routeCoords
              .slice(0, total)
              .map((c) => [c.latitude, c.longitude]),
          }),
        );
        return;
      }
      const coords = routeCoords;
      const additions = coords.slice(sent, total);
      passedSyncRef.current = total;
      webViewRef.current.postMessage(
        JSON.stringify({
          type: "appendPassedPolyline",
          additions: additions.map((c) => [c.latitude, c.longitude]),
        }),
      );
    }, [passedPolyline, passedRouteCoords, passedRouteCount, isReady]);

    // Send live trail（R20：只送新增點；R23：也只轉換新增點）
    // 純追加快路徑由 lib/leaflet-trail-sync.ts 的純函式判定（可單獨單元測試），
    // 只有重設、換路線等情況才走整段重建。
    useEffect(() => {
      if (!isReady || !webViewRef.current) {
        trailSyncRef.current = null;
        trailPointsRef.current = null;
        return;
      }
      const append = buildTrailAppendUpdate(
        trailPointsRef.current,
        trailSyncRef.current,
        liveTrail,
      );
      trailPointsRef.current = liveTrail ?? null;
      if (append) {
        if (append.length === 0) return;
        webViewRef.current.postMessage(
          JSON.stringify({
            type: "appendLiveTrail",
            additions: append,
          }),
        );
        return;
      }
      const segments = toLeafletSegments(liveTrail);
      const update = buildTrailUpdate(trailSyncRef.current, segments);
      trailSyncRef.current = segments;
      if (update.mode === "append") {
        if (update.additions.length === 0) return;
        webViewRef.current.postMessage(
          JSON.stringify({
            type: "appendLiveTrail",
            additions: update.additions,
          }),
        );
        return;
      }
      webViewRef.current.postMessage(
        JSON.stringify({ type: "setLiveTrail", segments: update.segments }),
      );
    }, [liveTrail, isReady]);

    // Send return polyline
    useEffect(() => {
      if (!isReady || !webViewRef.current) return;
      if (!isOffRoute || !returnPolyline || returnPolyline.length === 0) {
        webViewRef.current.postMessage(
          JSON.stringify({ type: "clearReturnPolyline" }),
        );
      } else {
        const coords = returnPolyline.map((c) => [c.latitude, c.longitude]);
        webViewRef.current.postMessage(
          JSON.stringify({ type: "setReturnPolyline", coords }),
        );
      }
    }, [returnPolyline, isOffRoute, isReady]);

    // Send kilometer markers (supports clearing when empty)
    useEffect(() => {
      if (!isReady || !webViewRef.current) return;
      webViewRef.current.postMessage(
        JSON.stringify({
          type: "setKilometerMarkers",
          markers: kilometersMarkers || [],
        }),
      );
    }, [kilometersMarkers, isReady]);

    useEffect(() => {
      if (!isReady || !webViewRef.current) return;
      webViewRef.current.postMessage(
        JSON.stringify({
          type: "setPhotoMarkers",
          markers: photoMarkers || [],
        }),
      );
    }, [photoMarkers, isReady]);

    useEffect(() => {
      if (!isReady || !webViewRef.current) return;
      webViewRef.current.postMessage(
        JSON.stringify({ type: "setPoiMarkers", markers: poiMarkers || [] }),
      );
    }, [poiMarkers, isReady]);

    // Send center pin location
    useEffect(() => {
      if (!isReady || !webViewRef.current) return;
      if (centerPinLocation) {
        webViewRef.current.postMessage(
          JSON.stringify({
            type: "setCenterPin",
            lat: centerPinLocation.lat,
            lon: centerPinLocation.lon,
          }),
        );
      } else {
        webViewRef.current.postMessage(
          JSON.stringify({ type: "setCenterPin", lat: null, lon: null }),
        );
      }
    }, [centerPinLocation, isReady]);

    // R86：釘選目的地黃點——選定地址／地圖選點後持續顯示，關閉卡片時移除。
    useEffect(() => {
      if (!isReady || !webViewRef.current) return;
      if (pinnedDestination) {
        webViewRef.current.postMessage(
          JSON.stringify({
            type: "setPinnedDestination",
            lat: pinnedDestination.lat,
            lon: pinnedDestination.lon,
          }),
        );
      } else {
        webViewRef.current.postMessage(
          JSON.stringify({ type: "setPinnedDestination", lat: null, lon: null }),
        );
      }
    }, [pinnedDestination, isReady]);

    // R86：釘選「計算路線」的預覽軌跡；導航開始後由父層清空（讓位給正式導航圖層）。
    useEffect(() => {
      if (!isReady || !webViewRef.current) return;
      webViewRef.current.postMessage(
        JSON.stringify({
          type: "setPinRoutePolyline",
          coords: (pinRoutePolyline ?? []).map((point) => [
            point.latitude,
            point.longitude,
          ]),
        }),
      );
    }, [pinRoutePolyline, isReady]);

    // 本輪：團騎隊友 markers（RN LatLng 慣例 → WebView 端 [lat, lon] 陣列）。
    useEffect(() => {
      if (!isReady || !webViewRef.current) return;
      webViewRef.current.postMessage(
        JSON.stringify({
          type: "setGroupMembers",
          members: (groupMembers ?? []).map((member) => ({
            id: member.id,
            name: member.name,
            lat: member.lat,
            lon: member.lon,
            stale: member.stale,
          })),
        }),
      );
    }, [groupMembers, isReady]);

    // R41：以 useCallback 穩定身分，避免父層每次重繪都讓 WebView 的 onMessage prop 換參考。
    const handleMessage = useCallback((event: { nativeEvent: { data: string } }) => {
      try {
        const msg = JSON.parse(event.nativeEvent.data);
        if (msg.type === "ready") {
          setIsReady(true);
          onMapReady?.();
          // 頁面（重新）載入後 WebView 內的圖層都是空的，增量基準必須歸零，
          // 否則新的取樣會被當成「已送過」而不再補畫（R20）。
          trailSyncRef.current = null;
          trailPointsRef.current = null;
          passedSyncRef.current = 0;
          headingUpSyncRef.current = null;
          // Send initial region
          if (initialRegion && webViewRef.current) {
            const zoom = initialRegion.latitudeDelta
              ? Math.round(Math.log2(360 / initialRegion.latitudeDelta))
              : 14;
            webViewRef.current.postMessage(
              JSON.stringify({
                type: "animateCamera",
                lat: initialRegion.latitude,
                lon: initialRegion.longitude,
                zoom,
              }),
            );
          }
        } else if (msg.type === "panDrag") {
          onPanDrag?.();
        } else if (msg.type === "userInteraction") {
          onUserInteraction?.();
        } else if (msg.type === "mapLongPress") {
          onMapLongPress?.(msg.lat, msg.lon);
        } else if (msg.type === "mapCenterChanged") {
          onMapCenterChanged?.(msg.lat, msg.lon);
        } else if (msg.type === "mapMoveEnd") {
          onMapMoveEnd?.({
            northEast: { lat: msg.northEast.lat, lon: msg.northEast.lon },
            southWest: { lat: msg.southWest.lat, lon: msg.southWest.lon },
          });
        } else if (
          msg.type === "mapRotateEnd" &&
          typeof msg.bearing === "number"
        ) {
          onMapRotateEnd?.(msg.bearing);
        } else if (
          msg.type === "photoMarkerPress" &&
          typeof msg.id === "string"
        ) {
          onPhotoMarkerPress?.(msg.id);
        } else if (
          msg.type === "poiMarkerPress" &&
          typeof msg.id === "string"
        ) {
          onPoiMarkerPress?.(msg.id);
        }
      } catch {
        // WebView 訊息處理失敗不影響地圖互動，刻意忽略。
      }
    }, [
      initialRegion,
      onMapCenterChanged,
      onMapLongPress,
      onMapMoveEnd,
      onMapReady,
      onMapRotateEnd,
      onPanDrag,
      onPhotoMarkerPress,
      onPoiMarkerPress,
      onUserInteraction,
    ]);

    return (
      <View
        style={[styles.container, style]}
        onTouchStart={() => onUserInteraction?.()}
      >
        <WebView
          ref={webViewRef}
          style={styles.webView}
          source={LEAFLET_SOURCE}
          onMessage={handleMessage}
          javaScriptEnabled
          domStorageEnabled
          originWhitelist={["*"]}
          cacheEnabled
          scrollEnabled={false}
          bounces={false}
          overScrollMode="never"
          androidLayerType="hardware"
          // Allow loading external resources (Leaflet CDN)
          mixedContentMode="always"
          allowsInlineMediaPlayback
          // Android: allow file access
          allowFileAccess
          allowUniversalAccessFromFileURLs
          // Disable built-in zoom controls
          scalesPageToFit={false}
          showsHorizontalScrollIndicator={false}
          showsVerticalScrollIndicator={false}
        />
      </View>
    );
  },
);

LeafletMapView.displayName = "LeafletMapView";

// 地圖包含 WebView 與較大的軌跡資料；父頁面更新摘要、計時或抽屜時，僅在地圖 props
// 實際變更時才重新協調子樹，避免影響拖曳與縮放的畫面流暢度。
const MemoizedLeafletMapView = React.memo(LeafletMapView);
MemoizedLeafletMapView.displayName = "MemoizedLeafletMapView";

export default MemoizedLeafletMapView;

const styles = StyleSheet.create({
  container: {
    overflow: "hidden",
  },
  webView: {
    flex: 1,
    backgroundColor: "#0d0d1a",
  },
});
