// src/MapVisualizer.ts
import mapboxgl, { CustomLayerInterface } from 'mapbox-gl';
import * as THREE from 'three';
import * as TWEEN from '@tweenjs/tween.js';
import { Line2 } from 'three/examples/jsm/lines/Line2.js';
import { LineMaterial } from 'three/examples/jsm/lines/LineMaterial.js';
import { LineGeometry } from 'three/examples/jsm/lines/LineGeometry.js';

import MapUtils from './MapUtils';
import {
    LngLat,
    VisualComponent,
    VisualComponentType,
    TripLinesVisualComponent,
    LocationMarkerVisualComponent,
    PolygonAreasVisualComponent,
    LocationMarkerData,
    TripData,
    PolygonData,
    PolygonWithHoles,
    TripLinesOptions,
    LocationMarkerOptions,
    PolygonAreasOptions,
    InternalLocationInfo,
    ActiveVisualization,
    InitialMapOptions,
} from './types';
import { Country, getCountryView } from './countries';

const DEFAULT_MAP_STYLE = 'mapbox://styles/mapbox/dark-v11';
const WEB_SOCKET_URL = 'ws://localhost:8080/tripupdates'; // Or make this configurable

// --- NEW Type for Clickable Disk UserData ---
interface ClickableDiskUserData {
    clickContext: 'LOCATION_MARKER' | 'TRIP_ORIGIN' | 'TRIP_DESTINATION' | 'POLYGON_AREA';
    componentId: string; // ID of the parent VisualComponent
    data: LocationMarkerData | TripData | PolygonData; // The actual data object for the popup
    worldPosition: THREE.Vector3; // For positioning popup
    associatedFillMesh?: THREE.Mesh; // NEW: Reference to the visible fill mesh for hover effects
    // Optional: specific options from the component if needed for popup rendering
    componentOptions?: any; 
}

// --- NEW Type for Disk Creation Options (Helper Function) ---
interface DiskCreationOptions {
    worldPosition: THREE.Vector3;
    radius: number;
    height?: number;
    fillColor: THREE.Color;
    fillOpacity: number;
    outlineColor: THREE.Color;
    outlineThickness: number;
    // Inner disc (top face)
    innerDiscRadiusFactor?: number;
    innerDiscColor?: THREE.Color;
    innerDiscOpacity?: number;
    isClickable: boolean;
    clickPlateSizeFactor: number;
    userDataForClickPlate: ClickableDiskUserData;
    baseZOffset?: number;
}

export class MapVisualizer {
    private map: mapboxgl.Map | null = null;
    private scene: THREE.Scene | null = null;
    private camera: THREE.Camera | null = null;
    private renderer: THREE.WebGLRenderer | null = null;

    private modelTransform: {
        translateX: number;
        translateY: number;
        translateZ: number;
        scale: number;
    } | null = null;

    private windowSize: { width: number; height: number };
    private lastUpdateTime: number = 0;

    // --- Click and Popup Infrastructure ---
    private raycaster = new THREE.Raycaster();
    private mouse = new THREE.Vector2();
    private popupElement: HTMLDivElement | null = null;
    private activePopupTarget: ClickableDiskUserData | null = null;
    private isPopupOpenedByHover: boolean = false;
    private lastProjectionMatrix = new THREE.Matrix4();
    private allClickableObjects: THREE.Mesh[] = [];
    // --- NEW: State for hover opacity effect ---
    private hoveredObjectOpacityState: { mesh: THREE.Mesh, originalOpacity: number } | null = null;
    // --- END NEW --- 

    private activeVisualizations = new Map<string, ActiveVisualization>();
    private locations = new Map<string, InternalLocationInfo>();
    private animatedParticles: any[] = []; // TODO: Type this better

    private mapContainerId: string;
    private mapboxAccessToken: string;
    private initialMapOptions: InitialMapOptions;
    private webSocket: WebSocket | null = null; // Added for WebSocket

    constructor(options: InitialMapOptions) {
        this.initialMapOptions = options;
        this.mapContainerId = options.mapContainerId;
        this.mapboxAccessToken = options.mapboxAccessToken;

        // Default window size, will be updated once map canvas is available
        this.windowSize = { width: window.innerWidth, height: window.innerHeight };

        this._init();
    }

    private _init(): void {
        console.log("MapVisualizer: Initializing...");

        // 1. Initialize Mapbox Access Token (globally for the mapboxgl instance)
        mapboxgl.accessToken = this.mapboxAccessToken;

        // 2. Initialize MapUtils StartPoint
        MapUtils.initializeStartPoint(
            this.initialMapOptions.center.lng,
            this.initialMapOptions.center.lat
        );

        // 3. Store Model Transform (derived from MapUtils.startPoint)
        this.modelTransform = {
            translateX: MapUtils.startPoint.x,
            translateY: MapUtils.startPoint.y,
            translateZ: MapUtils.startPoint.z,
            scale: MapUtils.startPoint.scale,
        };

        // 4. Create Mapbox Map Instance
        try {
            this.map = new mapboxgl.Map({
                container: this.mapContainerId,
                style: this.initialMapOptions.style || DEFAULT_MAP_STYLE,
                center: [this.initialMapOptions.center.lng, this.initialMapOptions.center.lat],
                zoom: this.initialMapOptions.zoom,
                pitch: this.initialMapOptions.pitch,
                bearing: this.initialMapOptions.bearing,
                antialias: true,
            });
        } catch (error) {
            console.error("MapVisualizer: Failed to initialize Mapbox map.", error);
            throw error; // Re-throw to indicate critical failure
        }


        this.map.on('load', () => {
            console.log("MapVisualizer: Mapbox map loaded.");

            if (!this.map) return; // Should not happen if init was successful

            // 5. Initial Window Size from Canvas
            const canvas = this.map.getCanvas();
            this.windowSize = { width: canvas.clientWidth, height: canvas.clientHeight };


            // 6. Create Three.js Scene, Camera, Renderer (within custom layer's onAdd context)
            // The actual Three.js setup will be in the custom layer's onAdd method.
            // Here we just prepare the custom layer object.

            const customLayer: CustomLayerInterface = {
                id: 'threejs-visualization-layer',
                type: 'custom',
                renderingMode: '3d',
                onAdd: this._onLayerAdd.bind(this), // Bind 'this' to MapVisualizer instance
                render: this._onLayerRender.bind(this), // Bind 'this'
            };

            this.map.addLayer(customLayer, 'waterway-label'); // Add before labels for better layering
            console.log("MapVisualizer: Three.js custom layer added to map.");

            // 7. Add window resize listener
            window.addEventListener('resize', this._onWindowResize.bind(this));

            // --- MODIFICATION: Connect WebSocket after map and layer are ready ---
            this._connectWebSocket();
            // --- END MODIFICATION ---
        });

        this.map.on('error', (e) => {
            console.error("MapVisualizer: Mapbox error:", e);
            // Attempt to display this error to the user
            const errorDiv = document.getElementById('error-message');
            let errorMessage = "Mapbox error. Check console for details.";
            if (e && e.error && e.error.message) {
                errorMessage = `Mapbox error: ${e.error.message}`;
            }
            // Special handling for common token issues
            if (e && typeof e.error?.message === 'string' && e.error.message.toLowerCase().includes('token')) {
                errorMessage += " Please ensure your Mapbox Access Token is correct and valid.";
            }

            if (errorDiv) {
                errorDiv.textContent = errorMessage;
                errorDiv.style.display = 'block';
            } else {
                alert(errorMessage);
            }
        });
    }

    // Placeholder for custom layer onAdd
    private _onLayerAdd(map: mapboxgl.Map, gl: WebGLRenderingContext): void {
        console.log("MapVisualizer: Custom layer onAdd triggered.");
        this.lastUpdateTime = 0;

        if (!this.map) return; // Should be set by now

        // Initialize Three.js components here, as they need the GL context
        this.scene = new THREE.Scene();
        this.camera = new THREE.PerspectiveCamera(); // FOV, aspect, near, far set by matrix

        this.renderer = new THREE.WebGLRenderer({
            canvas: this.map.getCanvas(),
            context: gl,
            antialias: true,
            alpha: true // Ensure transparency against map
        });
        this.renderer.autoClear = false; // We manage clearing

        // Add default lights (can be made configurable later)
        const ambientLight = new THREE.AmbientLight(0xffffff, 0.7);
        this.scene.add(ambientLight);
        const directionalLight = new THREE.DirectionalLight(0xffffff, 0.7);
        directionalLight.position.set(0, -70, 100).normalize();
        this.scene.add(directionalLight);

        this._initializePopupElement(); // Initialize popup div
        this._setupClickListener();     // Add mouse down listener
        this._setupHoverListeners();    // NEW: Add mouse move/leave listeners

        console.log("MapVisualizer: Three.js scene initialized within custom layer.");
        // At this point, the library is ready. Visualizations will be added via public methods.
    }

    // Placeholder for custom layer render
    private _onLayerRender(_gl: WebGLRenderingContext, matrix: number[]): void {
        if (!this.scene || !this.camera || !this.renderer || !this.modelTransform) {
            // console.warn("MapVisualizer: Render called before full initialization.");
            return;
        }
        const now = performance.now();
        const deltaTime = this.lastUpdateTime > 0 ? now - this.lastUpdateTime : 0;
        this.lastUpdateTime = now;

        TWEEN.update(now);
        this._updateAllAnimations(deltaTime); // Use deltaTime (ms)

        const m = new THREE.Matrix4().fromArray(matrix);
        const l = new THREE.Matrix4()
            .makeTranslation(
                this.modelTransform.translateX,
                this.modelTransform.translateY,
                this.modelTransform.translateZ
            )
            .scale(
                new THREE.Vector3(
                    this.modelTransform.scale,
                    -this.modelTransform.scale, // Invert Y for Three.js
                    this.modelTransform.scale
                )
            );
        this.camera.projectionMatrix = m.multiply(l);
        this.camera.updateMatrixWorld(true);

        // Update lastProjectionMatrix for click handling
        this.lastProjectionMatrix.copy(this.camera.projectionMatrix); // Store for raycasting

        // Billboard clickable objects (e.g., plates for markers)
        this.allClickableObjects.forEach(plate => {
            if (this.camera) plate.lookAt(this.camera.position);
        });

        this._updatePopupPosition(); // Update popup position based on active target

        this.renderer.resetState();
        this.renderer.render(this.scene, this.camera);

        if (this.map) {
            this.map.triggerRepaint();
        }
    }

    // Placeholder for window resize
    private _onWindowResize(): void {
        if (!this.map || !this.camera || !this.renderer || !this.scene) return;

        this.map.resize();

        const canvas = this.map.getCanvas();
        this.windowSize = { width: canvas.clientWidth, height: canvas.clientHeight };

        this.renderer.setSize(this.windowSize.width, this.windowSize.height);

        this.scene.traverse((object) => {
            if (object instanceof Line2 && object.material instanceof LineMaterial) {
                object.material.resolution.set(this.windowSize.width, this.windowSize.height);
            }
        });

        this.map.triggerRepaint();

        console.log("MapVisualizer: Window resized.", this.windowSize);
    }

    private _updateAllAnimations(deltaTime: number): void {
        if (this.animatedParticles.length === 0) return;
        const defaultAnimationSpeedFactor = 0.0001;
        this.animatedParticles.forEach(p => {
            const speedFactor = p.animationSpeed || defaultAnimationSpeedFactor;
            p.progress += speedFactor * deltaTime;
            if (p.progress > 1) p.progress = 0;
            const segmentStartProgress = p.progress;
            const segmentEndProgress = Math.min(p.progress + p.particleLengthOnCurve, 1);
            const startPoint = p.curve.getPointAt(segmentStartProgress);
            const endPoint = p.curve.getPointAt(segmentEndProgress);
            if (startPoint && endPoint) {
                p.geometry.setPositions([startPoint.x, startPoint.y, startPoint.z, endPoint.x, endPoint.y, endPoint.z]);
                p.geometry.attributes.position.needsUpdate = true;
                if (p.line.computeLineDistances) p.line.computeLineDistances();
            } else {
                // console.warn(`Could not get points on curve for particle ${p.id}`);
            }
        });
    }

