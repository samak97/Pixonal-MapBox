//Author: A.Samak & Gemini
//Date: 2025-04-28
//This is the main file for the Map Project
//This file is responsible for the map initialization and the drawing of the trips

import mapboxgl, { CustomLayerInterface, MercatorCoordinate } from 'mapbox-gl';
import * as THREE from 'three';
import MapUtils from './MapUtils'; // Import the new MapUtils
import * as TWEEN from '@tweenjs/tween.js'; // Import TweenJS
import { Line2 } from 'three/examples/jsm/lines/Line2.js';
import { LineMaterial } from 'three/examples/jsm/lines/LineMaterial.js';
import { LineGeometry } from 'three/examples/jsm/lines/LineGeometry.js';
// Optional, but good practice if LineMaterial needs them internally
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';

// --- Types ---
type LngLat = { lng: number; lat: number };

type Trip = {
  id: string | number;
  origin: LngLat;
  destination: LngLat;
  color?: number | string;
  thickness?: number;         // Added: Base line thickness
  animate?: boolean;          // Added: Flag for animation
  particleColor?: number | string; // Added: Color of the moving particle
  particleThickness?: number; // Added: Thickness of the moving particle
};

// --- Configuration ---
mapboxgl.accessToken = 'pk.eyJ1Ijoic2FtYWs5NyIsImEiOiJjbTl2anVmeTQwa2FpMnNzZWV1bXR2MjUzIn0.pEif7DST9_NQscf8Q3LZ5A'; // <-- Replace with your token!

const mapContainerId = 'map';

const initialCoords = { lng: -74.006, lat: 40.7128 }; // New York City
const initialZoom = 13; // Zoom out slightly to see trips
const initialPitch = 45; // Adjust pitch
const initialBearing = 0;

// WebSocket Configuration
const WEB_SOCKET_URL = 'ws://localhost:8080/tripupdates'; // Replace with your WebSocket server URL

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
    {
        id: 1,
        origin: { lng: -74.006, lat: 40.7128 }, // Origin
        destination: { lng: -73.9857, lat: 40.7484 }, // Empire State
        color: 0x00ffff, thickness: 2, animate: true, particleColor: 0xffffff, particleThickness: 3
    },
    {
        id: 2,
        origin: { lng: -74.006, lat: 40.7128 }, // Origin
        destination: { lng: -74.0445, lat: 40.6892 }, // Statue of Liberty
        color: 0xff00ff, thickness: 2, animate: true, particleColor: 0xffffff, particleThickness: 3
    },
    {
        id: 3,
        origin: { lng: -74.006, lat: 40.7128 }, // Origin
        destination: { lng: -73.9654, lat: 40.7829 }, // Central Park
        color: 0xffff00, thickness: 2, animate: false // Animation off for this one
    },
    {
        id: 4,
        origin: { lng: -73.9857, lat: 40.7484 }, // Empire State
        destination: { lng: -74.0445, lat: 40.6892 }, // Statue of Liberty
        color: 0xffa500, thickness: 4, animate: true, particleColor: 0xffffff, particleThickness: 5 // Thicker base and particle
    },
];

// --- State ---
let map: mapboxgl.Map;
let scene: THREE.Scene;
let camera: THREE.Camera;
let renderer: THREE.WebGLRenderer;
let windowSize = { width: window.innerWidth, height: window.innerHeight }; // Store window size
const tripObjects = new Map<string | number, TripObject>(); // Holds 3D objects for each trip
const currentTripsData = new Map<string | number, Trip>(); // Holds the latest data for each trip
let lastUpdateTime = 0;
let webSocket: WebSocket | null = null;

// Type for storing 3D objects related to a trip
type TripObject = {
    baseLine: Line2;
    particleLine?: Line2;
    particleData?: AnimatedParticleData;
};

// Type for animation data (subset of what was in animatedParticles)
type AnimatedParticleData = {
    curve: THREE.QuadraticBezierCurve3;
    material: LineMaterial; // Particle material for resolution updates
    geometry: LineGeometry; // Particle geometry for position updates
    line: Line2; // The particle line itself
    progress: number;
    particleLengthOnCurve: number;
};

// --- Animation Configuration ---
const animationSpeedFactor = 0.0001; // Adjust to make faster/slower

// --- Drawing Logic ---
function removeTripFromMap(tripId: string | number) {
    const existingObjects = tripObjects.get(tripId);
    if (existingObjects) {
        // Remove base line
        scene.remove(existingObjects.baseLine);
        existingObjects.baseLine.geometry.dispose();
        (existingObjects.baseLine.material as LineMaterial).dispose();

        // Remove particle line if it exists
        if (existingObjects.particleLine) {
            scene.remove(existingObjects.particleLine);
            existingObjects.particleLine.geometry.dispose();
            (existingObjects.particleLine.material as LineMaterial).dispose();
        }
        tripObjects.delete(tripId);
        currentTripsData.delete(tripId);
        console.log(`Removed trip ${tripId} from map.`);
    }
}

