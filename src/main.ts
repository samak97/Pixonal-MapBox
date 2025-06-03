import { MapVisualizer } from './MapVisualizer';
import {
    // LngLat is imported from types.ts, so local declaration is not needed
    VisualComponentType,
    TripLinesVisualComponent,
    InitialMapOptions,
    LocationMarkerVisualComponent,
    PolygonAreasVisualComponent
} from './types';
import { Country } from './countries';
import './style.css'; // Ensure global styles are imported

// Add this at the top of the file (after imports):
const MAPBOX_STYLE = 'mapbox://styles/mapbox/dark-v11'; // Change this line to try different styles

// 1. Define Initial Map Options
const initialMapOptions: InitialMapOptions = {
    mapContainerId: 'map', // Make sure your index.html has a div with this ID
    mapboxAccessToken: 'pk.eyJ1Ijoic2FtYWs5NyIsImEiOiJjbTl2anVmeTQwa2FpMnNzZWV1bXR2MjUzIn0.pEif7DST9_NQscf8Q3LZ5A', // Replace with your token
    center: { lng: -74.006, lat: 40.7128 }, // New York City
    zoom: 10,
    pitch: 45,
    bearing: 0,
    style: MAPBOX_STYLE
};

// 2. Create MapVisualizer Instance
let mapVisualizer: MapVisualizer; // Declare at module level for button access

// 3. Define Sample Trip Data at module level for button access
const sampleTripsWithVariations: TripLinesVisualComponent = {
    id: 'sample-trips-with-variations',
    type: VisualComponentType.TRIP_LINES,
    data: [
        {
            id: 'trip1',
            origin: { lng: -74.006, lat: 40.7128 }, // Downtown NYC
            destination: { lng: -73.985130, lat: 40.758896 }, // Times Square
            originName: 'Downtown',
            destinationName: 'Times Square',
            animatedParticle: true,
            particleColor: 0xffffff,
            particleThickness: 1,
            animationSpeed: 0.0002,
        },
        {
            id: 'trip2',
            origin: { lng: -73.9654, lat: 40.7829 }, // Central Park
            destination: { lng: -73.9969, lat: 40.730610 }, // Greenwich Village
            originName: 'Central Park',
            destinationName: 'Greenwich Village',
            animatedParticle: true,
            particleColor: 0xffffff,
            particleThickness: 1,
            animationSpeed: 0.0002,
        }
    ],
    options: {
        lineColor: 0x2D7D7A, // Green lines
        lineThickness: 4,
        dashed: true, // Make False for Solid lines
        dashSize: 20, // Larger dashes
        gapSize: 10, 
        animatedParticle: true,
        particleColor: 0xffffff, // White particles
        particleThickness: 1,
        animationSpeed: 0.0002,
        drawOriginDisk: true,
        drawDestinationDisk: true,
        diskColor: 0x2D7D7A, // Darker muted teal like in the image
        originDiskColor: 0x2D7D7A, // Same darker teal for origin disks
        destinationDiskColor: 0x2D7D7A, // Same darker teal for destination disks
        diskRadius:500, // Larger radius for a more prominent disc
        diskHeight: 40, // Good height to make it look substantial like in the image
        diskOpacity: 0.5, // Slightly more opaque for better visibility
        diskOutlineColor: 0x1A4B49, // Even darker teal for the outline
        diskOutlineThickness: 3, // Moderate outline thickness
        
        disksClickable: true,
        showPopupOnHover: true,
        onOriginDiskClick: (data, event) => {
            console.log(`ORIGIN disk clicked for trip: ${data.id} (Origin: ${data.originName})`);
            console.log('Origin click - TripData:', data);
            console.log('Origin click - MouseEvent:', event);
            // Example: alert(`Clicked Origin of Trip: ${data.originName || data.id}`);
        },
        onDestinationDiskClick: (data, event) => {
            console.log(`DESTINATION disk clicked for trip: ${data.id} (Destination: ${data.destinationName})`);
            console.log('Destination click - TripData:', data);
            console.log('Destination click - MouseEvent:', event);
            // Example: alert(`Clicked Destination of Trip: ${data.destinationName || data.id}`);
        },
    }
};