    // --- Public API --- 
    public addVisualization(visComponent: VisualComponent): void {
        if (!this.scene || !this.renderer) {
            console.warn("MapVisualizer: Scene not initialized. Cannot add visualization yet.");
            return;
        }
        if (this.activeVisualizations.has(visComponent.id)) {
            console.warn(`MapVisualizer: Visualization with ID '${visComponent.id}' already exists. Please remove it first or use a unique ID.`);
            return;
        }
        console.log(`MapVisualizer: Adding visualization ID: ${visComponent.id}, Type: ${visComponent.type}`);

        let createdObjects: THREE.Object3D[] = [];
        let clickableMeshesForVis: THREE.Mesh[] = [];

        switch (visComponent.type) {
            case VisualComponentType.TRIP_LINES:
                const tripLinesComp = visComponent as TripLinesVisualComponent;
                const tripLineResults = this._drawTripLinesLayer(tripLinesComp);
                createdObjects = tripLineResults.meshes;
                clickableMeshesForVis = tripLineResults.clickableMeshes;
                break;
            case VisualComponentType.LOCATION_MARKERS:
                const locationMarkersComp = visComponent as LocationMarkerVisualComponent;
                const { meshes, clickableMeshes } = this._drawLocationMarkersLayer(locationMarkersComp);
                createdObjects = meshes;
                clickableMeshesForVis = clickableMeshes;
                break;
            case VisualComponentType.POLYGON_AREAS:
                const polygonAreasComp = visComponent as PolygonAreasVisualComponent;
                const polygonResults = this._drawPolygonAreasLayer(polygonAreasComp);
                createdObjects = polygonResults.meshes;
                clickableMeshesForVis = polygonResults.clickableMeshes;
                break;
            default:
                // If flow reaches here, visComponent is of type 'never' because all known types were handled.
                // We cannot safely access visComponent.type directly.
                // Instead, log a generic message or cast for logging if absolutely necessary.
                const unknownComponentType = (visComponent as any)?.type || 'unknown (exhausted types)';
                console.warn(`MapVisualizer: Visualization type '${unknownComponentType}' not supported yet or type is unexpected.`);
                // For a true exhaustive check pattern, you could do:
                // const _exhaustiveCheck: never = visComponent;
                // return _exhaustiveCheck; // This would fail compilation if new types aren't handled.
                return;
        }

        if (createdObjects.length > 0 || clickableMeshesForVis.length > 0) {
            this.activeVisualizations.set(visComponent.id, {
                id: visComponent.id,
                type: visComponent.type,
                config: visComponent,
                threeDObjects: createdObjects,
                clickableObjects: clickableMeshesForVis.length > 0 ? clickableMeshesForVis : undefined
            });
            // Add new clickable objects to the global list for raycasting
            this.allClickableObjects.push(...clickableMeshesForVis);
            console.log(`MapVisualizer: Visualization '${visComponent.id}' added. ${createdObjects.length} scene objects, ${clickableMeshesForVis.length} clickable objects.`);
        } else {
            console.log(`MapVisualizer: Visualization '${visComponent.id}' resulted in no objects created (or type not supported).`);
        }
        this.map?.triggerRepaint(); // Ensure map redraws after adding new elements
    }

    private _drawTripLinesLayer(component: TripLinesVisualComponent): { meshes: THREE.Object3D[], clickableMeshes: THREE.Mesh[] } {
        if (!this.scene) return { meshes: [], clickableMeshes: [] };
        console.log(`MapVisualizer: Drawing TRIP_LINES for component ID: ${component.id}`);

        const createdThreeObjects: THREE.Object3D[] = [];
        const createdClickableMeshes: THREE.Mesh[] = [];

        const trips = component.data;
        const opts = component.options || {}; 

        const defaultLineColor = 0x007bff;
        const defaultLineThickness = 1;
        const defaultDashed = opts.dashed !== undefined ? opts.dashed : false; // NEW: Default to solid lines
        const defaultDashSize = opts.dashSize !== undefined ? opts.dashSize : 3; // NEW: Default dash size
        const defaultGapSize = opts.gapSize !== undefined ? opts.gapSize : 1; // NEW: Default gap size
        const defaultAnimatedParticle = false;
        const defaultParticleColor = 0xffffff;
        const defaultParticleThickness = 2;
        const defaultAnimationSpeed = 0.0001; 
        const particleSegmentLength = 50; 
        const defaultDiskRadius = opts.diskRadius !== undefined ? opts.diskRadius : 50;
        const defaultDiskHeight = opts.diskHeight !== undefined ? opts.diskHeight : 10; // NEW: Default disk height
        const defaultDiskColor = new THREE.Color(opts.diskColor !== undefined ? opts.diskColor : 0x00ccff); // Default to a cyan like color
        const defaultDiskOpacity = opts.diskOpacity !== undefined ? opts.diskOpacity : 0.7;
        const defaultDiskOutlineColor = new THREE.Color(opts.diskOutlineColor !== undefined ? opts.diskOutlineColor : defaultDiskColor.clone().multiplyScalar(0.7));
        const defaultDisksClickable = opts.disksClickable !== undefined ? opts.disksClickable : true;
        const defaultDiskOutlineThickness = opts.diskOutlineThickness !== undefined ? opts.diskOutlineThickness : 1; // Default thickness

        trips.forEach(trip => {
            try {
                const startPos = MapUtils.getPositionFromWgs(trip.origin.lng, trip.origin.lat);
                const endPos = MapUtils.getPositionFromWgs(trip.destination.lng, trip.destination.lat);
                const distance = startPos.distanceTo(endPos);
                if (distance < 1) {
                    // console.warn(`Skipping trip ${trip.id} for component ${component.id} due to zero/very small distance.`);
                    return;
                }
                const mid = new THREE.Vector3().addVectors(startPos, endPos).multiplyScalar(0.5);
                const curveHeight = distance * 0.3; 
                const controlPoint = mid.clone();
                controlPoint.z += curveHeight; 
                const curve = new THREE.QuadraticBezierCurve3(startPos, controlPoint, endPos);
                const points = curve.getPoints(64);
                if (!points || points.length < 2) {
                    // console.warn(`Skipping trip ${trip.id} for component ${component.id} due to insufficient points from curve.`);
                    return;
                }
                const positions = points.flatMap(p => [p.x, p.y, p.z]);
                const lineGeometry = new LineGeometry();
                lineGeometry.setPositions(positions);
                const lineMaterial = new LineMaterial({
                    color: new THREE.Color(opts.lineColor !== undefined ? opts.lineColor : defaultLineColor),
                    linewidth: opts.lineThickness !== undefined ? opts.lineThickness : defaultLineThickness,
                    resolution: new THREE.Vector2(this.windowSize.width, this.windowSize.height),
                    dashed: defaultDashed, // NEW: Use the dashed option
                    dashSize: defaultDashSize, // NEW: Set dash size
                    gapSize: defaultGapSize, // NEW: Set gap size
                    opacity: 0.8, 
                    transparent: true,
                });
                const baseLine = new Line2(lineGeometry, lineMaterial);
                baseLine.computeLineDistances();
                this.scene!.add(baseLine);
                createdThreeObjects.push(baseLine);

                const shouldAnimate = opts.animatedParticle !== undefined ? opts.animatedParticle : defaultAnimatedParticle;
                if (shouldAnimate) {
                    const particleGeometry = new LineGeometry();
                    const initialParticlePositions = [0, 0, 0, 0, 0, 0];
                    particleGeometry.setPositions(initialParticlePositions);
                    const particleMaterial = new LineMaterial({
                        color: new THREE.Color(opts.particleColor !== undefined ? opts.particleColor : defaultParticleColor),
                        linewidth: opts.particleThickness !== undefined ? opts.particleThickness : defaultParticleThickness,
                        resolution: new THREE.Vector2(this.windowSize.width, this.windowSize.height),
                        dashed: false,
                        opacity: 1,
                        transparent: true,
                    });
                    const particleLine = new Line2(particleGeometry, particleMaterial);
                    particleLine.computeLineDistances();
                    this.scene!.add(particleLine);
                    createdThreeObjects.push(particleLine);
                    this.animatedParticles.push({
                        id: `${component.id}_${trip.id}_particle`,
                        curve: curve,
                        line: particleLine,
                        geometry: particleGeometry,
                        material: particleMaterial, 
                        progress: Math.random(),
                        particleLengthOnCurve: particleSegmentLength / curve.getLength(),
                        animationSpeed: opts.animationSpeed !== undefined ? opts.animationSpeed : defaultAnimationSpeed,
                    });
                }

                // --- NEW: Draw Origin Disk ---
                if (opts.drawOriginDisk) {
                    const originDiskElements = this._createDiskVisualization({
                        worldPosition: startPos,
                        radius: defaultDiskRadius,
                        height: defaultDiskHeight,
                        fillColor: new THREE.Color(opts.originDiskColor !== undefined ? opts.originDiskColor : defaultDiskColor),
                        fillOpacity: defaultDiskOpacity,
                        outlineColor: defaultDiskOutlineColor,
                        outlineThickness: defaultDiskOutlineThickness,
                        innerDiscRadiusFactor: opts.innerDiscRadiusFactor,
                        innerDiscColor: opts.innerDiscColor ? new THREE.Color(opts.innerDiscColor) : undefined,
                        innerDiscOpacity: opts.innerDiscOpacity,
                        isClickable: defaultDisksClickable,
                        clickPlateSizeFactor: 1.5,
                        userDataForClickPlate: {
                            clickContext: 'TRIP_ORIGIN',
                            componentId: component.id,
                            data: trip,
                            worldPosition: startPos.clone(),
                            componentOptions: opts
                        }
                    });
                    createdThreeObjects.push(originDiskElements.fillMesh);
                    if (originDiskElements.outlineMesh) createdThreeObjects.push(originDiskElements.outlineMesh);
                    if (originDiskElements.innerDiscMesh) createdThreeObjects.push(originDiskElements.innerDiscMesh);
                    if (originDiskElements.clickablePlateMesh) {
                        createdClickableMeshes.push(originDiskElements.clickablePlateMesh);
                    }
                }
                // --- END NEW: Draw Origin Disk ---

                // --- NEW: Draw Destination Disk ---
                if (opts.drawDestinationDisk) {
                    const destDiskElements = this._createDiskVisualization({
                        worldPosition: endPos,
                        radius: defaultDiskRadius,
                        height: defaultDiskHeight,
                        fillColor: new THREE.Color(opts.destinationDiskColor !== undefined ? opts.destinationDiskColor : defaultDiskColor),
                        fillOpacity: defaultDiskOpacity,
                        outlineColor: defaultDiskOutlineColor,
                        outlineThickness: defaultDiskOutlineThickness,
                        innerDiscRadiusFactor: opts.innerDiscRadiusFactor,
                        innerDiscColor: opts.innerDiscColor ? new THREE.Color(opts.innerDiscColor) : undefined,
                        innerDiscOpacity: opts.innerDiscOpacity,
                        isClickable: defaultDisksClickable,
                        clickPlateSizeFactor: 1.5,
                        userDataForClickPlate: {
                            clickContext: 'TRIP_DESTINATION',
                            componentId: component.id,
                            data: trip,
                            worldPosition: endPos.clone(),
                            componentOptions: opts
                        }
                    });
                    createdThreeObjects.push(destDiskElements.fillMesh);
                    if (destDiskElements.outlineMesh) createdThreeObjects.push(destDiskElements.outlineMesh);
                    if (destDiskElements.innerDiscMesh) createdThreeObjects.push(destDiskElements.innerDiscMesh);
                    if (destDiskElements.clickablePlateMesh) {
                        createdClickableMeshes.push(destDiskElements.clickablePlateMesh);
                    }
                }
                // --- END NEW: Draw Destination Disk ---

            } catch (error) {
                console.error(`Error processing trip ${trip.id} for component ${component.id}:`, error);
            }
        });
        // console.log(`MapVisualizer: Finished drawing ${trips.length} trips for component ${component.id}. ${this.animatedParticles.length} total animated particles.`);
        return { meshes: createdThreeObjects, clickableMeshes: createdClickableMeshes };
    }

