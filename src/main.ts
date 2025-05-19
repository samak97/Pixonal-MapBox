import { MapVisualizer } from './MapVisualizer';
import {
    // LngLat is imported from types.ts, so local declaration is not needed
    VisualComponentType,
    TripData,
    TripLinesVisualComponent,
    InitialMapOptions,
    LngLat // Ensure LngLat is imported if not already
} from './types';
import './style.css'; // Ensure global styles are imported

// 1. Define Initial Map Options
const initialMapOptions: InitialMapOptions = {
    mapContainerId: 'map', // Make sure your index.html has a div with this ID
    mapboxAccessToken: 'pk.eyJ1Ijoic2FtYWs5NyIsImEiOiJjbTl2anVmeTQwa2FpMnNzZWV1bXR2MjUzIn0.pEif7DST9_NQscf8Q3LZ5A', // !!! REPLACE WITH YOUR TOKEN !!!
    center: { lng: -74.006, lat: 40.7128 }, // New York City
    zoom: 12,
    pitch: 45,
    bearing: 0,
    style: 'mapbox://styles/mapbox/dark-v11'
};

// 2. Create MapVisualizer Instance
try {
    const mapVisualizer = new MapVisualizer(initialMapOptions);

    // 3. Define Sample Trip Data
    const sampleTrips: TripData[] = [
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
        },
    ];

    // 4. Create a TripLines Visual Component Configuration
    const tripLinesComponent: TripLinesVisualComponent = {
        id: 'nyc-trips',
        type: VisualComponentType.TRIP_LINES,
        data: sampleTrips,
        options: {
            lineColor: 0x00ff00, // Green lines
            lineThickness: 2,
            animatedParticle: true,
            particleColor: 0xffffff, // White particles
            particleThickness: 1,
            animationSpeed: 0.0002,
            drawOriginDisk: true,
            drawDestinationDisk: true,
            diskColor: 0x00ff00, // Green disks
            originDiskColor: 0xffffff, // Green origin disks
            destinationDiskColor: 0xffffff, // Green destination disks
            diskRadius: 50,
            diskOpacity: 0.7,
            diskOutlineColor: 0x00ff00,
            diskOutlineThickness: 5,
            disksClickable: true,
            popupDisplayProperties: ['originName', 'destinationName'],
            //clickPlateSizeFactor: 1.5,
        }
    };

    // 5. Add the visualization to the map
    // Wait for the map to be fully initialized.
    // A more robust solution would use a promise or event from MapVisualizer.
    // MapVisualizer's _init method logs when the map is loaded and layer added.
    // We can use a small delay, or ideally, MapVisualizer should provide a ready event/promise.
    
    // For now, using a timeout. If MapVisualizer gets an onReady callback/promise, switch to that.
    setTimeout(() => {
        if (mapVisualizer) { 
             mapVisualizer.addVisualization(tripLinesComponent);
             console.log('Sample trip visualization added via MapVisualizer.');
        }
    }, 2500); // Increased delay slightly to ensure map and layer are ready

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