// Add dashed line variations with shorter local trips
const dashedTrips: TripLinesVisualComponent = {
    id: 'dashed-trips',
    type: VisualComponentType.TRIP_LINES,
    data: [
        {
            id: 'trip-dashed-1',
            origin: { lng: -74.0059, lat: 40.7589 }, // Near Times Square
            destination: { lng: -73.9441, lat: 40.8176 }, // Near Yankee Stadium
            originName: 'Midtown',
            destinationName: 'Bronx',
            animatedParticle: true,
            particleColor: 0xff9ff3,
            particleThickness: 2,
            animationSpeed: 0.0002,
        },
        {
            id: 'trip-dashed-2',
            origin: { lng: -73.9876, lat: 40.7661 }, // Near Central Park
            destination: { lng: -73.9442, lat: 40.6782 }, // Near Brooklyn
            originName: 'Manhattan',
            destinationName: 'Brooklyn',
            animatedParticle: true,
            particleColor: 0x54a0ff,
            particleThickness: 3,
            animationSpeed: 0.0004,
        }
    ],
    options: {
        // Dashed lines
        lineColor: 0x6c5ce7,
        lineThickness: 3,
        dashed: true, // Enable dashed lines
        dashSize: 5, // Larger dashes
        gapSize: 2, // Smaller gaps
        
        // Shorter cylinders for variety
        drawOriginDisk: true,
        drawDestinationDisk: true,
        diskRadius: 40,
        diskHeight: 2, // Shorter cylinders
        diskColor: 0xa29bfe,
        diskOpacity: 0.7,
        diskOutlineColor: 0x6c5ce7,
        diskOutlineThickness: 1.5,
        disksClickable: true,
        
        animatedParticle: true,
        popupDisplayProperties: ['originName', 'destinationName']
    }
};

// Standalone location markers with different heights - keep these local to NYC area
const locationMarkers: LocationMarkerVisualComponent = {
    id: 'location-markers',
    type: VisualComponentType.LOCATION_MARKERS,
    data: [
        {
            id: 'marker-1',
            coordinates: { lng: -74.0451, lat: 40.7193 }, // Jersey City
            name: 'Jersey City',
            properties: { type: 'Business Hub', importance: 'Medium' }
        },
        {
            id: 'marker-2',
            coordinates: { lng: -73.9496, lat: 40.7622 }, // Roosevelt Island
            name: 'Roosevelt Island',
            properties: { type: 'Recreation', importance: 'Low' }
        },
        {
            id: 'marker-3',
            coordinates: { lng: -73.9680, lat: 40.6602 }, // Prospect Park, Brooklyn
            name: 'Prospect Park',
            properties: { type: 'Park', importance: 'Medium' }
        }
    ],
    options: {
        markerColor: 0x00ff88,
        markerRadius: 200,
        markerHeight: 2, // Tall markers
        markerOpacity: 0.6,
        outlineColor: 0x00cc66,
        outlineThickness: 2,
        clickable: true,
        showPinLine: true,
        pinLineColor: 0xffffff,
        pinLineHeight: 2000, // Much taller line
        pinLineThickness: 1, // Thinner line
        showLabel: true, // Enable label instead of sprite
        labelText: (data) => data.name,
        labelFont: '14px Arial',
        labelBackgroundColor: 'rgba(0, 0, 0, 0.8)',
        labelTextColor: '#ffffff',
        showSprite: false, // Disable sprite since we're showing label
        spriteOutlineShape: 'diamond',
        spriteOutlineColor: 0xff6b6b,
        spriteOutlineThickness: 2,
        popupDisplayProperties: ['name', 'type', 'importance']
    }
};