    private _drawLocationMarkersLayer(component: LocationMarkerVisualComponent): { meshes: THREE.Object3D[], clickableMeshes: THREE.Mesh[] } {
        if (!this.scene) return { meshes: [], clickableMeshes: [] };
        console.log(`MapVisualizer: Drawing LOCATION_MARKERS for component ID: ${component.id}`);

        const createdSceneObjects: THREE.Object3D[] = [];
        const createdClickableMeshes: THREE.Mesh[] = [];
        const locations = component.data;
        const options = component.options || {};

        const defaultMarkerColor = new THREE.Color(options.markerColor !== undefined ? options.markerColor : 0x00ff00);
        const defaultMarkerRadius = options.markerRadius !== undefined ? options.markerRadius : 50;
        const defaultMarkerHeight = options.markerHeight !== undefined ? options.markerHeight : 10; // NEW: Default marker height
        const defaultMarkerOpacity = options.markerOpacity !== undefined ? options.markerOpacity : 0.6;
        const defaultOutlineColor = new THREE.Color(options.outlineColor !== undefined ? options.outlineColor : defaultMarkerColor.clone().multiplyScalar(0.7));
        const defaultOutlineThickness = options.outlineThickness !== undefined ? options.outlineThickness : 1; // Default thickness
        const defaultClickable = options.clickable !== undefined ? options.clickable : true;

        locations.forEach(locationData => {
            try {
                const worldPosition = MapUtils.getPositionFromWgs(locationData.coordinates.lng, locationData.coordinates.lat);
                const diskElements = this._createDiskVisualization({
                    worldPosition: worldPosition,
                    radius: defaultMarkerRadius,
                    height: defaultMarkerHeight,
                    fillColor: defaultMarkerColor,
                    fillOpacity: defaultMarkerOpacity,
                    outlineColor: defaultOutlineColor,
                    outlineThickness: defaultOutlineThickness,
                    isClickable: defaultClickable,
                    clickPlateSizeFactor: 1.5,
                    userDataForClickPlate: {
                        clickContext: 'LOCATION_MARKER',
                        componentId: component.id,
                        data: locationData,
                        worldPosition: worldPosition.clone(),
                        componentOptions: options
                    },
                    baseZOffset: 1 // Standard offset for markers
                });

                createdSceneObjects.push(diskElements.fillMesh);
                if (diskElements.outlineMesh) createdSceneObjects.push(diskElements.outlineMesh);
                if (diskElements.clickablePlateMesh) createdClickableMeshes.push(diskElements.clickablePlateMesh);

                // --- Pinpoint Line ---
                if (options.showPinLine) {
                    const pinLineColor = options.pinLineColor !== undefined ? options.pinLineColor : 0xffffff;
                    const pinLineHeight = options.pinLineHeight !== undefined ? options.pinLineHeight : 60;
                    const pinLineThickness = options.pinLineThickness !== undefined ? options.pinLineThickness : 1;
                    
                    // Start at top of disc
                    const start = new THREE.Vector3(worldPosition.x, worldPosition.y, worldPosition.z + defaultMarkerHeight + 1);
                    const end = new THREE.Vector3(worldPosition.x, worldPosition.y, worldPosition.z + defaultMarkerHeight + 1 + pinLineHeight);
                    
                    // Use LineMaterial and LineGeometry for better thickness support
                    const pinLineGeometry = new LineGeometry();
                    pinLineGeometry.setPositions([start.x, start.y, start.z, end.x, end.y, end.z]);
                    const pinLineMaterial = new LineMaterial({
                        color: new THREE.Color(pinLineColor),
                        linewidth: pinLineThickness,
                        resolution: new THREE.Vector2(this.windowSize.width, this.windowSize.height),
                        dashed: false,
                        opacity: 1.0,
                        transparent: false,
                        depthTest: false
                    });
                    const pinLine = new Line2(pinLineGeometry, pinLineMaterial);
                    pinLine.computeLineDistances();
                    this.scene?.add(pinLine);
                    createdSceneObjects.push(pinLine);
                    
                    console.log('Pin line created for marker', locationData.id, 'from', start, 'to', end, 'with thickness', pinLineThickness, 'and height', pinLineHeight);
                }

                // --- Validation: Only one of label or sprite should be enabled ---
                if (options.showLabel && options.showSprite) {
                    console.warn(`Location marker ${locationData.id}: Both showLabel and showSprite are enabled. Only sprite will be shown. Please enable only one.`);
                }

                // --- Label at End of Pin (only if sprite is not enabled) ---
                if (options.showLabel && !options.showSprite) {
                    const labelText = typeof options.labelText === 'function' 
                        ? options.labelText(locationData) 
                        : options.labelText || locationData.name || 'Label';
                    const labelFont = options.labelFont || '32px Arial';
                    const labelBackgroundColor = options.labelBackgroundColor || 'rgba(0, 0, 0, 0.8)';
                    const labelTextColor = options.labelTextColor || '#ffffff';
                    
                    // Create high-resolution canvas for better text quality
                    const canvas = document.createElement('canvas');
                    const context = canvas.getContext('2d')!;
                    const pixelRatio = window.devicePixelRatio || 1;
                    
                    // Set font for measurement
                    context.font = labelFont;
                    const textMetrics = context.measureText(labelText);
                    const textWidth = textMetrics.width;
                    const textHeight = 40;
                    
                    // Set canvas size with padding and high DPI
                    const padding = 16;
                    const canvasWidth = (textWidth + padding * 2) * pixelRatio;
                    const canvasHeight = (textHeight + padding * 2) * pixelRatio;
                    
                    canvas.width = canvasWidth;
                    canvas.height = canvasHeight;
                    
                    // Scale context for high DPI
                    context.scale(pixelRatio, pixelRatio);
                    
                    // Enable text smoothing
                    context.imageSmoothingEnabled = true;
                    
                    // Draw background
                    context.fillStyle = labelBackgroundColor;
                    context.fillRect(0, 0, textWidth + padding * 2, textHeight + padding * 2);
                    
                    // Draw text with better quality
                    context.font = labelFont;
                    context.fillStyle = labelTextColor;
                    context.textAlign = 'center';
                    context.textBaseline = 'middle';
                    context.fillText(labelText, (textWidth + padding * 2) / 2, (textHeight + padding * 2) / 2);
                    
                    // Create texture and material
                    const texture = new THREE.CanvasTexture(canvas);
                    texture.generateMipmaps = false;
                    texture.minFilter = THREE.LinearFilter;
                    texture.magFilter = THREE.LinearFilter;
                    const labelMaterial = new THREE.MeshBasicMaterial({ 
                        map: texture,
                        transparent: true,
                        side: THREE.DoubleSide
                    });
                    
                    // Position at end of pin line
                    const pinLineHeight = options.pinLineHeight !== undefined ? options.pinLineHeight : 60;
                    
                    // Scale the sprite proportionally to pin line height (35% of pin height - much bigger labels)
                    const labelScale = pinLineHeight * 0.35; // 35% of pin line height (was 20%)
                    const labelSprite = new THREE.Mesh(
                        new THREE.PlaneGeometry(labelScale, labelScale * (canvasHeight / canvasWidth)), 
                        labelMaterial
                    );
                    labelSprite.name = `label-${locationData.id}`; // Add name for debugging
                    
                    labelSprite.position.set(
                        worldPosition.x, 
                        worldPosition.y, 
                        worldPosition.z + defaultMarkerHeight + 1 + pinLineHeight + 10
                    );
                    
                    labelSprite.scale.set(1, 1, 1);
                    
                    // Rotate to stand vertically (this is what we need for standing labels)
                    labelSprite.rotation.x = Math.PI / 2;
                    
                    this.scene?.add(labelSprite);
                    createdSceneObjects.push(labelSprite);
                    
                    console.log('Label created for marker', locationData.id, 'with text:', labelText, 'and scale:', labelScale);
                }

                // --- Sprite at End of Pin ---
                if (options.showSprite && options.spriteUrl) {
                    const spriteOutlineShape = options.spriteOutlineShape || 'circle';
                    const spriteOutlineColor = options.spriteOutlineColor !== undefined ? options.spriteOutlineColor : 0xffffff;
                    const spriteOutlineThickness = options.spriteOutlineThickness !== undefined ? options.spriteOutlineThickness : 2;
                    
                    // Load sprite texture
                    const textureLoader = new THREE.TextureLoader();
                    textureLoader.load(
                        options.spriteUrl,
                        (texture) => {
                            // Position at end of pin line
                            const pinLineHeight = options.pinLineHeight !== undefined ? options.pinLineHeight : 60;
                            
                            // Scale the sprite proportionally to pin line height (15% of pin height)
                            const spriteSize = pinLineHeight * 0.15; // 15% of pin line height
                            console.log('SPRITE SIZE CALCULATION:', spriteSize, 'from pinLineHeight:', pinLineHeight);
                            
                            // Create sprite material
                            const spriteMaterial = new THREE.MeshBasicMaterial({ 
                                map: texture, 
                                transparent: true,
                                side: THREE.DoubleSide
                            });
                            
                            // Use PlaneGeometry for proper 3D rotation (sprites can't stand vertically)
                            const spriteGeometry = new THREE.PlaneGeometry(spriteSize, spriteSize);
                            const sprite = new THREE.Mesh(spriteGeometry, spriteMaterial);
                            sprite.name = `sprite-${locationData.id}`; // Add name for debugging
                            
                            sprite.position.set(
                                worldPosition.x, 
                                worldPosition.y, 
                                worldPosition.z + defaultMarkerHeight + 1 + pinLineHeight + 5
                            );
                            
                            sprite.scale.set(1, 1, 1);
                            
                            // Rotate to stand vertically (this is what we need for standing sprites)
                            sprite.rotation.x = Math.PI / 2;
                            
                            this.scene?.add(sprite);
                            createdSceneObjects.push(sprite);
                            
                            // Create outline shape around sprite
                            const outlineSize = spriteSize * 2.0; // Much bigger - 2x sprite size instead of 1.5x
                            let outlinePoints: number[] = [];
                            
                            switch (spriteOutlineShape) {
                                case 'square':
                                    // Create a rounded square with very smooth corners
                                    const squareRadius = (outlineSize * 0.8) / 2; // Make square 20% smaller
                                    const cornerRadius = squareRadius * 0.3; // Much larger corner radius (30% of square radius)
                                    const squareSegments = 64; // Many more segments for ultra-smooth appearance
                                    
                                    // Define the four corner centers for the rounded square
                                    const cornerCenters = [
                                        { x: squareRadius - cornerRadius, y: squareRadius - cornerRadius },   // Top-right
                                        { x: -squareRadius + cornerRadius, y: squareRadius - cornerRadius },  // Top-left
                                        { x: -squareRadius + cornerRadius, y: -squareRadius + cornerRadius }, // Bottom-left
                                        { x: squareRadius - cornerRadius, y: -squareRadius + cornerRadius }   // Bottom-right
                                    ];
                                    
                                    // Generate points for each rounded corner
                                    for (let i = 0; i < cornerCenters.length; i++) {
                                        const center = cornerCenters[i];
                                        const startAngle = i * Math.PI / 2; // 0, π/2, π, 3π/2
                                        
                                        // Generate arc points for this corner
                                        for (let j = 0; j <= squareSegments / 4; j++) {
                                            const angle = startAngle + (j / (squareSegments / 4)) * (Math.PI / 2);
                                            const x = center.x + Math.cos(angle) * cornerRadius;
                                            const y = center.y + Math.sin(angle) * cornerRadius;
                                            outlinePoints.push(x, y, 0);
                                        }
                                    }
                                    // Close the shape by connecting back to the first point
                                    if (outlinePoints.length >= 3) {
                                        outlinePoints.push(outlinePoints[0], outlinePoints[1], outlinePoints[2]);
                                    }
                                    break;
                                    
                                case 'diamond':
                                    // Create a diamond (rotated square) with rounded corners
                                    const diamondRadius = outlineSize / 2;
                                    const diamondSegments = 64; // Many segments for smooth curves
                                    
                                    // Define the four diamond vertices (rotated 45 degrees from square)
                                    const diamondVertices = [
                                        { x: 0, y: diamondRadius },           // Top
                                        { x: -diamondRadius, y: 0 },          // Left  
                                        { x: 0, y: -diamondRadius },          // Bottom
                                        { x: diamondRadius, y: 0 }            // Right
                                    ];
                                    
                                    // Generate smooth diamond with rounded corners
                                    for (let i = 0; i < diamondVertices.length; i++) {
                                        const current = diamondVertices[i];
                                        const next = diamondVertices[(i + 1) % diamondVertices.length];
                                        const prev = diamondVertices[(i - 1 + diamondVertices.length) % diamondVertices.length];
                                        
                                        // Calculate vectors from current vertex to adjacent vertices
                                        const toPrev = { x: prev.x - current.x, y: prev.y - current.y };
                                        const toNext = { x: next.x - current.x, y: next.y - current.y };
                                        
                                        // Normalize vectors
                                        const toPrevLen = Math.sqrt(toPrev.x * toPrev.x + toPrev.y * toPrev.y);
                                        const toNextLen = Math.sqrt(toNext.x * toNext.x + toNext.y * toNext.y);
                                        toPrev.x /= toPrevLen; toPrev.y /= toPrevLen;
                                        toNext.x /= toNextLen; toNext.y /= toNextLen;
                                        
                                        // Calculate rounded corner points
                                        const cornerDist = diamondRadius * 0.2; // Distance from vertex to start/end of curve
                                        const startPoint = {
                                            x: current.x + toPrev.x * cornerDist,
                                            y: current.y + toPrev.y * cornerDist
                                        };
                                        const endPoint = {
                                            x: current.x + toNext.x * cornerDist,
                                            y: current.y + toNext.y * cornerDist
                                        };
                                        
                                        // Generate arc between start and end points
                                        const segmentsPerCorner = Math.floor(diamondSegments / 4);
                                        for (let j = 0; j <= segmentsPerCorner; j++) {
                                            const t = j / segmentsPerCorner;
                                            
                                            // Use quadratic bezier curve for smooth corner
                                            const controlPoint = current; // Vertex as control point
                                            const x = (1 - t) * (1 - t) * startPoint.x + 2 * (1 - t) * t * controlPoint.x + t * t * endPoint.x;
                                            const y = (1 - t) * (1 - t) * startPoint.y + 2 * (1 - t) * t * controlPoint.y + t * t * endPoint.y;
                                            
                                            outlinePoints.push(x, y, 0);
                                        }
                                    }
                                    // Close the shape by connecting back to the first point
                                    if (outlinePoints.length >= 3) {
                                        outlinePoints.push(outlinePoints[0], outlinePoints[1], outlinePoints[2]);
                                    }
                                    break;
                                    
                                case 'triangle':
                                    // Create a proper equilateral triangle with rounded corners
                                    const triangleRadius = outlineSize / 2;
                                    const triangleSegments = 64; // Many segments for smooth curves
                                    const cornerRoundness = 0.25; // How much to round the corners (0 = sharp, 1 = very round)
                                    
                                    // Define the three vertices of an equilateral triangle (pointing up)
                                    const triangleVertices = [
                                        { x: 0, y: triangleRadius },                                    // Top vertex
                                        { x: -triangleRadius * Math.sin(2 * Math.PI / 3), y: triangleRadius * Math.cos(2 * Math.PI / 3) }, // Bottom left
                                        { x: triangleRadius * Math.sin(2 * Math.PI / 3), y: triangleRadius * Math.cos(2 * Math.PI / 3) }   // Bottom right
                                    ];
                                    
                                    // Generate smooth triangle with rounded corners
                                    for (let i = 0; i < triangleVertices.length; i++) {
                                        const current = triangleVertices[i];
                                        const next = triangleVertices[(i + 1) % triangleVertices.length];
                                        const prev = triangleVertices[(i - 1 + triangleVertices.length) % triangleVertices.length];
                                        
                                        // Calculate vectors from current vertex to adjacent vertices
                                        const toPrev = { x: prev.x - current.x, y: prev.y - current.y };
                                        const toNext = { x: next.x - current.x, y: next.y - current.y };
                                        
                                        // Normalize vectors
                                        const toPrevLen = Math.sqrt(toPrev.x * toPrev.x + toPrev.y * toPrev.y);
                                        const toNextLen = Math.sqrt(toNext.x * toNext.x + toNext.y * toNext.y);
                                        toPrev.x /= toPrevLen; toPrev.y /= toPrevLen;
                                        toNext.x /= toNextLen; toNext.y /= toNextLen;
                                        
                                        // Calculate rounded corner points
                                        const cornerDist = triangleRadius * cornerRoundness;
                                        const startPoint = {
                                            x: current.x + toPrev.x * cornerDist,
                                            y: current.y + toPrev.y * cornerDist
                                        };
                                        const endPoint = {
                                            x: current.x + toNext.x * cornerDist,
                                            y: current.y + toNext.y * cornerDist
                                        };
                                        
                                                                                 // Generate arc between start and end points
                                         const segmentsPerCorner = Math.floor(triangleSegments / 3);
                                         for (let j = 0; j <= segmentsPerCorner; j++) {
                                             const t = j / segmentsPerCorner;
                                             
                                             // Use quadratic bezier curve for smooth corner
                                             const controlPoint = current; // Vertex as control point
                                             const x = (1 - t) * (1 - t) * startPoint.x + 2 * (1 - t) * t * controlPoint.x + t * t * endPoint.x;
                                             const y = (1 - t) * (1 - t) * startPoint.y + 2 * (1 - t) * t * controlPoint.y + t * t * endPoint.y;
                                             
                                             outlinePoints.push(x, y, 0);
                                         }
                                     }
                                     // Close the shape by connecting back to the first point
                                     if (outlinePoints.length >= 3) {
                                         outlinePoints.push(outlinePoints[0], outlinePoints[1], outlinePoints[2]);
                                     }
                                     break;
                                    
                                case 'circle':
                                default:
                                    // Circle outline points (circumference only) - make it smaller
                                    const circleRadius = (outlineSize * 0.8) / 2; // Make circle 20% smaller
                                    const circleSegments = 64;
                                    for (let i = 0; i <= circleSegments; i++) {
                                        const angle = (i / circleSegments) * Math.PI * 2;
                                        const x = Math.cos(angle) * circleRadius;
                                        const y = Math.sin(angle) * circleRadius;
                                        outlinePoints.push(x, y, 0);
                                    }
                                    break;
                            }
                            
                            if (outlinePoints.length > 0) {
                                const outlineLineGeometry = new LineGeometry();
                                outlineLineGeometry.setPositions(outlinePoints);
                                const outlineLineMaterial = new LineMaterial({
                                    color: new THREE.Color(spriteOutlineColor), // Use sprite outline color
                                    linewidth: spriteOutlineThickness,
                                    resolution: new THREE.Vector2(this.windowSize.width, this.windowSize.height),
                                    transparent: true,
                                    opacity: 0.8,
                                    dashed: false,
                                });
                                const outlineLine = new Line2(outlineLineGeometry, outlineLineMaterial);
                                outlineLine.computeLineDistances();
                                outlineLine.position.copy(sprite.position);
                                outlineLine.position.z -= 1; // Slightly behind sprite
                                outlineLine.rotation.x = Math.PI / 2; // Rotate outline 90 degrees to match sprite
                                this.scene?.add(outlineLine);
                                createdSceneObjects.push(outlineLine);
                            }
                            
                            console.log('Sprite created for marker', locationData.id, 'with outline shape:', spriteOutlineShape);
                        },
                        undefined,
                        (error) => {
                            console.error('Error loading sprite texture for marker', locationData.id, ':', error);
                        }
                    );
                }

            } catch (error) {
                console.error(`Error processing location marker ${locationData.id} for component ${component.id}:`, error);
            }
        });
        return { meshes: createdSceneObjects, clickableMeshes: createdClickableMeshes };
    }