function addOrUpdateTripOnMap(trip: Trip) {
    console.log(`Adding/Updating trip: ${trip.id}`, trip);

    // Remove existing trip visuals if updating
    if (tripObjects.has(trip.id)) {
        removeTripFromMap(trip.id);
    }

    const defaultColor = 0x007bff;
    const defaultThickness = 1;
    const defaultParticleColor = 0xffffff;
    const defaultParticleThickness = 2;
    const particleSegmentLength = 50; // Length of the moving particle line in world units (meters)

    try {
        const start = MapUtils.getPositionFromWgs(trip.origin.lng, trip.origin.lat);
        const end = MapUtils.getPositionFromWgs(trip.destination.lng, trip.destination.lat);

        const distance = start.distanceTo(end);
        if (distance < 1) {
            console.warn(`Skipping trip ${trip.id} due to zero distance.`);
            return;
        }
        const mid = new THREE.Vector3().addVectors(start, end).multiplyScalar(0.5);
        const curveHeight = distance * 0.5;
        const controlPoint = mid.clone();
        controlPoint.z = curveHeight;

        const curve = new THREE.QuadraticBezierCurve3(start, controlPoint, end);
        const points = curve.getPoints(64);
        if (!points || points.length < 2) {
            console.warn(`Skipping trip ${trip.id} due to insufficient points from curve.`);
            return;
        }
        const positions = points.flatMap(p => [p.x, p.y, p.z]);

        // --- Base Line (Fat Line) ---
        const baseLineGeometry = new LineGeometry();
        baseLineGeometry.setPositions(positions);
        const baseLineMaterial = new LineMaterial({
            color: trip.color || defaultColor,
            linewidth: trip.thickness || defaultThickness,
            resolution: new THREE.Vector2(windowSize.width, windowSize.height),
            dashed: false,
            opacity: 0.8,
            transparent: true,
        });
        const baseLine = new Line2(baseLineGeometry, baseLineMaterial);
        baseLine.computeLineDistances();
        baseLine.scale.set(1, 1, 1);
        scene.add(baseLine);

        let particleLine: Line2 | undefined = undefined;
        let particleData: AnimatedParticleData | undefined = undefined;

        // --- Animated Particle (if enabled) ---
        if (trip.animate) {
            const particleGeometry = new LineGeometry();
            const initialParticlePositions = [0, 0, 0, 0, 0, 0]; // Placeholder
            particleGeometry.setPositions(initialParticlePositions);

            const particleMaterial = new LineMaterial({
                color: trip.particleColor || defaultParticleColor,
                linewidth: trip.particleThickness || defaultParticleThickness,
                resolution: new THREE.Vector2(windowSize.width, windowSize.height),
                dashed: false,
                opacity: 1,
                transparent: true,
            });

            particleLine = new Line2(particleGeometry, particleMaterial);
            particleLine.computeLineDistances();
            particleLine.scale.set(1, 1, 1);
            scene.add(particleLine);

            particleData = {
                curve: curve,
                material: particleMaterial,
                geometry: particleGeometry,
                line: particleLine,
                progress: 0,
                particleLengthOnCurve: particleSegmentLength / curve.getLength(),
            };
        }

        // Store the 3D objects and current trip data
        tripObjects.set(trip.id, { baseLine, particleLine, particleData });
        currentTripsData.set(trip.id, trip);

        console.log(`Successfully added/updated trip ${trip.id}. Total trips: ${tripObjects.size}`);

    } catch (error) {
        console.error(`Error processing trip ${trip.id}:`, error);
    }
}

// --- Animation Logic ---
function updateAnimatedParticles(deltaTime: number) {
    if (tripObjects.size === 0) return;

    tripObjects.forEach((tripObj, tripId) => {
        if (tripObj.particleData && tripObj.particleLine) {
            const pData = tripObj.particleData;

            pData.progress += animationSpeedFactor * deltaTime;
            if (pData.progress > 1) {
                pData.progress = 0;
            }

            const segmentStartProgress = pData.progress;
            const segmentEndProgress = Math.min(pData.progress + pData.particleLengthOnCurve, 1);

            const startPoint = pData.curve.getPointAt(segmentStartProgress);
            const endPoint = pData.curve.getPointAt(segmentEndProgress);

            if (startPoint && endPoint) { // Ensure points are valid
                pData.geometry.setPositions([startPoint.x, startPoint.y, startPoint.z, endPoint.x, endPoint.y, endPoint.z]);
                // pData.geometry.attributes.position.needsUpdate = true; // Handled by setPositions for LineGeometry
                pData.line.computeLineDistances(); // Recompute for the segment
            } else {
                console.warn(`Trip ${tripId}: Could not get points for animation update.`);
            }
        }
    });
}

