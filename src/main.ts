//Author: A.Samak & Gemini
//Date: 2025-04-28
//This is the main file for the Map Project
//This file is responsible for the map initialization and the drawing of the trips

import mapboxgl, { CustomLayerInterface, MercatorCoordinate } from 'mapbox-gl';
import * as THREE from 'three';
import MapUtils from './MapUtils'; // Import the new MapUtils

// --- Types ---
type LngLat = { lng: number; lat: number };

type Trip = {
  id: string | number;
  origin: LngLat;
  destination: LngLat;
  color?: number | string; // Optional color for the line
  // We could add more properties like value/thickness later
};

// --- Configuration ---
mapboxgl.accessToken = 'pk.eyJ1Ijoic2FtYWs5NyIsImEiOiJjbTl2anVmeTQwa2FpMnNzZWV1bXR2MjUzIn0.pEif7DST9_NQscf8Q3LZ5A'; // <-- Replace with your token!

const mapContainerId = 'map';

const initialCoords = { lng: -74.006, lat: 40.7128 }; // New York City
const initialZoom = 13; // Zoom out slightly to see trips
const initialPitch = 45; // Adjust pitch
const initialBearing = 0;

// --- Initialize MapUtils Start Point ---
// Must be done after initialCoords are defined
MapUtils.initializeStartPoint(initialCoords.lng, initialCoords.lat);

// --- RE-ADD Geographic Coordinate Setup based on MapUtils ---
// Needed for the original render method's camera calculation
const modelTransform = {
    translateX: MapUtils.startPoint.x,
    translateY: MapUtils.startPoint.y,
    translateZ: MapUtils.startPoint.z,
    // We don't explicitly use rotation here, but keep scale
    scale: MapUtils.startPoint.scale
};

// --- Sample Data ---
const sampleTrips: Trip[] = [
    { id: 1, origin: { lng: -74.006, lat: 40.7128 }, destination: { lng: -73.9857, lat: 40.7484 }, color: 0x00ffff }, // Cyan
    { id: 2, origin: { lng: -74.006, lat: 40.7128 }, destination: { lng: -74.0445, lat: 40.6892 }, color: 0xff00ff }, // Magenta
    { id: 3, origin: { lng: -74.006, lat: 40.7128 }, destination: { lng: -73.9654, lat: 40.7829 }, color: 0xffff00 }, // Yellow
    { id: 4, origin: { lng: -73.9857, lat: 40.7484 }, destination: { lng: -74.0445, lat: 40.6892 }, color: 0xffa500 }, // Orange
];

// --- State ---
let map: mapboxgl.Map;
let scene: THREE.Scene;
let camera: THREE.Camera;
let renderer: THREE.WebGLRenderer;

// --- Drawing Logic ---
function drawTrips(trips: Trip[]) {
    console.log("Drawing trips:", trips);
    const defaultColor = 0x007bff; // Default blue color
    const curveSegments = 64; // Number of points in the line geometry

    trips.forEach(trip => {
        try {
            // Use the new MapUtils function
            const start = MapUtils.getPositionFromWgs(trip.origin.lng, trip.origin.lat);
            const end = MapUtils.getPositionFromWgs(trip.destination.lng, trip.destination.lat);
            console.log(`Trip ${trip.id}: Start:`, start, "End:", end);

            // Calculate distance for curve height
            const distance = start.distanceTo(end);

            // Calculate midpoint
            const mid = new THREE.Vector3().addVectors(start, end).multiplyScalar(0.5);

            // Define curve height (adjust multiplier for more/less arc)
            // Make height relative to distance
            const curveHeight = distance * 0.5; // NEW: Make height 50% of distance, no cap

            // Calculate control point (directly above midpoint)
            const controlPoint = mid.clone();
            // Raise control point relative to the Z=0 plane of the startPoint
            controlPoint.z = curveHeight; // Directly set Z, assuming start/end are on Z=0 plane

            // Create the quadratic bezier curve
            const curve = new THREE.QuadraticBezierCurve3(start, controlPoint, end);

            // Create geometry from the curve points
            const points = curve.getPoints(curveSegments);
            const geometry = new THREE.BufferGeometry().setFromPoints(points);

            // Create material
            const material = new THREE.LineBasicMaterial({
                color: trip.color || defaultColor,
                linewidth: 2, // Note: linewidth > 1 may not work on all platforms/drivers
                transparent: true,
                opacity: 0.8
            });

            // Create the line mesh
            const line = new THREE.Line(geometry, material);

            // Add to scene
            scene.add(line);
            // console.log(`Added line for trip ${trip.id}`); // Reduce console noise

        } catch (error) {
            console.error(`Error processing trip ${trip.id}:`, error);
        }
    });
    console.log("Finished drawing trips.");
}