    private _drawPolygonAreasLayer(component: PolygonAreasVisualComponent): { meshes: THREE.Object3D[], clickableMeshes: THREE.Mesh[] } {
        if (!this.scene) return { meshes: [], clickableMeshes: [] };
        console.log(`MapVisualizer: Drawing POLYGON_AREAS for component ID: ${component.id}`);

        const createdSceneObjects: THREE.Object3D[] = [];
        const createdClickableMeshes: THREE.Mesh[] = [];
        const polygons = component.data;
        const options = component.options || {};

        // Default options
        const baseHeight = options.baseHeight !== undefined ? options.baseHeight : 5;
        const heightMultiplier = options.heightMultiplier !== undefined ? options.heightMultiplier : 1000;
        const normalizeValues = options.normalizeValues !== undefined ? options.normalizeValues : true;
        
        const lowColor = new THREE.Color(options.lowColor !== undefined ? options.lowColor : 0x3a097b);
        const highColor = new THREE.Color(options.highColor !== undefined ? options.highColor : 0x25c1e6);
        const opacity = options.opacity !== undefined ? options.opacity : 0.8;
        
        const extrudeDepth = options.extrudeDepth !== undefined ? options.extrudeDepth : 1;
        const bevelEnabled = options.bevelEnabled !== undefined ? options.bevelEnabled : true;
        const bevelSize = options.bevelSize !== undefined ? options.bevelSize : 50;
        const bevelThickness = options.bevelThickness !== undefined ? options.bevelThickness : 0.04;
        const bevelSegments = options.bevelSegments !== undefined ? options.bevelSegments : 4;
        
        const showOutline = options.showOutline !== undefined ? options.showOutline : true;
        const outlineColor = new THREE.Color(options.outlineColor !== undefined ? options.outlineColor : 0xffffff);
        const outlineThickness = options.outlineThickness !== undefined ? options.outlineThickness : 1;
        const outlineOpacity = options.outlineOpacity !== undefined ? options.outlineOpacity : 0.6;
        
        const clickable = options.clickable !== undefined ? options.clickable : true;

        // Find min/max values for normalization if needed
        let minValue = 0;
        let maxValue = 1;
        if (normalizeValues && polygons.length > 0) {
            const values = polygons.map(p => p.value);
            minValue = Math.min(...values);
            maxValue = Math.max(...values);
            if (maxValue === minValue) {
                maxValue = minValue + 1; // Avoid division by zero
            }
        }

        polygons.forEach(polygonData => {
            try {
                // Normalize value if needed
                let normalizedValue = polygonData.value;
                if (normalizeValues) {
                    normalizedValue = (polygonData.value - minValue) / (maxValue - minValue);
                }
                normalizedValue = Math.max(0, Math.min(1, normalizedValue)); // Clamp to 0-1

                // Calculate height and color
                const height = baseHeight + (normalizedValue * heightMultiplier);
                const color = lowColor.clone().lerp(highColor, normalizedValue);

                // Process each polygon in the multi-polygon
                polygonData.geometry.forEach((polygonWithHoles, polyIndex) => {
                    const { pointsVector2, pointsFlat, holesPointsVector2, holesPointsFlat3 } = this._preparePolygonGeometry(polygonWithHoles);

                    if (pointsVector2.length < 3) {
                        console.warn(`Skipping polygon ${polygonData.id}-${polyIndex} due to insufficient points.`);
                        return;
                    }

                    // Create the main shape with holes
                    const shape = new THREE.Shape(pointsVector2);
                    shape.holes = holesPointsVector2.map((hole: THREE.Vector2[]) => new THREE.Path(hole));

                    // Create extruded geometry
                    const extrudeSettings = {
                        depth: extrudeDepth,
                        bevelEnabled: bevelEnabled,
                        bevelSegments: bevelSegments,
                        bevelSize: bevelSize,
                        bevelThickness: bevelThickness,
                        bevelOffset: -bevelSize,
                    };

                    const geometry = new THREE.ExtrudeGeometry(shape, extrudeSettings);
                    const material = new THREE.MeshLambertMaterial({
                        color: color,
                        transparent: opacity < 1.0,
                        opacity: opacity,
                        side: THREE.DoubleSide,
                    });

                    const mesh = new THREE.Mesh(geometry, material);
                    
                    // Scale the mesh to achieve the desired height
                    mesh.scale.set(1, 1, height);
                    
                    // Position at ground level
                    mesh.position.z = 0;
                    
                    this.scene!.add(mesh);
                    createdSceneObjects.push(mesh);

                    // Create outline if enabled
                    if (showOutline) {
                        // Outline for main shape
                        const mainOutlineGeometry = new LineGeometry();
                        mainOutlineGeometry.setPositions(pointsFlat);
                        const outlineMaterial = new LineMaterial({
                            color: outlineColor,
                            linewidth: outlineThickness,
                            resolution: new THREE.Vector2(this.windowSize.width, this.windowSize.height),
                            transparent: true,
                            opacity: outlineOpacity,
                            dashed: false,
                        });
                        const outlineLine = new Line2(mainOutlineGeometry, outlineMaterial);
                        outlineLine.computeLineDistances();
                        outlineLine.position.z = height + 1; // Slightly above the polygon
                        this.scene!.add(outlineLine);
                        createdSceneObjects.push(outlineLine);

                        // Outlines for holes
                        holesPointsFlat3.forEach((holePoints: number[]) => {
                            const holeOutlineGeometry = new LineGeometry();
                            holeOutlineGeometry.setPositions(holePoints);
                            const holeOutlineMaterial = outlineMaterial.clone();
                            const holeOutlineLine = new Line2(holeOutlineGeometry, holeOutlineMaterial);
                            holeOutlineLine.computeLineDistances();
                            holeOutlineLine.position.z = height + 1;
                            this.scene!.add(holeOutlineLine);
                            createdSceneObjects.push(holeOutlineLine);
                        });
                    }

                    // Create clickable area if enabled
                    if (clickable) {
                        // Create a simplified clickable mesh using the same shape but as a plane
                        const clickGeometry = new THREE.ShapeGeometry(shape);
                        const clickMaterial = new THREE.MeshBasicMaterial({
                            transparent: true,
                            opacity: 0,
                            visible: true,
                            side: THREE.DoubleSide,
                        });
                        const clickMesh = new THREE.Mesh(clickGeometry, clickMaterial);
                        clickMesh.position.z = height + 2; // Above the polygon
                        clickMesh.userData = {
                            clickContext: 'POLYGON_AREA',
                            componentId: component.id,
                            data: polygonData,
                            worldPosition: this._calculatePolygonCenter(pointsVector2, height),
                            componentOptions: options
                        } as ClickableDiskUserData;
                        
                        this.scene!.add(clickMesh);
                        createdClickableMeshes.push(clickMesh);
                    }
                });

            } catch (error) {
                console.error(`Error processing polygon ${polygonData.id} for component ${component.id}:`, error);
            }
        });

        console.log(`MapVisualizer: Finished drawing ${polygons.length} polygons for component ${component.id}.`);
        return { meshes: createdSceneObjects, clickableMeshes: createdClickableMeshes };
    }

