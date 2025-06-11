import * as THREE from 'three';

/** Basic geographic coordinate structure. */
export type LngLat = {
  lng: number;
  lat: number;
};

/** Possible types of visualizations the library supports. */
export enum VisualComponentType {
  TRIP_LINES = 'TRIP_LINES',
  LOCATION_MARKERS = 'LOCATION_MARKERS', // Example for later
  POLYGON_AREAS = 'POLYGON_AREAS', // NEW: For area-based data visualization with height
  // HEATMAP = 'HEATMAP', // Example for later
}

// --- Trip Lines Specific Types ---

/** Data structure for a single trip used in TRIP_LINES visualization. */
export interface TripData {
  id: string | number; // Unique identifier for the trip itself
  origin: LngLat;
  destination: LngLat;
  originName?: string;
  destinationName?: string;
  animatedParticle: boolean;
  particleColor: number;
  particleThickness: number;
  animationSpeed: number;
  // Individual disc radius properties for fine-grained control
  originDiskRadius?: number; // Radius for origin disc (overrides global diskRadius)
  destinationDiskRadius?: number; // Radius for destination disc (overrides global diskRadius)
  // Data value and name attributes
  value?: number; // Numeric value associated with the trip (e.g., passenger count, distance, cost)
  value_name_ar?: string; // Arabic name/label for the value (e.g., "الركاب", "المسافة (كم)", "التكلفة (ريال)")
  value_name_en?: string; // English name/label for the value (e.g., "Passengers", "Distance (km)", "Cost ($)")
  // The following properties were too specific and better handled by options
  // animatedParticle: true, // This was a literal type, not flexible
  // particleColor: 0xffffff,
  // particleThickness: 1,
  // animationSpeed: 0.0002,
  // Add any other data specific to a trip (e.g., value, category)
}

/** Options specific to the TRIP_LINES visualization type. */
export interface TripLinesOptions {
  lineColor?: number | string; // Default or specific color for base lines
  lineThickness?: number; // Thickness for base lines
  dashed?: boolean; // NEW: Whether to render lines as dashed
  dashSize?: number; // NEW: Size of dashes (default: 3)
  gapSize?: number; // NEW: Size of gaps between dashes (default: 1)
  animatedParticle?: boolean; // Enable/disable particle animation
  particleColor?: number | string; // Color for animated particles
  particleThickness?: number; // Thickness for animated particles
  animationSpeed?: number; // Factor to control animation speed (e.g., 0.0001 is default)

  // Options for disks at origin/destination of trips
  drawOriginDisk?: boolean; // Default: false
  drawDestinationDisk?: boolean; // Default: false
  diskColor?: number | string; // Common color for origin and destination disks. Can be overridden by specific colors below.
  originDiskColor?: number | string; // Specific color for origin disk, overrides diskColor
  destinationDiskColor?: number | string; // Specific color for destination disk, overrides diskColor
  diskRadius?: number; // Common radius. Default: 50 (world units)
  diskHeight?: number; // NEW: Height of the disk cylinders. Default: 10 (world units)
  diskOpacity?: number; // Common opacity. Default: 0.7
  diskOutlineColor?: number | string; // Common outline color. Default: slightly darker diskColor or white
  diskOutlineThickness?: number; // Thickness for disk outlines (uses Line2, default 1-2px)

  // Inner disc (top face) appearance for thick discs
  innerDiscRadiusFactor?: number; // 0.0-1.0, fraction of main radius (default: 0.7)
  innerDiscColor?: number | string; // Color for the inner disc (default: white)
  innerDiscOpacity?: number; // Opacity for the inner disc (default: 0.8)

  disksClickable?: boolean; // Are these disks clickable? Default: true if drawn
  popupDisplayProperties?: string[]; // NEW: Array of TripData property keys to show in popup
  showPopupOnHover?: boolean; // If true, popup appears on hover, and click is disabled for popup. Defaults to false.
  onOriginDiskClick?: (data: TripData, event: MouseEvent) => void; // NEW: Custom click handler for trip origin disks
  onDestinationDiskClick?: (data: TripData, event: MouseEvent) => void; // NEW: Custom click handler for trip destination disks
}