// Single marker with circle outline sprite
const circleOutlineMarker: LocationMarkerVisualComponent = {
    id: 'circle-outline-marker',
    type: VisualComponentType.LOCATION_MARKERS,
    data: [
        {
            id: 'circle-marker',
            coordinates: { lng: -74.0059, lat: 40.7589 }, // Near Times Square
            name: 'Circle Marker',
            properties: { type: 'Circle Example', importance: 'High' }
        }
    ],
    options: {
        markerColor: 0xff6b6b,
        markerRadius: 200,
        markerHeight: 2,
        markerOpacity: 0.6,
        outlineColor: 0x2D7D7A,
        outlineThickness: 2,
        clickable: true,
        showPinLine: true,
        pinLineColor: 0x2D7D7A,
        pinLineHeight: 2000,
        pinLineThickness: 1,
        showLabel: false,
        showSprite: true,
        spriteUrl: 'https://cdn-icons-png.flaticon.com/32/684/684908.png',
        spriteOutlineShape: 'circle',
        spriteOutlineColor: 0xffffff,
        spriteOutlineThickness: 2,
        popupDisplayProperties: ['name', 'type', 'importance']
    }
};

// Single marker with square outline sprite
const squareOutlineMarker: LocationMarkerVisualComponent = {
    id: 'square-outline-marker',
    type: VisualComponentType.LOCATION_MARKERS,
    data: [
        {
            id: 'square-marker',
            coordinates: { lng: -73.9876, lat: 40.7661 }, // Near Central Park
            name: 'Square Marker',
            properties: { type: 'Square Example', importance: 'Medium' }
        }
    ],
    options: {
        markerColor: 0x5352ed,
        markerRadius: 200,
        markerHeight: 2,
        markerOpacity: 0.6,
        outlineColor: 0x00ff88,
        outlineThickness: 2,
        clickable: true,
        showPinLine: true,
        pinLineColor: 0x00ff88,
        pinLineHeight: 2000,
        pinLineThickness: 1,
        showLabel: false,
        showSprite: true,
        spriteUrl: 'https://cdn-icons-png.flaticon.com/32/684/684908.png',
        spriteOutlineShape: 'diamond',
        spriteOutlineColor: 0xffffff,
        spriteOutlineThickness: 2,
        popupDisplayProperties: ['name', 'type', 'importance']
    }
};

