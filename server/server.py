import asyncio
import websockets
import json
import random
import time
import logging

# Configure logging
logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(levelname)s - %(message)s')

PORT = 8080
CONNECTED_CLIENTS = set()

# Sample initial trips (similar structure to frontend)
INITIAL_TRIPS = [
    {
        "id": 1,
        "origin": {"lng": -74.006, "lat": 40.7128},
        "destination": {"lng": -73.9857, "lat": 40.7484}, # Empire State
        "color": "0x00ffff", "thickness": 2, "animate": True, "particleColor": "0xffffff", "particleThickness": 3
    },
    {
        "id": 2,
        "origin": {"lng": -74.006, "lat": 40.7128},
        "destination": {"lng": -74.0445, "lat": 40.6892}, # Statue of Liberty
        "color": "0xff00ff", "thickness": 2, "animate": True, "particleColor": "0xffffff", "particleThickness": 3
    },
    {
        "id": 3,
        "origin": {"lng": -74.006, "lat": 40.7128},
        "destination": {"lng": -73.9654, "lat": 40.7829}, # Central Park
        "color": "0xffff00", "thickness": 2, "animate": False
    },
]

current_trips = [trip.copy() for trip in INITIAL_TRIPS] # Make a mutable copy
next_trip_id = 4

def get_random_coord_offset(base, offset_range=0.01):
    return base + random.uniform(-offset_range, offset_range)

async def send_periodic_updates():
    """Periodically sends updates to all connected clients."""
    global current_trips
    global next_trip_id

    while True:
        await asyncio.sleep(1) # Send updates every 5 seconds

        if not CONNECTED_CLIENTS:
            continue

        action = random.choice(['update_trip', 'add_trip', 'remove_trip', 'no_change'])
        message_to_send = None

        logging.info(f"Performing action: {action}")

        if action == 'update_trip' and current_trips:
            trip_to_update = random.choice(current_trips)
            # Simulate a change, e.g., change color or destination slightly
            trip_to_update['color'] = int(f"0x{random.randint(0, 0xFFFFFF):06x}", 16)
            trip_to_update['destination']['lng'] = get_random_coord_offset(trip_to_update['destination']['lng'])
            trip_to_update['destination']['lat'] = get_random_coord_offset(trip_to_update['destination']['lat'])
            trip_to_update['thickness'] = random.randint(1, 5)
            if trip_to_update.get('animate'):
                 trip_to_update['particleThickness'] = random.randint(2, 6)
            logging.info(f"Updated trip {trip_to_update['id']}")
            message_to_send = {"trip": trip_to_update} # Send single trip update

        elif action == 'add_trip':
            origin_lng = -74.006 + random.uniform(-0.05, 0.05)
            origin_lat = 40.7128 + random.uniform(-0.05, 0.05)
            dest_lng = origin_lng + random.uniform(-0.05, 0.05)
            dest_lat = origin_lat + random.uniform(-0.05, 0.05)

            new_trip = {
                "id": next_trip_id,
                "origin": {"lng": round(origin_lng, 4), "lat": round(origin_lat, 4)},
                "destination": {"lng": round(dest_lng, 4), "lat": round(dest_lat, 4)},
                "color": int(f"0x{random.randint(0, 0xFFFFFF):06x}", 16),
                "thickness": random.randint(1, 4),
                "animate": random.choice([True, False]),
            }
            if new_trip["animate"]:
                new_trip["particleColor"] = int(f"0x{random.randint(0, 0xFFFFFF):06x}", 16)
                new_trip["particleThickness"] = random.randint(2, 5)

            current_trips.append(new_trip)
            logging.info(f"Added new trip {new_trip['id']}")
            message_to_send = {"trip": new_trip} # Send single trip update for the new trip
            next_trip_id += 1

        elif action == 'remove_trip' and len(current_trips) > 1 : # Keep at least one trip
            trip_to_remove = current_trips.pop(random.randrange(len(current_trips)))
            logging.info(f"Removed trip {trip_to_remove['id']}")
            # To signal removal, the frontend expects the *absence* of this trip in a full update.
            # So, we send the whole list.
            message_to_send = {"trips": current_trips}


        if message_to_send:
            message_json = json.dumps(message_to_send)
            # Create tasks for each client send operation
            tasks = [asyncio.create_task(client.send(message_json)) for client in CONNECTED_CLIENTS]
            # Wait for all sends to complete
            await asyncio.gather(*tasks)
            if action != 'no_change':
                logging.info(f"Sent update to {len(CONNECTED_CLIENTS)} clients: {message_json if len(message_json) < 200 else message_json[:200] + '...'}")
        else:
            logging.info("No change action, or no trips to update/remove.")


async def handler(websocket, path):
    """Handles incoming WebSocket connections."""
    logging.info(f"Client connected from {websocket.remote_address}")
    CONNECTED_CLIENTS.add(websocket)
    try:
        # Send the initial list of trips to the new client
        initial_message = {"trips": current_trips}
        await websocket.send(json.dumps(initial_message))
        logging.info(f"Sent initial trips to {websocket.remote_address}")

        # Keep the connection alive, a Ctl-D from remote will make this yield an websockets.exceptions.ConnectionClosedOK
        async for message in websocket:
            logging.info(f"Received message from client (should not happen in this demo): {message}")
            # This server is push-only, so we don't expect messages
            pass

    except websockets.exceptions.ConnectionClosedOK:
        logging.info(f"Client {websocket.remote_address} disconnected gracefully.")
    except websockets.exceptions.ConnectionClosedError as e:
        logging.error(f"Client {websocket.remote_address} connection closed with error: {e}")
    except Exception as e:
        logging.error(f"Error in handler for {websocket.remote_address}: {e}", exc_info=True)
    finally:
        CONNECTED_CLIENTS.remove(websocket)
        logging.info(f"Client {websocket.remote_address} removed. Total clients: {len(CONNECTED_CLIENTS)}")

async def main():
    """Starts the WebSocket server."""
    logging.info(f"Starting WebSocket server on ws://localhost:{PORT}/tripupdates")
    # The /tripupdates path is what the frontend expects from WEB_SOCKET_URL
    server = await websockets.serve(handler, "localhost", PORT, subprotocols=['tripupdates'])
    logging.info("WebSocket server started.")

    # Start the periodic update task
    asyncio.create_task(send_periodic_updates())

    await server.wait_closed()

if __name__ == "__main__":
    try:
        asyncio.run(main())
    except KeyboardInterrupt:
        logging.info("Server shutting down...") 