// --- Initialization ---
function initializeMap() {
    map = new mapboxgl.Map({
        container: mapContainerId,
        style: 'mapbox://styles/mapbox/dark-v11',
        center: initialCoords,
        zoom: initialZoom,
        pitch: initialPitch,
        bearing: initialBearing,
        antialias: true,
    });

    map.on('load', () => {
        console.log('Mapbox map loaded.');
        map.addLayer(threeJsCustomLayer, 'waterway-label');
        console.log('Three.js Custom Layer added.');
    });

    map.on('error', (e) => {
        console.error('Mapbox error:', e);
    });
}

// --- Three.js Custom Layer ---
const threeJsCustomLayer: CustomLayerInterface = {
    id: 'threejs-layer',
    type: 'custom',
    renderingMode: '3d',

    onAdd: function(mapInstance, gl) {
        console.log("Custom Layer: onAdd");
        scene = new THREE.Scene();
        camera = new THREE.PerspectiveCamera();
        renderer = new THREE.WebGLRenderer({
            canvas: mapInstance.getCanvas(),
            context: gl,
            antialias: true,
        });
        renderer.autoClear = false;

        const ambientLight = new THREE.AmbientLight(0xffffff, 0.7);
        scene.add(ambientLight);
        const directionalLight = new THREE.DirectionalLight(0xffffff, 0.7);
        directionalLight.position.set(0, -70, 100).normalize();
        scene.add(directionalLight);

        // --- Draw Trips ---
        drawTrips(sampleTrips); // Call the function to draw trips

        console.log("Custom Layer: Scene setup complete.");
    },

    render: function(gl, matrix) {
        // --- REVERT to Original Camera Matrix Calculation ---
        const m = new THREE.Matrix4().fromArray(matrix);

        // Transformation matrix for the model (scaling, translation)
        // Rotation is omitted here as it wasn't strictly needed for camera setup
        const l = new THREE.Matrix4()
            .makeTranslation(modelTransform.translateX, modelTransform.translateY, modelTransform.translateZ)
            .scale(new THREE.Vector3(modelTransform.scale, -modelTransform.scale, modelTransform.scale));
            // If rotation is needed later:
            // .multiply(new THREE.Matrix4().makeRotationAxis(new THREE.Vector3(1, 0, 0), rotateX))
            // .multiply(new THREE.Matrix4().makeRotationAxis(new THREE.Vector3(0, 1, 0), rotateY))
            // .multiply(new THREE.Matrix4().makeRotationAxis(new THREE.Vector3(0, 0, 1), rotateZ))


        // Synchronize Three.js camera by combining Mapbox matrix with model transform
        camera.projectionMatrix = m.multiply(l);

        // --- Calculation adapted from reference (Now Commented Out) ---
        // const mapboxMatrix = new THREE.Matrix4().fromArray(matrix);
        // const translation = new THREE.Matrix4().makeTranslation(
        //     MapUtils.startPoint.x, MapUtils.startPoint.y, MapUtils.startPoint.z
        // );
        // const scaling = new THREE.Matrix4().makeScale(
        //     MapUtils.startPoint.scale, -MapUtils.startPoint.scale, MapUtils.startPoint.scale
        // );
        // const startPointTransform = new THREE.Matrix4().multiply(translation).multiply(scaling);
        // const startPointInverseTransform = startPointTransform.clone().invert();
        // camera.projectionMatrix = mapboxMatrix.multiply(startPointInverseTransform);


        // Render the Three.js scene
        renderer.resetState();
        renderer.render(scene, camera);
        map.triggerRepaint();
    }
};

// --- Main Execution ---
if (!mapboxgl.accessToken || mapboxgl.accessToken === 'YOUR_MAPBOX_ACCESS_TOKEN') {
    alert('Please add your valid Mapbox access token in src/main.ts');
} else {
    initializeMap();
} 