    // Helper method to prepare polygon geometry similar to the reference project
    private _preparePolygonGeometry(polygonWithHoles: PolygonWithHoles): {
        pointsVector2: THREE.Vector2[];
        pointsFlat: number[];
        holesPointsVector2: THREE.Vector2[][];
        holesPointsFlat3: number[][];
    } {
        const { shape, holes } = polygonWithHoles;
        const pointsVector2: THREE.Vector2[] = [];
        const pointsFlat: number[] = [];

        // Process main shape
        for (let i = 0; i < shape.length; i += 2) {
            const lng = shape[i];
            const lat = shape[i + 1];
            const point = MapUtils.getPositionFromWgs(lng, lat);
            pointsVector2.push(new THREE.Vector2(point.x, point.y));
            pointsFlat.push(point.x, point.y, 0);
        }

        const holesPointsVector2: THREE.Vector2[][] = [];
        const holesPointsFlat3: number[][] = [];

        // Process holes
        for (const hole of holes) {
            const flat3: number[] = [];
            const vector2: THREE.Vector2[] = [];
            for (let i = 0; i < hole.length; i += 2) {
                const lng = hole[i];
                const lat = hole[i + 1];
                const point = MapUtils.getPositionFromWgs(lng, lat);
                vector2.push(new THREE.Vector2(point.x, point.y));
                flat3.push(point.x, point.y, 0);
            }
            holesPointsFlat3.push(flat3);
            holesPointsVector2.push(vector2);
        }

        return { pointsVector2, pointsFlat, holesPointsVector2, holesPointsFlat3 };
    }

    // Helper method to calculate the center of a polygon for popup positioning
    private _calculatePolygonCenter(points: THREE.Vector2[], height: number): THREE.Vector3 {
        if (points.length === 0) {
            return new THREE.Vector3(0, 0, height);
        }

        let centerX = 0;
        let centerY = 0;
        for (const point of points) {
            centerX += point.x;
            centerY += point.y;
        }
        centerX /= points.length;
        centerY /= points.length;

        return new THREE.Vector3(centerX, centerY, height);
    }

    public removeVisualization(id: string): void {
        console.log("MapVisualizer: removeVisualization called for ID:", id);
        const visToRemove = this.activeVisualizations.get(id);
        if (!visToRemove) {
            console.warn(`MapVisualizer: No visualization found with ID: '${id}' to remove.`);
            return;
        }

        if (!this.scene) {
            console.warn("MapVisualizer: Scene not available, cannot remove objects properly.");
            this.activeVisualizations.delete(id);
            return;
        }

        visToRemove.threeDObjects.forEach(obj => {
            this.scene!.remove(obj); 
            this._disposeObjectTree(obj); // NEW: Use recursive disposal
        });

        if (visToRemove.clickableObjects && visToRemove.clickableObjects.length > 0) {
            this.allClickableObjects = this.allClickableObjects.filter(co => 
                !visToRemove.clickableObjects!.includes(co)
            );
        }

        this.animatedParticles = this.animatedParticles.filter(p => !p.id.startsWith(`${id}_`));
        
        this.activeVisualizations.delete(id);
        console.log(`MapVisualizer: Visualization '${id}' removed. ${this.allClickableObjects.length} total clickable objects, ${this.animatedParticles.length} animated particles remaining.`);

        if (this.map) {
            this.map.triggerRepaint();
        }

        // If the removed visualization had an active popup, clear it
        if (this.activePopupTarget && this.activePopupTarget.componentId === id) {
            this.activePopupTarget = null;
            this._updatePopupPosition(); 
        }
    }

    public clearAllVisualizations(): void {
        console.log("MapVisualizer: clearAllVisualizations called");
        if (!this.scene) {
            console.warn("MapVisualizer: Scene not available, cannot clear objects properly.");
            this.activeVisualizations.clear();
            this.animatedParticles = [];
            this.allClickableObjects = []; // Clear all clickable objects
            return;
        }
        this.activeVisualizations.forEach(vis => {
            vis.threeDObjects.forEach(obj => {
                this.scene!.remove(obj); // Scene is checked
                this._disposeObjectTree(obj); // NEW: Use recursive disposal
            });
        });
        this.activeVisualizations.clear();
        this.animatedParticles = []; // Clear all global particles
        this.allClickableObjects = []; // Clear all clickable objects

        // Clear active popup if any
        if (this.activePopupTarget) {
            this.activePopupTarget = null;
            this._updatePopupPosition(); // Hides it
        }

        console.log("MapVisualizer: All visualizations, particles, and clickable objects cleared.");
        if (this.map) {
            this.map.triggerRepaint();
        }
    }

    public destroy(): void {
        console.log("MapVisualizer: Destroying...");
        // --- MODIFICATION: Disconnect WebSocket ---
        this._disconnectWebSocket();
        // --- END MODIFICATION ---

        window.removeEventListener('resize', this._onWindowResize.bind(this));
        if (this.map) {
            this.map.getCanvas().removeEventListener('mousedown', this._onDocumentMouseDown.bind(this));
            this.map.remove(); // Clean up Mapbox map
            this.map = null;
        }
        if (this.renderer) {
            this.renderer.dispose(); // Clean up Three.js renderer
            this.renderer = null;
        }
        if (this.popupElement) {
            document.body.removeChild(this.popupElement);
            this.popupElement = null;
        }
        this.scene = null;
        this.camera = null;
        this.activeVisualizations.clear();
        this.locations.clear();
        this.animatedParticles = [];
        this.allClickableObjects = []; // Clear all clickable objects
        this.activePopupTarget = null;
        console.log("MapVisualizer: Destroyed.");
    }

    // --- Click and Popup Methods ---
    private _initializePopupElement(): void {
        if (this.popupElement) return; // Already initialized
        this.popupElement = document.createElement('div');
        this.popupElement.style.position = 'absolute';
        this.popupElement.style.visibility = 'hidden';
        this.popupElement.style.background = 'rgba(0, 0, 0, 0.8)';
        this.popupElement.style.color = 'white';
        this.popupElement.style.padding = '10px';
        this.popupElement.style.borderRadius = '5px';
        this.popupElement.style.pointerEvents = 'none'; // Click through the popup itself
        this.popupElement.style.zIndex = '1001'; // Ensure it's above map, but allow error msg to be above it
        this.popupElement.style.maxWidth = '250px';
        this.popupElement.style.wordWrap = 'break-word';
        document.body.appendChild(this.popupElement);
        console.log("MapVisualizer: Popup element initialized.");
    }

    private _setupClickListener(): void {
        if (!this.map) return;
        this.map.getCanvas().addEventListener('mousedown', this._onDocumentMouseDown.bind(this), false);
        console.log("MapVisualizer: Click listener setup.");
    }

    // --- NEW: Setup Hover Listeners ---
    private _setupHoverListeners(): void {
        if (!this.map) return;
        const canvas = this.map.getCanvas();
        canvas.addEventListener('mousemove', this._onDocumentMouseMove.bind(this), false);
        canvas.addEventListener('mouseleave', this._onDocumentMouseLeave.bind(this), false);
        console.log("MapVisualizer: Hover listeners (mousemove, mouseleave) setup.");
    }
    // --- END NEW: Setup Hover Listeners ---

