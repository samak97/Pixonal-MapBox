// src/MapVisualizer.ts
import mapboxgl, { CustomLayerInterface, MercatorCoordinate } from 'mapbox-gl';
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
    LocationMarkerData,
    TripData,
    TripLinesOptions,
    InternalLocationInfo,
    ActiveVisualization,
    InitialMapOptions,
} from './types';

const DEFAULT_MAP_STYLE = 'mapbox://styles/mapbox/dark-v11';
const WEB_SOCKET_URL = 'ws://localhost:8080/tripupdates'; // Or make this configurable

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
    private activePopupTarget: { componentId: string, layerId: string, data: LocationMarkerData, worldPosition: THREE.Vector3 } | null = null;
    private lastProjectionMatrix = new THREE.Matrix4();
    private allClickableObjects: THREE.Mesh[] = []; // Consolidated list for raycasting
    // --- End Click and Popup Infrastructure ---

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

        console.log("MapVisualizer: Three.js scene initialized within custom layer.");
        // At this point, the library is ready. Visualizations will be added via public methods.
    }

    // Placeholder for custom layer render
    private _onLayerRender(gl: WebGLRenderingContext, matrix: number[]): void {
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
        if (!this.map || !this.camera || !this.renderer) return;

        const canvas = this.map.getCanvas();
        this.windowSize = { width: canvas.clientWidth, height: canvas.clientHeight };

        if (this.camera instanceof THREE.PerspectiveCamera) {
            this.camera.aspect = this.windowSize.width / this.windowSize.height;
            this.camera.updateProjectionMatrix();
        }
        this.renderer.setSize(this.windowSize.width, this.windowSize.height);

        // Update resolution for LineMaterial if used
        this.scene?.traverse((object) => {
            if (object instanceof Line2 && object.material instanceof LineMaterial) {
                object.material.resolution.set(this.windowSize.width, this.windowSize.height);
            }
        });
        // Also update any globally managed animated particles if their materials are separate
        this.animatedParticles.forEach(p => {
            if (p.material instanceof LineMaterial) { // Assuming p.material holds the LineMaterial
                p.material.resolution.set(this.windowSize.width, this.windowSize.height);
            }
        });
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
                createdObjects = this._drawTripLinesLayer(tripLinesComp);
                break;
            case VisualComponentType.LOCATION_MARKERS:
                const locationMarkersComp = visComponent as LocationMarkerVisualComponent;
                const { meshes, clickableMeshes } = this._drawLocationMarkersLayer(locationMarkersComp);
                createdObjects = meshes;
                clickableMeshesForVis = clickableMeshes;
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

    private _drawTripLinesLayer(component: TripLinesVisualComponent): THREE.Object3D[] {
        if (!this.scene) return [];
        console.log(`MapVisualizer: Drawing TRIP_LINES for component ID: ${component.id}`);

        const createdThreeObjects: THREE.Object3D[] = [];
        const trips = component.data;
        const options = component.options || {}; 

        const defaultLineColor = 0x007bff; 
        const defaultLineThickness = 1; 
        const defaultAnimatedParticle = false;
        const defaultParticleColor = 0xffffff;
        const defaultParticleThickness = 2;
        const defaultAnimationSpeed = 0.0001; 
        const particleSegmentLength = 50; 

        trips.forEach(trip => {
            try {
                const start = MapUtils.getPositionFromWgs(trip.origin.lng, trip.origin.lat);
                const end = MapUtils.getPositionFromWgs(trip.destination.lng, trip.destination.lat);
                const distance = start.distanceTo(end);
                if (distance < 1) {
                    // console.warn(`Skipping trip ${trip.id} for component ${component.id} due to zero/very small distance.`);
                    return;
                }
                const mid = new THREE.Vector3().addVectors(start, end).multiplyScalar(0.5);
                const curveHeight = distance * 0.3; 
                const controlPoint = mid.clone();
                controlPoint.z += curveHeight; 
                const curve = new THREE.QuadraticBezierCurve3(start, controlPoint, end);
                const points = curve.getPoints(64);
                if (!points || points.length < 2) {
                    // console.warn(`Skipping trip ${trip.id} for component ${component.id} due to insufficient points from curve.`);
                    return;
                }
                const positions = points.flatMap(p => [p.x, p.y, p.z]);
                const lineGeometry = new LineGeometry();
                lineGeometry.setPositions(positions);
                const lineMaterial = new LineMaterial({
                    color: new THREE.Color(options.lineColor !== undefined ? options.lineColor : defaultLineColor),
                    linewidth: options.lineThickness !== undefined ? options.lineThickness : defaultLineThickness,
                    resolution: new THREE.Vector2(this.windowSize.width, this.windowSize.height),
                    dashed: false,
                    opacity: 0.8, 
                    transparent: true,
                });
                const baseLine = new Line2(lineGeometry, lineMaterial);
                baseLine.computeLineDistances();
                this.scene!.add(baseLine);
                createdThreeObjects.push(baseLine);

                const shouldAnimate = options.animatedParticle !== undefined ? options.animatedParticle : defaultAnimatedParticle;
                if (shouldAnimate) {
                    const particleGeometry = new LineGeometry();
                    const initialParticlePositions = [0, 0, 0, 0, 0, 0];
                    particleGeometry.setPositions(initialParticlePositions);
                    const particleMaterial = new LineMaterial({
                        color: new THREE.Color(options.particleColor !== undefined ? options.particleColor : defaultParticleColor),
                        linewidth: options.particleThickness !== undefined ? options.particleThickness : defaultParticleThickness,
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
                        animationSpeed: options.animationSpeed !== undefined ? options.animationSpeed : defaultAnimationSpeed,
                    });
                }
            } catch (error) {
                console.error(`Error processing trip ${trip.id} for component ${component.id}:`, error);
            }
        });
        // console.log(`MapVisualizer: Finished drawing ${trips.length} trips for component ${component.id}. ${this.animatedParticles.length} total animated particles.`);
        return createdThreeObjects;
    }

    private _drawLocationMarkersLayer(component: LocationMarkerVisualComponent): { meshes: THREE.Object3D[], clickableMeshes: THREE.Mesh[] } {
        if (!this.scene) return { meshes: [], clickableMeshes: [] };
        console.log(`MapVisualizer: Drawing LOCATION_MARKERS for component ID: ${component.id}`);

        const createdSceneObjects: THREE.Object3D[] = [];
        const createdClickableMeshes: THREE.Mesh[] = [];
        const locations = component.data;
        const options = component.options || {};

        // Default options for markers
        const defaultMarkerColor = 0x00ff00; // Green
        const defaultMarkerRadius = 50;     // World units (meters)
        const defaultMarkerOpacity = 0.6;
        const defaultOutlineColor = 0x008800; // Darker green
        const defaultClickable = true;
        const clickPlateSizeFactor = 1.5; // Click plate is 1.5x the visible marker radius
        const diskSegments = 32;

        locations.forEach(locationData => {
            try {
                const worldPosition = MapUtils.getPositionFromWgs(locationData.coordinates.lng, locationData.coordinates.lat);
                const baseZOffset = 1; // Small offset to prevent z-fighting with the map itself

                // Visible Marker Disk
                const markerRadius = options.markerRadius !== undefined ? options.markerRadius : defaultMarkerRadius;
                const fillGeometry = new THREE.CircleGeometry(markerRadius, diskSegments);
                const fillMaterial = new THREE.MeshBasicMaterial({
                    color: new THREE.Color(options.markerColor !== undefined ? options.markerColor : defaultMarkerColor),
                    side: THREE.DoubleSide,
                    opacity: options.markerOpacity !== undefined ? options.markerOpacity : defaultMarkerOpacity,
                    transparent: (options.markerOpacity !== undefined ? options.markerOpacity : defaultMarkerOpacity) < 1.0,
                });
                const fillMesh = new THREE.Mesh(fillGeometry, fillMaterial);
                fillMesh.position.set(worldPosition.x, worldPosition.y, worldPosition.z + baseZOffset);
                // No rotation needed for a flat circle on the map unless specifically billboarded (not default for disks)
                this.scene!.add(fillMesh);
                createdSceneObjects.push(fillMesh);

                // Visible Outline (Optional based on future outlineThickness option)
                // For now, let's assume an outline is desired if outlineColor is provided
                if (options.outlineColor !== undefined || true) { // Simplified: always add outline for now if color is different
                    const edgesGeometry = new THREE.EdgesGeometry(fillGeometry);
                    const outlineMaterial = new THREE.LineBasicMaterial({
                        color: new THREE.Color(options.outlineColor !== undefined ? options.outlineColor : defaultOutlineColor),
                        linewidth: 1, // options.outlineThickness || 1, // LineBasicMaterial thickness isn't reliable in pixels
                        transparent: true,
                        opacity: fillMaterial.opacity, // Match fill opacity or make separate option
                    });
                    const outlineLine = new THREE.LineSegments(edgesGeometry, outlineMaterial);
                    outlineLine.position.copy(fillMesh.position);
                    outlineLine.rotation.copy(fillMesh.rotation);
                    this.scene!.add(outlineLine);
                    createdSceneObjects.push(outlineLine);
                }

                // Clickable Plate (if component or specific marker is clickable)
                const isClickable = options.clickable !== undefined ? options.clickable : defaultClickable;
                if (isClickable) {
                    const clickPlateRadius = markerRadius * clickPlateSizeFactor;
                    const clickPlateGeometry = new THREE.PlaneGeometry(clickPlateRadius * 2, clickPlateRadius * 2); // PlaneGeometry takes width/height
                    const clickPlateMaterial = new THREE.MeshBasicMaterial({
                        transparent: true,
                        opacity: 0, // Invisible
                        visible: true, // Must be true for raycaster
                        side: THREE.DoubleSide,
                    });
                    const clickPlateMesh = new THREE.Mesh(clickPlateGeometry, clickPlateMaterial);
                    // Position slightly in front of the visible disk for reliable raycasting
                    clickPlateMesh.position.set(worldPosition.x, worldPosition.y, worldPosition.z + baseZOffset + 0.1);
                    
                    // Store data for click handler
                    clickPlateMesh.userData = {
                        componentId: component.id, // The ID of the VisualComponent (e.g., 'myLocationLayer')
                        layerId: component.id, // Could be same as componentId, or different if layers are more fine-grained
                        locationData: locationData, // The specific LocationMarkerData object
                        worldPosition: worldPosition.clone(), // Store the precise 3D coordinate for popup positioning
                    };
                    this.scene!.add(clickPlateMesh);
                    createdSceneObjects.push(clickPlateMesh);
                    createdClickableMeshes.push(clickPlateMesh);
                }

            } catch (error) {
                console.error(`Error processing location marker ${locationData.id} for component ${component.id}:`, error);
            }
        });

        console.log(`MapVisualizer: Finished drawing ${locations.length} location markers for component ${component.id}. Added ${createdClickableMeshes.length} clickable objects.`);
        return { meshes: createdSceneObjects, clickableMeshes: createdClickableMeshes };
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
            // Clear from activeVisualizations anyway, but objects might linger if scene is gone
            this.activeVisualizations.delete(id);
            return;
        }

        // Remove 3D objects from the scene
        visToRemove.threeDObjects.forEach(obj => {
            this.scene!.remove(obj); // Scene is checked above
            // If objects have geometry/material, dispose them
            if ((obj as any).geometry) {
                (obj as any).geometry.dispose();
            }
            if ((obj as any).material) {
                if (Array.isArray((obj as any).material)) {
                    (obj as any).material.forEach((m: THREE.Material) => m.dispose());
                } else {
                    (obj as any).material.dispose();
                }
            }
        });

        // Remove from allClickableObjects
        if (visToRemove.clickableObjects && visToRemove.clickableObjects.length > 0) {
            this.allClickableObjects = this.allClickableObjects.filter(co => 
                !visToRemove.clickableObjects!.includes(co)
            );
        }

        // Remove any associated animated particles (this.animatedParticles stores global list)
        // This assumes particle IDs in animatedParticles are prefixed with component ID
        this.animatedParticles = this.animatedParticles.filter(p => !p.id.startsWith(`${id}_`));

        this.activeVisualizations.delete(id);
        console.log(`MapVisualizer: Visualization '${id}' removed. ${this.allClickableObjects.length} total clickable objects, ${this.animatedParticles.length} animated particles remaining.`);

        if (this.map) {
            this.map.triggerRepaint(); // Ensure map redraws after removing elements
        }

        // If the removed visualization had an active popup, clear it
        if (this.activePopupTarget && this.activePopupTarget.layerId === id) {
            this.activePopupTarget = null;
            this._updatePopupPosition(); // Hides it
        }
    }

    public clearAllVisualizations(): void {
        console.log("MapVisualizer: clearAllVisualizations called");
        if (!this.scene) {
            console.warn("MapVisualizer: Scene not available, cannot clear objects properly.");
            this.activeVisualizations.clear();
            this.animatedParticles = [];
            this.allClickableObjects = [];
            return;
        }
        this.activeVisualizations.forEach(vis => {
            vis.threeDObjects.forEach(obj => {
                this.scene!.remove(obj); // Scene is checked
                if ((obj as any).geometry) {
                    (obj as any).geometry.dispose();
                }
                if ((obj as any).material) {
                    if (Array.isArray((obj as any).material)) {
                        (obj as any).material.forEach((m: THREE.Material) => m.dispose());
                    } else {
                        (obj as any).material.dispose();
                    }
                }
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
        this.allClickableObjects = [];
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

    private _onDocumentMouseDown(event: MouseEvent): void {
        if (!this.map || !this.camera || this.allClickableObjects.length === 0) return;

        if (this.activePopupTarget) { // If a popup is already open, click anywhere to close it
            this.activePopupTarget = null;
            this._updatePopupPosition(); // This will hide it
            return;
        }

        const rect = this.map.getCanvas().getBoundingClientRect();
        this.mouse.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
        this.mouse.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;

        try {
            // Use the lastProjectionMatrix stored and updated in _onLayerRender
            const matrixInverse = this.lastProjectionMatrix.clone().invert();
            const nearPoint = new THREE.Vector3(this.mouse.x, this.mouse.y, -1).applyMatrix4(matrixInverse);
            const farPoint = new THREE.Vector3(this.mouse.x, this.mouse.y, 1).applyMatrix4(matrixInverse);
            const direction = farPoint.clone().sub(nearPoint).normalize();
            this.raycaster.set(nearPoint, direction);

            const intersects = this.raycaster.intersectObjects(this.allClickableObjects);

            if (intersects.length > 0) {
                const firstIntersect = intersects[0].object as THREE.Mesh; 
                if (firstIntersect.userData && firstIntersect.userData.locationData && firstIntersect.userData.worldPosition && firstIntersect.userData.componentId && firstIntersect.userData.layerId) {
                    const { componentId, layerId, locationData, worldPosition } = firstIntersect.userData;
                    
                    const activeVis = this.activeVisualizations.get(layerId);
                    if (!activeVis) { // Check if activeVis itself exists
                        console.warn(`No active visualization found for layerId: ${layerId}`);
                        return;
                    }

                    // Use activeVis.type (which is VisualComponentType) for the primary check
                    if (activeVis.type === VisualComponentType.LOCATION_MARKERS) {
                        // Now we can be more certain about the type of activeVis.config
                        const componentConfig = activeVis.config as LocationMarkerVisualComponent;
                        const markerOptions = componentConfig.options;

                        console.log("Clicked clickable object:", locationData);
                        this.activePopupTarget = { componentId, layerId, data: locationData, worldPosition };
                        this._populatePopupContent(this.activePopupTarget, markerOptions);
                        this._updatePopupPosition(); 
                    } else {
                        console.warn(`Clicked object belongs to unhandled component type: ${activeVis.type}`);
                        return;
                    }
                } else {
                    console.warn("Clicked object missing expected userData:", firstIntersect.userData);
                }
            }
        } catch (error) {
            console.error("MapVisualizer: Error during raycasting or click processing:", error);
            this.activePopupTarget = null;
            this._updatePopupPosition(); // Hide popup on error
        }
    }

    private _populatePopupContent(target: { componentId: string, layerId: string, data: LocationMarkerData, worldPosition: THREE.Vector3 }, options?: any ): void {
        if (!this.popupElement || !target) return;
        
        let content = `<b>${target.data.name}</b><br>Lat: ${target.data.coordinates.lat.toFixed(4)}, Lng: ${target.data.coordinates.lng.toFixed(4)}`;
        if (options && typeof options.popupContent === 'function') {
            try {
                content = options.popupContent(target.data);
            } catch (e) {
                console.error("Error in custom popupContent function:", e);
                // Fallback to default content if custom function fails
            }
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
} 