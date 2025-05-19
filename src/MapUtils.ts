import { MercatorCoordinate, LngLat } from 'mapbox-gl';
import * as THREE from 'three';

// Interface for the reference point
interface IStartPoint {
    x: number;
    y: number;
    z: number;
    scale: number;
}

export default class MapUtils {
    // Static property to hold the reference point
    public static startPoint: IStartPoint;

    /**
     * Converts LngLat coordinates to Three.js Vector3 relative to the static startPoint.
     * Mimics the logic from the reference project (ITC SteamFusion).
     */
    static getPositionFromWgs(lng: number, lat: number, z: number = 0): THREE.Vector3 {
        if (!this.startPoint) {
            throw new Error("MapUtils.startPoint is not initialized!");
        }
        const objectCoords: MercatorCoordinate = MercatorCoordinate.fromLngLat([lng, lat], 0); // Altitude 0 for mercator calc

        // Difference from startPoint in mercator coordinates
        const dx = objectCoords.x - this.startPoint.x;
        const dy = objectCoords.y - this.startPoint.y;

        // Scale the difference
        const x = dx / this.startPoint.scale;
        const y = dy / this.startPoint.scale;

        // Apply Three.js coordinate system adjustments (invert X? Invert Y? Check reference)
        // Reference: return new Vector2(-x, y); then new Vector3(position.x, position.y, z) where position.x is -((startPoint.x - objectCoords.x)/scale) and position.y is (startPoint.y - objectCoords.y)/scale
        // This means final X for Three.js from ref = (objectCoords.x - startPoint.x) / scale
        // This means final Y for Three.js from ref = -(objectCoords.y - startPoint.y) / scale
        const heightAboveOrigin = z; // Assuming z passed in is meters above the startPoint altitude plane

        // Current 'x' is (objectCoords.x - startPoint.x) / scale
        // Current 'y' is (objectCoords.y - startPoint.y) / scale
        // To match reference:
        // X_ref = x
        // Y_ref = -y
        return new THREE.Vector3(x, -y, heightAboveOrigin);
    }

    /**
     * Initializes the static startPoint.
     * Should be called once after defining initial coordinates.
     */
    static initializeStartPoint(lng: number, lat: number, altitude: number = 0): void {
        const mc = MercatorCoordinate.fromLngLat([lng, lat], altitude);
        this.startPoint = {
            x: mc.x,
            y: mc.y,
            z: mc.z || 0,
            scale: mc.meterInMercatorCoordinateUnits()
        };
        console.log("MapUtils startPoint initialized:", this.startPoint);
    }
} 