    private _onDocumentMouseDown(event: MouseEvent): void {
        if (!this.map || !this.camera || this.allClickableObjects.length === 0) return;

        let didClosePopup = false;
        if (this.activePopupTarget) { 
            this.activePopupTarget = null;
            this.isPopupOpenedByHover = false; // Reset hover flag
            this._updatePopupPosition(); // Hide popup
            didClosePopup = true;
        }

        const rect = this.map.getCanvas().getBoundingClientRect();
        const currentMouse = new THREE.Vector2();
        currentMouse.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
        currentMouse.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;

        let clickedObjectUserData: ClickableDiskUserData | null = null;
        let componentOptionsForClickedObject: any | undefined;

        const tempRaycaster = new THREE.Raycaster();
        try {
            const matrixInverse = this.lastProjectionMatrix.clone().invert();
            const nearPoint = new THREE.Vector3(currentMouse.x, currentMouse.y, -1).applyMatrix4(matrixInverse);
            const farPoint = new THREE.Vector3(currentMouse.x, currentMouse.y, 1).applyMatrix4(matrixInverse);
            const direction = farPoint.clone().sub(nearPoint).normalize();
            tempRaycaster.set(nearPoint, direction);
            const intersectsForClickCheck = tempRaycaster.intersectObjects(this.allClickableObjects);

            if (intersectsForClickCheck.length > 0) {
                const firstIntersectForClick = intersectsForClickCheck[0].object as THREE.Mesh;
                clickedObjectUserData = firstIntersectForClick.userData as ClickableDiskUserData;
                componentOptionsForClickedObject = this._getComponentOptions(clickedObjectUserData?.componentId);

                // Always attempt to call custom click handler if an object was hit
                if (clickedObjectUserData && clickedObjectUserData.data && componentOptionsForClickedObject) {
                    try {
                        if (clickedObjectUserData.clickContext === 'TRIP_ORIGIN' && typeof componentOptionsForClickedObject.onOriginDiskClick === 'function') {
                            (componentOptionsForClickedObject.onOriginDiskClick as (data: TripData, event: MouseEvent) => void)(clickedObjectUserData.data as TripData, event);
                        } else if (clickedObjectUserData.clickContext === 'TRIP_DESTINATION' && typeof componentOptionsForClickedObject.onDestinationDiskClick === 'function') {
                            (componentOptionsForClickedObject.onDestinationDiskClick as (data: TripData, event: MouseEvent) => void)(clickedObjectUserData.data as TripData, event);
                        } else if (clickedObjectUserData.clickContext === 'LOCATION_MARKER' && typeof componentOptionsForClickedObject.onDiskClick === 'function') {
                            (componentOptionsForClickedObject.onDiskClick as (data: LocationMarkerData, event: MouseEvent) => void)(clickedObjectUserData.data as LocationMarkerData, event);
                        }
                    } catch (e) {
                        console.error("MapVisualizer: Error in custom click handler:", e);
                    }
                }

                // If a popup was just closed by this click, that was its main job for UI interaction.
                // Or, if hover popups are enabled for this object, hover will manage the popup.
                if (didClosePopup || componentOptionsForClickedObject?.showPopupOnHover) {
                    return; 
                }
            }
        } catch (error) {
            console.error("MapVisualizer: Error during pre-click raycasting for hover check:", error);
        }

        // This only runs if an object was hit, no popup was closed by this click, 
        // AND showPopupOnHover is false for the clicked object.
        if (clickedObjectUserData && !didClosePopup) { 
            this.mouse.copy(currentMouse); 

            // Standard click-to-open popup logic (raycast again or use previous results)
            // For safety and clarity, re-evaluate with the main raycaster if not already done
            // or ensure clickedObjectUserData is sufficient.
            // Assuming clickedObjectUserData is from a reliable intersection check for the current click:

            if (clickedObjectUserData.clickContext && clickedObjectUserData.data && clickedObjectUserData.worldPosition) {
                const activeVis = this.activeVisualizations.get(clickedObjectUserData.componentId);
                if (!activeVis) {
                    console.warn(`Clicked object for popup belongs to a no longer active visualization ID: ${clickedObjectUserData.componentId}`);
                    return;
                }
                // Ensure componentOptions are fresh from the active visualization for the popup
                clickedObjectUserData.componentOptions = activeVis.config.options;

                console.log(`Clicked ${clickedObjectUserData.clickContext} (click-to-open popup):`, clickedObjectUserData.data);
                this.activePopupTarget = clickedObjectUserData;
                this.isPopupOpenedByHover = false; 
                this._populatePopupContent();
                this._updatePopupPosition();
            } else {
                console.warn("Clicked object missing expected userData for popup:", clickedObjectUserData);
            }
        } else if (!clickedObjectUserData) {
            // Clicked on empty space, do nothing further for popups
        }
    }

    // --- NEW: Mouse Move Handler for Hover Popups ---
    private _onDocumentMouseMove(event: MouseEvent): void {
        if (!this.map || !this.camera || !this.renderer || this.allClickableObjects.length === 0) return;

        const rect = this.map.getCanvas().getBoundingClientRect();
        this.mouse.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
        this.mouse.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;

        try {
            const matrixInverse = this.lastProjectionMatrix.clone().invert();
            const nearPoint = new THREE.Vector3(this.mouse.x, this.mouse.y, -1).applyMatrix4(matrixInverse);
            const farPoint = new THREE.Vector3(this.mouse.x, this.mouse.y, 1).applyMatrix4(matrixInverse);
            const direction = farPoint.clone().sub(nearPoint).normalize();
            this.raycaster.set(nearPoint, direction);

            const intersects = this.raycaster.intersectObjects(this.allClickableObjects, false); // false for non-recursive

            let newHoverTargetProcessed = false;

            if (intersects.length > 0) {
                const firstIntersect = intersects[0].object as THREE.Mesh;
                const userData = firstIntersect.userData as ClickableDiskUserData;
                const componentOptions = this._getComponentOptions(userData?.componentId);

                // --- NEW: Handle Hover Opacity Effect ---
                if (componentOptions?.showPopupOnHover && userData?.associatedFillMesh && userData.associatedFillMesh.material instanceof THREE.MeshBasicMaterial) {
                    const fillMeshToHighlight = userData.associatedFillMesh;
                    if (!this.hoveredObjectOpacityState || this.hoveredObjectOpacityState.mesh !== fillMeshToHighlight) {
                        // If a different object was previously hovered, revert its opacity
                        this._clearHoverOpacityEffect(false); // false: don't clear current if it's the same
                        
                        // Store new hover state and apply opacity change
                        this.hoveredObjectOpacityState = {
                            mesh: fillMeshToHighlight,
                            originalOpacity: (fillMeshToHighlight.material as THREE.MeshBasicMaterial).opacity
                        };
                        (fillMeshToHighlight.material as THREE.MeshBasicMaterial).opacity = Math.min(1, this.hoveredObjectOpacityState.originalOpacity + 0.2);
                        if(this.renderer) this.renderer.domElement.style.cursor = 'pointer';
                    }
                } else {
                    // Current intersection is not eligible for hover opacity (or no associatedFillMesh)
                    this._clearHoverOpacityEffect();
                }
                // --- END NEW: Handle Hover Opacity Effect ---

                if (componentOptions?.showPopupOnHover && userData && userData.clickContext && userData.data && userData.worldPosition) {
                    if (this.activePopupTarget !== userData) {
                        const activeVis = this.activeVisualizations.get(userData.componentId);
                        if (!activeVis) {
                            this._tryClearHoverPopup();
                            return;
                        }
                        userData.componentOptions = activeVis.config.options; 

                        this.activePopupTarget = userData;
                        this.isPopupOpenedByHover = true;
                        this._populatePopupContent();
                        this._updatePopupPosition();
                    }
                    newHoverTargetProcessed = true; // Flag that we processed a hover target
                } else {
                    // Hovering over something not configured for hover-popup, or a non-clickable part
                    this._tryClearHoverPopup(); 
                }
            } else {
                // No intersection
                this._tryClearHoverPopup();
                this._clearHoverOpacityEffect(); 
            }

            // If no new hover target was processed (e.g., mouse moved off or to non-interactive area)
            if (!newHoverTargetProcessed) {
                this._tryClearHoverPopup();
                this._clearHoverOpacityEffect();
            }

        } catch (error) {
            this._tryClearHoverPopup(); 
            this._clearHoverOpacityEffect(); 
        }
    }

    // --- NEW: Mouse Leave Handler for Hover Popups ---
    private _onDocumentMouseLeave(): void {
        this._tryClearHoverPopup();
        this._clearHoverOpacityEffect(true); // true: force clear everything
        if(this.renderer) this.renderer.domElement.style.cursor = 'default';
    }

    // --- NEW: Helper to get component options ---
    private _getComponentOptions(componentId?: string): any | undefined {
        if (!componentId) return undefined;
        const activeVis = this.activeVisualizations.get(componentId);
        return activeVis?.config?.options;
    }

    // --- NEW: Helper to clear popup if opened by hover ---
    private _tryClearHoverPopup(): void {
        if (this.activePopupTarget && this.isPopupOpenedByHover) {
            this.activePopupTarget = null;
            this.isPopupOpenedByHover = false;
            this._updatePopupPosition();
        }
    }
    // --- END NEW HELPERS ---

    // --- NEW: Helper to clear hover opacity effect ---
    private _clearHoverOpacityEffect(forceClearAll: boolean = true): void {
        if (this.hoveredObjectOpacityState) {
            // Only revert if forceClearAll is true OR if the current mouse isn't over this object anymore
            // (This check needs to be more robust or handled by the main mousemove logic)
            // For now, the logic in mousemove handles not clearing if still hovering the same object.
            // This method is now simpler: if called, it reverts if a state exists.
            try {
                 if (this.hoveredObjectOpacityState.mesh.material instanceof THREE.MeshBasicMaterial) {
                    (this.hoveredObjectOpacityState.mesh.material as THREE.MeshBasicMaterial).opacity = this.hoveredObjectOpacityState.originalOpacity;
                 }
            } catch (e) {
                // Material might have changed or mesh disposed, ignore error
            }
            if(this.renderer) this.renderer.domElement.style.cursor = 'default';
        }
        if (forceClearAll) {
            this.hoveredObjectOpacityState = null;
        }
        // If !forceClearAll, the mousemove loop will set a new hoveredObjectOpacityState if applicable
        // or this one will be cleared if mouse moves to no interactive object.
    }
    // --- END NEW --- 