// --- Location Marker Specific Types (Example for future expansion) ---

/** Data for a single standalone location marker. */
export interface LocationMarkerData {
  id: string | number; // Unique ID for this specific marker
  coordinates: LngLat;
  name: string;
  properties?: Record<string, any>; // Optional arbitrary data for popup content
  // Other properties like value, category, etc.
}

/** Options specific to the LOCATION_MARKERS visualization type. */
export interface LocationMarkerOptions {
  markerColor?: number | string;
  markerRadius?: number;
  markerHeight?: number;
  markerOpacity?: number;
  outlineColor?: number | string;
  outlineThickness?: number;
  clickable?: boolean;

  // Pinpoint line
  showPinLine?: boolean;
  pinLineColor?: number | string;
  pinLineHeight?: number;
  pinLineThickness?: number;

  // Label at the end of the pin
  showLabel?: boolean;
  labelText?: string | ((data: LocationMarkerData) => string);
  labelFont?: string;
  labelBackgroundColor?: string;
  labelTextColor?: string;

  // Sprite image at the end of the pin
  // Note: Only one of showLabel or showSprite should be true at a time
  showSprite?: boolean;
  spriteUrl?: string;
  spriteOutlineShape?: 'circle' | 'square' | 'triangle' | 'diamond';
  spriteOutlineColor?: number | string;
  spriteOutlineThickness?: number;

  // Popup configuration
  popupContent?: (data: LocationMarkerData) => string;
  popupDisplayProperties?: string[];
  showPopupOnHover?: boolean; // If true, popup appears on hover, and click is disabled for popup. Defaults to false.
  onDiskClick?: (data: LocationMarkerData, event: MouseEvent) => void; // NEW: Custom click handler for location marker disks
}

// --- Polygon Areas Specific Types ---

/** Polygon with holes structure for complex shapes. */
export interface PolygonWithHoles {
  shape: number[]; // Flat array of [lng, lat, lng, lat, ...] for outer boundary
  holes: number[][]; // Array of flat arrays for holes within the polygon
}

/** Data for a single polygon area with height-based visualization. */
export interface PolygonData {
  id: string | number; // Unique identifier for this polygon
  geometry: PolygonWithHoles[]; // Array of polygons (multi-polygon support)
  value: number; // The data value that determines height (0-1 normalized or raw)
  name?: string; // Optional name for popup
  properties?: Record<string, any>; // Optional arbitrary data for popup content
}

/** Options specific to the POLYGON_AREAS visualization type. */
export interface PolygonAreasOptions {
  // Height and scaling
  baseHeight?: number; // Minimum height for all polygons (default: 5)
  maxHeight?: number; // Maximum height for polygons (default: 500)
  heightMultiplier?: number; // Multiplier for the value to determine height (default: 1000)
  normalizeValues?: boolean; // Whether to normalize values to 0-1 range (default: true)

  // Colors
  lowColor?: number | string; // Color for low values (default: 0x3a097b)
  highColor?: number | string; // Color for high values (default: 0x25c1e6)
  opacity?: number; // Overall opacity (default: 0.8)

  // Geometry options
  extrudeDepth?: number; // Base extrude depth before height scaling (default: 1)
  bevelEnabled?: boolean; // Enable beveling on edges (default: true)
  bevelSize?: number; // Size of bevel (default: 50)
  bevelThickness?: number; // Thickness of bevel (default: 0.04)
  bevelSegments?: number; // Number of bevel segments (default: 4)

  // Outline
  showOutline?: boolean; // Whether to show polygon outlines (default: true)
  outlineColor?: number | string; // Color for outlines (default: 0xffffff)
  outlineThickness?: number; // Thickness for outlines (default: 1)
  outlineOpacity?: number; // Opacity for outlines (default: 0.6)