// Small polygon areas test sample - small areas around NYC
const polygonAreas: PolygonAreasVisualComponent = {
    id: 'polygon-areas-test',
    type: VisualComponentType.POLYGON_AREAS,
    data: [
        {
            id: 'area-1',
            name: 'Brooklyn Heights with Courtyard',
            value: 0.95, // HIGH VALUE = TALLEST building (95% of max height)
            geometry: [{
                shape: [
                    -73.9950, 40.6950, // Southwest corner
                    -73.9900, 40.6950, // Southeast corner  
                    -73.9900, 40.7000, // Northeast corner
                    -73.9950, 40.7000, // Northwest corner
                    -73.9950, 40.6950  // FIFTH COORDINATE: Close the polygon (same as first)
                ],
                holes: [
                    // HOLE 1: Central courtyard
                    [
                        -73.9940, 40.6960, // Southwest corner of hole
                        -73.9910, 40.6960, // Southeast corner of hole
                        -73.9910, 40.6990, // Northeast corner of hole  
                        -73.9940, 40.6990, // Northwest corner of hole
                        -73.9940, 40.6960  // Close the hole
                    ],
                    // HOLE 2: Small garden area
                    [
                        -73.9935, 40.6955, // Small rectangular hole
                        -73.9925, 40.6955,
                        -73.9925, 40.6965,
                        -73.9935, 40.6965,
                        -73.9935, 40.6955  // Close the hole
                    ]
                ]
            }],
            properties: { 
                type: 'Residential with Courtyards', 
                density: 'Very High', 
                population: 15000, // METADATA: Only shows in popup, doesn't affect height
                floors: 25 // METADATA: Additional info for popup
            }
        },
        {
            id: 'area-2', 
            name: 'DUMBO District',
            value: 0.6, // MEDIUM VALUE = Medium height (60% of max height)
            geometry: [{
                shape: [
                    -73.9900, 40.6950,
                    -73.9850, 40.6950,
                    -73.9850, 40.7000,
                    -73.9900, 40.7000,
                    -73.9900, 40.6950  // Close polygon
                ],
                holes: [] // No holes - solid building
            }],
            properties: { type: 'Mixed Use', density: 'High', population: 12000, floors: 15 }
        },
        {
            id: 'area-3',
            name: 'Brooklyn Bridge Park',
            value: 0.3, // LOW-MEDIUM VALUE = Shorter building (30% of max height)
            geometry: [{
                shape: [
                    -73.9850, 40.6950,
                    -73.9800, 40.6950,
                    -73.9800, 40.7000,
                    -73.9850, 40.7000,
                    -73.9850, 40.6950  // Close polygon
                ],
                holes: []
            }],
            properties: { type: 'Recreation', density: 'Medium', population: 8000, floors: 8 }
        },
        {
            id: 'area-4',
            name: 'Red Hook',
            value: 0.1, // VERY LOW VALUE = Shortest building (10% of max height)
            geometry: [{
                shape: [
                    -73.9950, 40.6900,
                    -73.9900, 40.6900,
                    -73.9900, 40.6950,
                    -73.9950, 40.6950,
                    -73.9950, 40.6900  // Close polygon
                ],
                holes: []
            }],
            properties: { type: 'Industrial', density: 'Low', population: 4000, floors: 3 }
        }
    ],
    options: {
        baseHeight: 20, // MINIMUM height for all polygons
        heightMultiplier: 400, // MULTIPLIER: value * 400 = additional height
        normalizeValues: true, // Normalize values to 0-1 range
        lowColor: 0x1a4b49, // Dark teal for LOW values
        highColor: 0x2dd4bf, // Bright teal/cyan for HIGH values
        opacity: 0.75,
        
        // Smooth geometry settings
        extrudeDepth: 1,
        bevelEnabled: true,
        bevelSize: 30,
        bevelThickness: 0.02,
        bevelSegments: 8,
        
        // Clean outline
        showOutline: true,
        outlineColor: 0x0f766e,
        outlineThickness: 1.5,
        outlineOpacity: 0.8,
        
        clickable: true,
        popupDisplayProperties: ['name', 'value', 'type', 'density', 'population', 'floors']
    }
};

try {
    mapVisualizer = new MapVisualizer(initialMapOptions);

    // 5. Add the visualization to the map
    // Wait for the map to be fully initialized.
    // A more robust solution would use a promise or event from MapVisualizer.
    // MapVisualizer's _init method logs when the map is loaded and layer added.
    // We can use a small delay, or ideally, MapVisualizer should provide a ready event/promise.
    
    // For now, using a timeout. If MapVisualizer gets an onReady callback/promise, switch to that.
    setTimeout(() => {
        if (mapVisualizer) { 
             mapVisualizer.addVisualization(sampleTripsWithVariations);
             mapVisualizer.addVisualization(dashedTrips);
             mapVisualizer.addVisualization(locationMarkers);
             mapVisualizer.addVisualization(circleOutlineMarker);
             mapVisualizer.addVisualization(squareOutlineMarker);
             mapVisualizer.addVisualization(polygonAreas);
             console.log('Sample trip visualization added via MapVisualizer.');
        }
    }, 2000); // Increased delay slightly to ensure map and layer are ready

    // To make the visualizer accessible in the console for debugging:
    (window as any).mapVisualizer = mapVisualizer;
    console.log("MapVisualizer instance available as `window.mapVisualizer`.");

} catch (error) {
    console.error("Failed to initialize MapVisualizer in main.ts:", error);
    const errorDiv = document.getElementById('error-message');
    if (errorDiv) {
        errorDiv.textContent = 'Failed to initialize map. Check console for details. Ensure Mapbox token is valid and map container ID in index.html matches.';
        errorDiv.style.display = 'block';
    } else {
        // Fallback if the error div isn't in index.html
        alert('Failed to initialize map. Check console for details. Ensure Mapbox token is valid.');
    }
}