    private _populatePopupContent(): void { 
        if (!this.popupElement || !this.activePopupTarget) return;
        
        const target = this.activePopupTarget; 
        let content = '';
        const componentOpts = target.componentOptions || {}; // These are TripLinesOptions or LocationMarkerOptions

        // Helper function to format property names (e.g., camelCase to Title Case)
        const formatPropertyName = (key: string): string => {
            const result = key.replace(/([A-Z])/g, " $1");
            return result.charAt(0).toUpperCase() + result.slice(1);
        };

        switch (target.clickContext) {
            case 'LOCATION_MARKER':
                const locData = target.data as LocationMarkerData;
                const locOpts = componentOpts as LocationMarkerOptions;
                // Default title/header
                content = `<b>${locData.name || 'Location'}</b>`;

                if (locOpts.popupContent && typeof locOpts.popupContent === 'function') {
                    try { content = locOpts.popupContent(locData); } catch (e) { console.error("Error in custom popupContent for LocationMarker:", e); }
                } else if (locOpts.popupDisplayProperties && locOpts.popupDisplayProperties.length > 0) {
                    locOpts.popupDisplayProperties.forEach(key => {
                        if (Object.prototype.hasOwnProperty.call(locData, key)) {
                            content += `<br>${formatPropertyName(key)}: ${(locData as any)[key]}`;
                        } else if (locData.properties && Object.prototype.hasOwnProperty.call(locData.properties, key)) {
                            // Check in nested 'properties' object as well for LocationMarkerData
                            content += `<br>${formatPropertyName(key)}: ${locData.properties[key]}`;
                        }
                    });
                } else {
                    // Fallback to default basic info if no custom function or properties list
                    content += `<br>Lat: ${locData.coordinates.lat.toFixed(4)}, Lng: ${locData.coordinates.lng.toFixed(4)}`;
                    if (locData.id !== undefined) content += `<br>ID: ${locData.id}`;
                }
                break;
            case 'TRIP_ORIGIN':
                const originTripData = target.data as TripData;
                const tripOptsOrigin = componentOpts as TripLinesOptions;
                content = `<b>Origin: ${originTripData.originName || 'N/A'}</b>`;

                if (tripOptsOrigin.popupDisplayProperties && tripOptsOrigin.popupDisplayProperties.length > 0) {
                    tripOptsOrigin.popupDisplayProperties.forEach(key => {
                        if (Object.prototype.hasOwnProperty.call(originTripData, key)) {
                            content += `<br>${formatPropertyName(key)}: ${(originTripData as any)[key]}`;
                        }
                    });
                } else {
                    content += `<br>Trip ID: ${originTripData.id}`;
                }
                // Add LngLat for origin if no custom properties
                if (!(tripOptsOrigin.popupDisplayProperties && tripOptsOrigin.popupDisplayProperties.length > 0)){
                    content += `<br>Lat: ${originTripData.origin.lat.toFixed(4)}, Lng: ${originTripData.origin.lng.toFixed(4)}`;
                }
                break;
            case 'TRIP_DESTINATION':
                const destTripData = target.data as TripData;
                const tripOptsDest = componentOpts as TripLinesOptions;
                content = `<b>Destination: ${destTripData.destinationName || 'N/A'}</b>`;

                if (tripOptsDest.popupDisplayProperties && tripOptsDest.popupDisplayProperties.length > 0) {
                    tripOptsDest.popupDisplayProperties.forEach(key => {
                        if (Object.prototype.hasOwnProperty.call(destTripData, key)) {
                            content += `<br>${formatPropertyName(key)}: ${(destTripData as any)[key]}`;
                        }
                    });
                } else {
                    content += `<br>Trip ID: ${destTripData.id}`;
                }
                // Add LngLat for destination if no custom properties
                if (!(tripOptsDest.popupDisplayProperties && tripOptsDest.popupDisplayProperties.length > 0)){
                    content += `<br>Lat: ${destTripData.destination.lat.toFixed(4)}, Lng: ${destTripData.destination.lng.toFixed(4)}`;
                }
                break;
            case 'POLYGON_AREA':
                const polygonData = target.data as PolygonData;
                const polygonOpts = componentOpts as PolygonAreasOptions;
                content = `<b>${polygonData.name || 'Polygon Area'}</b>`;

                if (polygonOpts.popupContent && typeof polygonOpts.popupContent === 'function') {
                    try { content = polygonOpts.popupContent(polygonData); } catch (e) { console.error("Error in custom popupContent for PolygonArea:", e); }
                } else if (polygonOpts.popupDisplayProperties && polygonOpts.popupDisplayProperties.length > 0) {
                    polygonOpts.popupDisplayProperties.forEach(key => {
                        if (Object.prototype.hasOwnProperty.call(polygonData, key)) {
                            content += `<br>${formatPropertyName(key)}: ${(polygonData as any)[key]}`;
                        } else if (polygonData.properties && Object.prototype.hasOwnProperty.call(polygonData.properties, key)) {
                            // Check in nested 'properties' object as well
                            content += `<br>${formatPropertyName(key)}: ${polygonData.properties[key]}`;
                        }
                    });
                } else {
                    // Fallback to default basic info if no custom function or properties list
                    content += `<br>Value: ${polygonData.value.toFixed(3)}`;
                    if (polygonData.id !== undefined) content += `<br>ID: ${polygonData.id}`;
                }
                break;
            default:
                content = '<span>Unknown click target.</span>';
                break;
        }
        this.popupElement.innerHTML = content;
    }

    private _updatePopupPosition(): void {
        if (!this.popupElement) return;
        if (this.activePopupTarget && this.camera && this.windowSize) {
            const screenPos = this.activePopupTarget.worldPosition.clone().project(this.camera);
            const x = (screenPos.x * 0.5 + 0.5) * this.windowSize.width;
            const y = (-screenPos.y * 0.5 + 0.5) * this.windowSize.height;

            // Check if the popup would be off-screen or behind camera before making it visible
            const popupRect = this.popupElement.getBoundingClientRect(); // Get current popup size for better check
            if (screenPos.z > 1 || 
                x < -popupRect.width - 20 || x > this.windowSize.width + 20 || 
                y < -popupRect.height - 20 || y > this.windowSize.height + 20) {
                this.popupElement.style.visibility = 'hidden';
            } else {
                this.popupElement.style.left = `${x + 10}px`; 
                this.popupElement.style.top = `${y + 10}px`;
                this.popupElement.style.visibility = 'visible';
            }
        } else {
            this.popupElement.style.visibility = 'hidden';
        }
    }
    // --- End Click and Popup Methods ---

    // --- NEW View Switching Methods ---
    /**
     * Switches the map view to show the entire world
     * @param animationDuration Duration of the zoom animation in milliseconds (default: 2000)
     */
    public switchToWorldMapView(animationDuration: number = 2000): void {
        if (!this.map) {
            console.warn("MapVisualizer: Map not initialized. Cannot switch to world map view.");
            return;
        }

        console.log("MapVisualizer: Switching to world map view...");
        
        // World bounds: roughly the entire globe
        const worldBounds: [[number, number], [number, number]] = [
            [-180, -85], // Southwest corner (longitude, latitude)
            [180, 85]    // Northeast corner (longitude, latitude)
        ];

        this.map.fitBounds(worldBounds, {
            padding: 20,
            duration: animationDuration,
            pitch: 0,    // Flat view for world map
            bearing: 0   // North up
        });
    }

    /**
     * Switches the map view back to the default starting location and settings
     * @param animationDuration Duration of the zoom animation in milliseconds (default: 2000)
     */
    public switchToDefaultView(animationDuration: number = 2000): void {
        if (!this.map) {
            console.warn("MapVisualizer: Map not initialized. Cannot switch to default view.");
            return;
        }

        console.log("MapVisualizer: Switching to default starting view...");

        // Use the initial map options that were set during initialization
        this.map.flyTo({
            center: [this.initialMapOptions.center.lng, this.initialMapOptions.center.lat],
            zoom: this.initialMapOptions.zoom,
            pitch: this.initialMapOptions.pitch,
            bearing: this.initialMapOptions.bearing,
            duration: animationDuration
        });
    }

    /**
     * Switches to a custom view with specified parameters
     * @param center Center coordinates {lng, lat}
     * @param zoom Zoom level
     * @param pitch Pitch angle (0-60)
     * @param bearing Bearing angle (0-360)
     * @param animationDuration Duration of the animation in milliseconds (default: 2000)
     */
    public switchToCustomView(
        center: { lng: number; lat: number },
        zoom: number,
        pitch: number = 45,
        bearing: number = 0,
        animationDuration: number = 2000
    ): void {
        if (!this.map) {
            console.warn("MapVisualizer: Map not initialized. Cannot switch to custom view.");
            return;
        }

        console.log(`MapVisualizer: Switching to custom view at ${center.lng}, ${center.lat}...`);

        this.map.flyTo({
            center: [center.lng, center.lat],
            zoom: zoom,
            pitch: pitch,
            bearing: bearing,
            duration: animationDuration
        });
    }

    /**
     * Switches the map view to focus on a specific country
     * @param country The country to focus on (from Country enum)
     * @param animationDuration Duration of the zoom animation in milliseconds (default: 2000)
     * @param useCustomSettings Whether to use the country's custom pitch/bearing settings (default: true)
     */
    public switchToCountryView(
        country: Country,
        animationDuration: number = 2000,
        useCustomSettings: boolean = true
    ): void {
        if (!this.map) {
            console.warn("MapVisualizer: Map not initialized. Cannot switch to country view.");
            return;
        }

        const countryConfig = getCountryView(country);
        if (!countryConfig) {
            console.error(`MapVisualizer: No configuration found for country: ${country}`);
            return;
        }

        console.log(`MapVisualizer: Switching to ${countryConfig.name} view...`);

        // Use bounds if available for better framing, otherwise use center/zoom
        if (countryConfig.bounds) {
            this.map.fitBounds(countryConfig.bounds, {
                padding: 50,
                duration: animationDuration,
                pitch: useCustomSettings ? (countryConfig.pitch || 0) : 0,
                bearing: useCustomSettings ? (countryConfig.bearing || 0) : 0
            });
        } else {
            this.map.flyTo({
                center: [countryConfig.center.lng, countryConfig.center.lat],
                zoom: countryConfig.zoom,
                pitch: useCustomSettings ? (countryConfig.pitch || 0) : 0,
                bearing: useCustomSettings ? (countryConfig.bearing || 0) : 0,
                duration: animationDuration
            });
        }
    }
    // --- END View Switching Methods ---

    // --- NEW WebSocket Methods ---
    private _connectWebSocket(): void {
        if (this.webSocket && this.webSocket.readyState === WebSocket.OPEN) {
            console.log('MapVisualizer: WebSocket already connected.');
            return;
        }

        this.webSocket = new WebSocket(WEB_SOCKET_URL);
        console.log(`MapVisualizer: Connecting to WebSocket at ${WEB_SOCKET_URL}...`);

        this.webSocket.onopen = () => {
            console.log('MapVisualizer: WebSocket connection established.');
            // Optionally, send a message to server indicating client is ready
            // this.webSocket?.send(JSON.stringify({ type: 'client_ready' }));
            // Server should ideally send initial state.
            // For now, we won't process local sampleTrips here; live updates will manage data.
        };

        this.webSocket.onmessage = (event) => {
            try {
                const rawMessage = event.data;
                if (typeof rawMessage !== 'string') {
                    console.warn('MapVisualizer: Received non-string WebSocket message.', rawMessage);
                    return;
                }
                const parsedMessage: unknown = JSON.parse(rawMessage);

                if (
                    typeof parsedMessage !== 'object' ||
                    parsedMessage === null ||
                    !('action' in parsedMessage) ||
                    !('payload' in parsedMessage) ||
                    typeof (parsedMessage as { action: unknown }).action !== 'string'
                ) {
                    console.warn('MapVisualizer: WebSocket message is not a valid object or has missing/invalid action/payload.', parsedMessage);
                    return;
                }
                
                const msgAction = (parsedMessage as { action: string }).action;
                const msgPayload = (parsedMessage as { payload: any }).payload;

                console.log(`MapVisualizer: WebSocket message received: Action: ${msgAction}`, msgPayload);

                switch (msgAction) {
                    case 'add':
                    case 'update':
                        if (typeof msgPayload !== 'object' || msgPayload === null) {
                            console.warn('MapVisualizer: Invalid trip payload for add/update - not an object.', msgPayload);
                            return;
                        }
                        
                        // Assume msgPayload has at least id, origin, destination
                        const id = msgPayload.id as string | number;
                        const origin = msgPayload.origin as LngLat;
                        const destination = msgPayload.destination as LngLat;

                        if (id === undefined || !origin || !destination) {
                             console.warn('MapVisualizer: Invalid trip payload for add/update - missing essential fields.', msgPayload);
                             return;
                        }
                        
                        if (this.activeVisualizations.has(String(id))) {
                             this.removeVisualization(String(id));
                        }
                        
                        // Extract optional properties for TripLinesOptions
                        const options: TripLinesOptions = {
                            lineColor: msgPayload.lineColor,
                            lineThickness: msgPayload.lineThickness,
                            animatedParticle: msgPayload.animate, // 'animate' from old Trip type
                            particleColor: msgPayload.particleColor,
                            particleThickness: msgPayload.particleThickness,
                            animationSpeed: msgPayload.animationSpeed,
                        };

                        const visualComponent: TripLinesVisualComponent = {
                            id: String(id),
                            type: VisualComponentType.TRIP_LINES,
                            data: [{
                                id: id, 
                                origin: origin,
                                destination: destination,
                                originName: msgPayload.originName,
                                destinationName: msgPayload.destinationName,
                                animatedParticle: msgPayload.animate,
                                particleColor: msgPayload.particleColor,
                                particleThickness: msgPayload.particleThickness,
                                animationSpeed: msgPayload.animationSpeed,
                            }],
                            options: options
                        };
                        this.addVisualization(visualComponent);
                        break;

                    case 'delete':
                        if (typeof msgPayload !== 'object' || msgPayload === null) {
                            console.warn('MapVisualizer: Invalid payload for delete action - not an object.', msgPayload);
                            return;
                        }
                        const deleteId = (msgPayload as { id?: string | number }).id;
                        if (deleteId === undefined) {
                            console.warn('MapVisualizer: Invalid payload for delete action - missing id.', msgPayload);
                            return;
                        }
                        this.removeVisualization(String(deleteId));
                        break;

                    case 'clear_all':
                        this.clearAllVisualizations();
                        break;

                    default:
                        console.warn(`MapVisualizer: Unknown WebSocket action: ${msgAction}`);
                }
            } catch (error) {
                console.error('MapVisualizer: Error processing WebSocket message:', error);
            }
        };

        this.webSocket.onerror = (error) => {
            console.error('MapVisualizer: WebSocket error:', error);
        };

        this.webSocket.onclose = (event) => {
            console.log('MapVisualizer: WebSocket connection closed.', event.reason);
            this.webSocket = null;
            // Optional: Implement reconnection logic
            // For robust reconnection, use a backoff strategy
            // setTimeout(() => this._connectWebSocket(), 5000); // Simple reconnect attempt
        };
    }