// --- Window Resize Handling ---
function onWindowResize() {
    windowSize = { width: window.innerWidth, height: window.innerHeight };
    if (camera instanceof THREE.PerspectiveCamera) {
        camera.aspect = windowSize.width / windowSize.height;
        camera.updateProjectionMatrix();
    }
    renderer.setSize(windowSize.width, windowSize.height);

    // Update resolution for all LineMaterials in tripObjects
    tripObjects.forEach(tripObj => {
        if (tripObj.baseLine && tripObj.baseLine.material instanceof LineMaterial) {
            tripObj.baseLine.material.resolution.set(windowSize.width, windowSize.height);
        }
        if (tripObj.particleData && tripObj.particleData.material instanceof LineMaterial) {
            tripObj.particleData.material.resolution.set(windowSize.width, windowSize.height);
        }
    });
}
window.addEventListener('resize', onWindowResize);

// --- WebSocket Logic ---
function connectWebSocket() {
    if (webSocket && webSocket.readyState === WebSocket.OPEN) {
        console.log("WebSocket already connected.");
        return;
    }

    console.log(`Attempting to connect to WebSocket: ${WEB_SOCKET_URL}`);
    webSocket = new WebSocket(WEB_SOCKET_URL);

    webSocket.onopen = () => {
        console.log('WebSocket connection established.');
        // Optionally send an initial message or request initial data
        // webSocket.send(JSON.stringify({ action: 'getInitialTrips' }));
    };

    webSocket.onmessage = (event) => {
        try {
            const incomingData = JSON.parse(event.data as string);
            console.log('WebSocket message received:', incomingData);

            if (incomingData && Array.isArray(incomingData.trips)) {
                const newTrips: Trip[] = incomingData.trips;
                const newTripIds = new Set(newTrips.map(t => t.id));

                // Remove trips that are no longer present
                const currentTripIds = Array.from(currentTripsData.keys());
                currentTripIds.forEach(tripId => {
                    if (!newTripIds.has(tripId)) {
                        removeTripFromMap(tripId);
                    }
                });

                // Add new or update existing trips
                newTrips.forEach(trip => {
                    addOrUpdateTripOnMap(trip);
                });

            } else if (incomingData && incomingData.trip) { // Handle single trip update
                 addOrUpdateTripOnMap(incomingData.trip as Trip);
            } else {
                console.warn('Received WebSocket message in unknown format:', incomingData);
            }
        } catch (error) {
            console.error('Error processing WebSocket message:', error);
        }
    };

    webSocket.onerror = (error) => {
        console.error('WebSocket error:', error);
    };

    webSocket.onclose = (event) => {
        console.log(`WebSocket connection closed. Code: ${event.code}, Reason: ${event.reason}`);
        // Optionally try to reconnect
        // setTimeout(connectWebSocket, 5000); // Reconnect after 5 seconds
    };
}

function disconnectWebSocket() {
    if (webSocket) {
        webSocket.close();
        webSocket = null;
        console.log("WebSocket connection closed by client.");
    }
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

        // Connect WebSocket after the layer is added and scene is ready
        connectWebSocket();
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
        lastUpdateTime = 0; // <-- Reset global variable here
        windowSize = { width: mapInstance.getCanvas().clientWidth, height: mapInstance.getCanvas().clientHeight }; // Initial size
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

        // Draw initial sample trips
        sampleTrips.forEach(trip => addOrUpdateTripOnMap(trip));

        console.log("Custom Layer: Scene setup complete. Initial trips drawn.");
    },

    render: function(gl, matrix) {
        const now = performance.now();
        const deltaTime = lastUpdateTime > 0 ? now - lastUpdateTime : 0; // <-- Use global variable
        lastUpdateTime = now; // <-- Update global variable

        // Update Animations
        TWEEN.update(now); // Update any active tweens
        updateAnimatedParticles(deltaTime); // Update our custom particle animations

        // Calculate Camera Matrix
        const m = new THREE.Matrix4().fromArray(matrix);
        const l = new THREE.Matrix4()
            .makeTranslation(modelTransform.translateX, modelTransform.translateY, modelTransform.translateZ)
            .scale(new THREE.Vector3(modelTransform.scale, -modelTransform.scale, modelTransform.scale));
        camera.projectionMatrix = m.multiply(l);

        // Render the Scene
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

// Clean up WebSocket on page unload (optional but good practice)
window.addEventListener('beforeunload', () => {
    disconnectWebSocket();
}); 