// Add some controls for testing
const controlsDiv = document.createElement('div');
controlsDiv.style.position = 'absolute';
controlsDiv.style.top = '10px';
controlsDiv.style.left = '10px';
controlsDiv.style.background = 'rgba(0,0,0,0.8)';
controlsDiv.style.color = 'white';
controlsDiv.style.padding = '10px';
controlsDiv.style.borderRadius = '5px';
controlsDiv.style.fontFamily = 'Arial, sans-serif';
controlsDiv.style.fontSize = '12px';
controlsDiv.style.zIndex = '1000';

controlsDiv.innerHTML = `
    <h3>Map Features Demo</h3>
    <p><strong>Blue lines:</strong> Solid lines with tall cylinders (25 units)</p>
    <p><strong>Purple lines:</strong> Dashed lines with shorter cylinders (15 units)</p>
    <p><strong>Green markers:</strong> Location markers with text labels</p>
    <p><strong>Red marker:</strong> Single marker with circle outline sprite</p>
    <p><strong>Purple marker:</strong> Single marker with square outline sprite</p>
    <p><strong>Polygon areas:</strong> 3D extruded areas with height based on data values</p>
    <p><strong>Click any cylinder/marker/polygon</strong> to see popup info</p>
    <div style="margin: 10px 0; padding: 10px; background: rgba(255,255,255,0.1); border-radius: 3px;">
        <strong>View Controls:</strong><br>
        <button id="clear-all">Clear All</button>
        <button id="reload-demo">Reload Demo</button><br>
        <button id="world-view">World Map View</button>
        <button id="default-view">Default View (NYC)</button><br>
        <strong>Country Views:</strong><br>
        <button id="germany-view">Germany</button>
        <button id="japan-view">Japan</button>
        <button id="saudi-view">Saudi Arabia</button>
        <button id="singapore-view">Singapore</button>
    </div>
`;

document.body.appendChild(controlsDiv);

// Add button functionality
document.getElementById('clear-all')?.addEventListener('click', () => {
    mapVisualizer.clearAllVisualizations();
});

document.getElementById('reload-demo')?.addEventListener('click', () => {
    mapVisualizer.clearAllVisualizations();
    setTimeout(() => {
        mapVisualizer.addVisualization(sampleTripsWithVariations);
        mapVisualizer.addVisualization(dashedTrips);
        mapVisualizer.addVisualization(locationMarkers);
        mapVisualizer.addVisualization(circleOutlineMarker);
        mapVisualizer.addVisualization(squareOutlineMarker);
        mapVisualizer.addVisualization(polygonAreas);
    }, 500);
});

// Add event listeners for view switching buttons
document.getElementById('world-view')?.addEventListener('click', () => {
    console.log('Switching to world map view...');
    mapVisualizer.switchToWorldMapView();
});

document.getElementById('default-view')?.addEventListener('click', () => {
    console.log('Switching to default view...');
    mapVisualizer.switchToDefaultView();
});

// Add event listeners for country switching buttons
document.getElementById('germany-view')?.addEventListener('click', () => {
    console.log('Switching to Germany view...');
    mapVisualizer.switchToCountryView(Country.GERMANY);
});

document.getElementById('japan-view')?.addEventListener('click', () => {
    console.log('Switching to Japan view...');
    mapVisualizer.switchToCountryView(Country.JAPAN);
});

document.getElementById('saudi-view')?.addEventListener('click', () => {
    console.log('Switching to Saudi Arabia view...');
    mapVisualizer.switchToCountryView(Country.SAUDI_ARABIA);
});

document.getElementById('singapore-view')?.addEventListener('click', () => {
    console.log('Switching to Singapore view...');
    mapVisualizer.switchToCountryView(Country.SINGAPORE);
});