    private _disconnectWebSocket(): void {
        if (this.webSocket) {
            console.log('MapVisualizer: Disconnecting WebSocket.');
            this.webSocket.close();
            this.webSocket = null;
        }
    }
    // --- END NEW WebSocket Methods ---

    // --- NEW Helper Method for Creating Disks ---
    private _createDiskVisualization(options: DiskCreationOptions): {
        fillMesh: THREE.Mesh;
        outlineMesh?: THREE.Object3D;
        clickablePlateMesh?: THREE.Mesh;
        innerDiscMesh?: THREE.Mesh;
    } {
        if (!this.scene) throw new Error("Scene not initialized in _createDiskVisualization");

        const createdElements: { 
            fillMesh: THREE.Mesh;
            outlineMesh?: THREE.Object3D;
            clickablePlateMesh?: THREE.Mesh;
            innerDiscMesh?: THREE.Mesh;
        } = {} as any; 

        const zOffset = options.baseZOffset !== undefined ? options.baseZOffset : 1;
        const diskSegments = 32;
        const height = options.height !== undefined ? options.height : 0;

        // Main fill
        let fillGeometry: THREE.BufferGeometry;
        if (height > 0) {
            fillGeometry = new THREE.CylinderGeometry(options.radius, options.radius, height, diskSegments);
        } else {
            fillGeometry = new THREE.CircleGeometry(options.radius, diskSegments);
        }
        const fillMaterial = new THREE.MeshBasicMaterial({
            color: options.fillColor,
            side: THREE.DoubleSide,
            opacity: options.fillOpacity,
            transparent: options.fillOpacity < 1.0,
        });
        const fillMesh = new THREE.Mesh(fillGeometry, fillMaterial);
        if (height > 0) {
            fillMesh.position.set(options.worldPosition.x, options.worldPosition.y, options.worldPosition.z + zOffset + height / 2);
            fillMesh.rotation.x = Math.PI / 2;
        } else {
            fillMesh.position.set(options.worldPosition.x, options.worldPosition.y, options.worldPosition.z + zOffset);
        }
        this.scene.add(fillMesh);
        createdElements.fillMesh = fillMesh;

        // Outline (top only for thick discs)
        if (height > 0) {
            const outlineGroup = new THREE.Group();
            const topCirclePoints: number[] = [];
            for (let i = 0; i <= diskSegments; i++) {
                const angle = (i / diskSegments) * Math.PI * 2;
                const x = Math.cos(angle) * options.radius;
                const y = Math.sin(angle) * options.radius;
                topCirclePoints.push(x, y, 0); 
            }
            const topOutlineGeometry = new LineGeometry();
            topOutlineGeometry.setPositions(topCirclePoints);
            const topOutlineMaterial = new LineMaterial({
                color: options.outlineColor.getHex(),
                linewidth: options.outlineThickness,
                resolution: new THREE.Vector2(this.windowSize.width, this.windowSize.height),
                transparent: true,
                opacity: options.fillOpacity,
                dashed: false,
            });
            const topOutline = new Line2(topOutlineGeometry, topOutlineMaterial);
            topOutline.computeLineDistances();
            topOutline.position.set(options.worldPosition.x, options.worldPosition.y, options.worldPosition.z + zOffset + height);
            outlineGroup.add(topOutline);
            this.scene.add(outlineGroup);
            createdElements.outlineMesh = outlineGroup;

            // --- Inner Disc (top face) ---
            const innerDiscRadius = options.innerDiscRadiusFactor !== undefined ? options.radius * options.innerDiscRadiusFactor : options.radius * 0.1;
            const innerDiscColor = options.innerDiscColor || new THREE.Color(0xffffff);
            const innerDiscOpacity = options.innerDiscOpacity !== undefined ? options.innerDiscOpacity : 1.0;
            const innerDiscGeometry = new THREE.CircleGeometry(innerDiscRadius, diskSegments);
            const innerDiscMaterial = new THREE.MeshBasicMaterial({
                color: innerDiscColor,
                side: THREE.DoubleSide,
                opacity: innerDiscOpacity,
                transparent: innerDiscOpacity < 1.0,
                depthWrite: false
            });
            const innerDiscMesh = new THREE.Mesh(innerDiscGeometry, innerDiscMaterial);
            innerDiscMesh.position.set(options.worldPosition.x, options.worldPosition.y, options.worldPosition.z + zOffset + height + 1);
            // No rotation needed
            this.scene.add(innerDiscMesh);
            createdElements.innerDiscMesh = innerDiscMesh;
        } else {
            // Flat disc outline
            const outlinePoints: number[] = [];
            const positions = fillGeometry.attributes.position; 
            for (let i = 0; i < positions.count; i++) {
                outlinePoints.push(positions.getX(i), positions.getY(i), positions.getZ(i));
            }
            if (positions.count > 0) {
                outlinePoints.push(positions.getX(0), positions.getY(0), positions.getZ(0));
            }
            if (outlinePoints.length > 0) {
                const outlineLineGeometry = new LineGeometry();
                outlineLineGeometry.setPositions(outlinePoints);
                const outlineLineMaterial = new LineMaterial({
                    color: options.outlineColor.getHex(),
                    linewidth: options.outlineThickness,
                    resolution: new THREE.Vector2(this.windowSize.width, this.windowSize.height),
                    transparent: true,
                    opacity: options.fillOpacity, 
                    dashed: false,
                });
                const outlineFatLine = new Line2(outlineLineGeometry, outlineLineMaterial);
                outlineFatLine.computeLineDistances();
                outlineFatLine.position.copy(fillMesh.position);
                outlineFatLine.rotation.copy(fillMesh.rotation);
                this.scene.add(outlineFatLine);
                createdElements.outlineMesh = outlineFatLine;
            }
        }

        // Clickable Plate
        if (options.isClickable) {
            const clickPlateRadius = options.radius * options.clickPlateSizeFactor;
            const clickPlateGeometry = new THREE.PlaneGeometry(clickPlateRadius * 2, clickPlateRadius * 2);
            const clickPlateMaterial = new THREE.MeshBasicMaterial({
                transparent: true, opacity: 0, visible: true, side: THREE.DoubleSide,
            });
            const clickablePlateMesh = new THREE.Mesh(clickPlateGeometry, clickPlateMaterial);
            if (height > 0) {
                clickablePlateMesh.position.set(
                    options.worldPosition.x, 
                    options.worldPosition.y, 
                    options.worldPosition.z + zOffset + height + 0.1
                );
            } else {
                clickablePlateMesh.position.copy(fillMesh.position);
                clickablePlateMesh.rotation.copy(fillMesh.rotation);
                clickablePlateMesh.position.z += 0.1;
            }
            clickablePlateMesh.userData = {
                ...options.userDataForClickPlate,
                associatedFillMesh: fillMesh // Store reference to the fill mesh
            };
            this.scene.add(clickablePlateMesh);
            createdElements.clickablePlateMesh = clickablePlateMesh;
        }
        return createdElements;
    }
    // --- END NEW Helper Method ---

    // --- NEW Recursive Disposal Helper ---
    private _disposeObjectTree(object: THREE.Object3D): void {
        if (!object) return;
        // console.log(`Disposing object: ${object.name || object.type} (ID: ${object.uuid})`);

        // Dispose geometry
        if ((object as any).geometry && typeof (object as any).geometry.dispose === 'function') {
            // console.log(`  Disposing geometry for ${object.uuid}`);
            (object as any).geometry.dispose();
        }

        // Dispose material
        if ((object as any).material) {
            if (Array.isArray((object as any).material)) {
                (object as any).material.forEach((material: THREE.Material) => {
                    if (typeof material.dispose === 'function') {
                        // console.log(`  Disposing material ${material.uuid} for ${object.uuid}`);
                        material.dispose();
                    }
                });
            } else if (typeof (object as any).material.dispose === 'function') {
                // console.log(`  Disposing material ${(object as any).material.uuid} for ${object.uuid}`);
                (object as any).material.dispose();
            }
        }

        // Recursively dispose children and then remove them
        if (object.children && object.children.length > 0) {
            // Iterate over a copy of the children array, as removing children modifies the array
            const childrenCopy = [...object.children]; 
            childrenCopy.forEach(child => {
                this._disposeObjectTree(child); // Dispose child first
                object.remove(child);          // Then remove from parent
                // console.log(`  Removed child ${child.uuid} from ${object.uuid}`);
            });
        }
        // console.log(`Finished disposing ${object.uuid}`);
    }
    // --- END Recursive Disposal Helper ---

    // --- NEW: Method to update visualization options --- 
    public updateVisualizationOptions(
        id: string,
        newOptions: Partial<VisualComponent['options']>
    ): void {
        const activeVis = this.activeVisualizations.get(id);
        if (!activeVis) {
            console.warn(`MapVisualizer: No visualization found with ID: '${id}' to update.`);
            return;
        }

        console.log(`MapVisualizer: Updating options for visualization ID: ${id}`, newOptions);

        // Merge new options into the existing configuration's options object
        // Ensure the options are correctly typed after merging.
        const mergedOptions = {
            ...activeVis.config.options,
            ...newOptions
        };

        // Create a new config object with the merged options
        const updatedConfigForReAdding: VisualComponent = {
            ...activeVis.config,
            options: mergedOptions as any // Using 'any' here temporarily to bypass complex union type issues for the assignment
        };

        // Further refinement based on type to satisfy stricter checks for addVisualization
        let finalConfig: VisualComponent;
        switch (activeVis.config.type) {
            case VisualComponentType.TRIP_LINES:
                finalConfig = { 
                    ...updatedConfigForReAdding, 
                    type: VisualComponentType.TRIP_LINES, 
                    options: mergedOptions as TripLinesOptions,
                    data: activeVis.config.data as TripData[] // Explicitly cast data
                };
                break;
            case VisualComponentType.LOCATION_MARKERS:
                finalConfig = { 
                    ...updatedConfigForReAdding, 
                    type: VisualComponentType.LOCATION_MARKERS, 
                    options: mergedOptions as LocationMarkerOptions,
                    data: activeVis.config.data as LocationMarkerData[] // Explicitly cast data
                };
                break;
            case VisualComponentType.POLYGON_AREAS:
                finalConfig = { 
                    ...updatedConfigForReAdding, 
                    type: VisualComponentType.POLYGON_AREAS, 
                    options: mergedOptions as PolygonAreasOptions,
                    data: activeVis.config.data as PolygonData[] // Explicitly cast data
                }; 
                break;
            default:
                // This case should not be reached if all VisualComponentType values are handled above.
                console.error(`MapVisualizer: Encountered an unhandled component type in updateVisualizationOptions. Component ID: ${id}`);
                return;
        }

        this.removeVisualization(id);

        this.addVisualization(finalConfig);

        console.log(`MapVisualizer: Visualization '${id}' updated and re-added.`);
        this.map?.triggerRepaint();
    }
    // --- END NEW --- 
} 