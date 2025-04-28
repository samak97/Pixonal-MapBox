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
const animatedParticles: any[] = []; // Array to hold animation data
let lastUpdateTime = 0; // <-- Define here

// --- Animation Configuration ---
const animationSpeedFactor = 0.0001; // Adjust to make faster/slower

// --- Drawing Logic ---
function drawTrips(trips: Trip[]) {
    console.log("Drawing trips:", trips);
    const defaultColor = 0x007bff;
    const defaultThickness = 1; // Default pixels
    const defaultParticleColor = 0xffffff;
    const defaultParticleThickness = 2;
    const particleSegmentLength = 50; // Length of the moving particle line in world units (meters)

    trips.forEach(trip => {
        try {
            // Use the new MapUtils function
            const start = MapUtils.getPositionFromWgs(trip.origin.lng, trip.origin.lat);
            const end = MapUtils.getPositionFromWgs(trip.destination.lng, trip.destination.lat);
            // console.log(`Trip ${trip.id}: Start:`, start, "End:", end); // Keep commented for less noise

            const distance = start.distanceTo(end);
            if (distance < 1) { // Avoid issues with zero-length lines
                console.warn(`Skipping trip ${trip.id} due to zero distance.`);
                return;
            }
            const mid = new THREE.Vector3().addVectors(start, end).multiplyScalar(0.5);
            const curveHeight = distance * 0.5;
            const controlPoint = mid.clone();
            controlPoint.z = curveHeight;

            const curve = new THREE.QuadraticBezierCurve3(start, controlPoint, end);

            // --- Base Line (Fat Line) ---
            const points = curve.getPoints(64); // Use enough points for smoothness
            if (!points || points.length < 2) { // Check if points are valid
                console.warn(`Skipping trip ${trip.id} due to insufficient points from curve.`);
                return; // Skip this trip
            }
            const positions = points.flatMap(p => [p.x, p.y, p.z]); // Flatten points

            const lineGeometry = new LineGeometry();
            lineGeometry.setPositions(positions); // Now positions should be valid

            const lineMaterial = new LineMaterial({
                color: trip.color || defaultColor,
                linewidth: trip.thickness || defaultThickness, // in world units (pixels)
                resolution: new THREE.Vector2(windowSize.width, windowSize.height), // Set resolution
                dashed: false,
                opacity: 0.8,
                transparent: true,
            });

            const baseLine = new Line2(lineGeometry, lineMaterial);
            baseLine.computeLineDistances(); // Important for LineMaterial
            baseLine.scale.set(1, 1, 1); // Ensure scale is correct
            scene.add(baseLine);

            // --- Animated Particle (if enabled) ---
            if (trip.animate) {
                // Create geometry for a short line segment
                const particleGeometry = new LineGeometry(); // We'll update positions dynamically

                // *** ADD INITIAL POSITIONS ***
                // Add placeholder positions (e.g., two points at the origin) before creating the material/line
                const initialParticlePositions = [0, 0, 0, 0, 0, 0];
                particleGeometry.setPositions(initialParticlePositions);
                // *** END ADDITION ***

                const particleMaterial = new LineMaterial({ // Now geometry has positions when material/line are created
                    color: trip.particleColor || defaultParticleColor,
                    linewidth: trip.particleThickness || defaultParticleThickness,
                    resolution: new THREE.Vector2(windowSize.width, windowSize.height),
                    dashed: false,
                    opacity: 1,
                    transparent: true,
                });

                const particleLine = new Line2(particleGeometry, particleMaterial);
                particleLine.computeLineDistances(); // This should now work
                particleLine.scale.set(1, 1, 1);
                scene.add(particleLine);

                // Store data needed for animation
                animatedParticles.push({
                    id: trip.id,
                    curve: curve,
                    line: particleLine,
                    geometry: particleGeometry,
                    material: particleMaterial, // Store material to update resolution
                    progress: 0, // Animation progress (0 to 1)
                    particleLengthOnCurve: particleSegmentLength / curve.getLength(), // Length as fraction of curve
                });
            }

        } catch (error) {
            console.error(`Error processing trip ${trip.id}:`, error);
        }
    });
    console.log("Finished drawing trips. Particles to animate:", animatedParticles.length);
}

// --- Animation Logic ---
function updateAnimatedParticles(deltaTime: number) {
    if (animatedParticles.length === 0) return;

    animatedParticles.forEach(p => {
        // Update progress (looping animation)
        p.progress += animationSpeedFactor * deltaTime; // Adjust speed as needed
        if (p.progress > 1) {
            p.progress = 0; // Loop back to start
        }

        // Calculate start and end points of the particle segment on the curve
        const segmentStartProgress = p.progress;
        const segmentEndProgress = Math.min(p.progress + p.particleLengthOnCurve, 1); // Don't exceed 1

        const startPoint = p.curve.getPointAt(segmentStartProgress);
        const endPoint = p.curve.getPointAt(segmentEndProgress);

        // Update the particle's LineGeometry positions
        p.geometry.setPositions([startPoint.x, startPoint.y, startPoint.z, endPoint.x, endPoint.y, endPoint.z]);
        p.geometry.attributes.position.needsUpdate = true; // Important!
        p.line.computeLineDistances(); // Recompute distances for the segment
    });
}

// --- Window Resize Handling ---
function onWindowResize() {
    windowSize = { width: window.innerWidth, height: window.innerHeight };
    if (camera instanceof THREE.PerspectiveCamera) { // Check if it's PerspectiveCamera before accessing aspect
        camera.aspect = windowSize.width / windowSize.height;
        camera.updateProjectionMatrix();
    }
    renderer.setSize(windowSize.width, windowSize.height);
    // Update resolution for all LineMaterials
    scene.traverse((object) => {
        if (object instanceof Line2 && object.material instanceof LineMaterial) {
            object.material.resolution.set(windowSize.width, windowSize.height);
        }
    });
    animatedParticles.forEach(p => {
        if (p.material instanceof LineMaterial) {
            p.material.resolution.set(windowSize.width, windowSize.height);
        }
    });

}
window.addEventListener('resize', onWindowResize); // Add resize listener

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

        drawTrips(sampleTrips);
        console.log("Custom Layer: Scene setup complete.");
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