  // Interaction
  clickable?: boolean; // Whether polygons are clickable (default: true)

  // Popup configuration
  popupContent?: (data: PolygonData) => string;
  popupDisplayProperties?: string[]; // Array of PolygonData property keys to show in popup
  showPopupOnHover?: boolean; // If true, popup appears on hover, and click is disabled for popup. Defaults to false.
}

// --- Base Visual Component Interfaces ---

/** Base options applicable to any visual component. */
export interface BaseVisualComponentOptions {
  id: string; // Unique ID for this visualization layer/component
  visible?: boolean; // Initial visibility state
}

/**
 * Base interface for a visual component. Specific components extend this.
 * Uses a discriminated union based on the 'type' property.
 */
interface BaseVisualComponent<Type extends VisualComponentType, Data, Options>
  extends BaseVisualComponentOptions {
  type: Type;
  data: Data;
  options?: Options;
}

// --- Concrete Visual Component Types (Discriminated Union) ---

/** Visual component definition for drawing Trip Lines. */
export type TripLinesVisualComponent = BaseVisualComponent<
  VisualComponentType.TRIP_LINES,
  TripData[], // Data is an array of TripData objects
  TripLinesOptions // Specific options for trip lines
>;

/** Visual component definition for drawing Location Markers. */
export type LocationMarkerVisualComponent = BaseVisualComponent<
  VisualComponentType.LOCATION_MARKERS,
  LocationMarkerData[], // Data is an array of LocationMarkerData
  LocationMarkerOptions // Specific options for markers
>;

/** Visual component definition for drawing Polygon Areas with height-based data. */
export type PolygonAreasVisualComponent = BaseVisualComponent<
  VisualComponentType.POLYGON_AREAS,
  PolygonData[], // Data is an array of PolygonData objects
  PolygonAreasOptions // Specific options for polygon areas
>;

/** The main type representing any visual component the library can handle. */
export type VisualComponent =
  | TripLinesVisualComponent
  | LocationMarkerVisualComponent
  | PolygonAreasVisualComponent; // Add other types here later
// | HeatmapVisualComponent // Example

// --- Internal Library Types (Not typically used by the library consumer) ---

/** Internal representation of a unique location point derived from visualizations. */
export interface InternalLocationInfo {
  key: string; // Unique key based on lng/lat
  coordinates: LngLat;
  name: string;
  // References to associated VisualComponent IDs?
  // References to created 3D objects (marker, click plate)?
  threeDObjects?: {
    markerFill?: THREE.Mesh;
    markerOutline?: THREE.LineSegments;
    clickPlate?: THREE.Mesh;
  };
  isClickable?: boolean; // Determined by associated visualizations
  isVisible?: boolean; // Determined by associated visualizations
}

/** Internal structure to hold state about an active visualization. */
export interface ActiveVisualization {
  id: string;
  type: VisualComponentType;
  config: VisualComponent; // The original config object
  threeDObjects: THREE.Object3D[]; // Array of root objects created for this vis
  clickableObjects?: THREE.Mesh[]; // Specific objects within this vis that are targets for raycasting
  // Add a new field to distinguish click context for popups
  // We'll refine this when updating activePopupTarget in MapVisualizer.ts
  // clickContext?: 'LOCATION_MARKER' | 'TRIP_ORIGIN' | 'TRIP_DESTINATION';
  locationKeys?: Set<string>; // Set of location keys used by this vis (for cleanup)
  animationData?: any[]; // Specific animation state if needed
}

export interface InitialMapOptions {
  center: LngLat;
  zoom: number;
  pitch: number;
  bearing: number;
  style?: string; // Optional, with a default in the library
  mapContainerId: string; // ID of the HTML element for the map
  mapboxAccessToken: string;
  interactive?: boolean; // Optional, allows controlling map interaction
}
