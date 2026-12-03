import asyncio
import json
import logging
import threading
import time
from typing import Any

from websockets.asyncio.server import ServerConnection, serve
from websockets.exceptions import ConnectionClosed

from backend.config.config import VisionConfig
from backend.gestures.engine import GestureFrame
from backend.vision.hand_tracker import HandTracker, TrackedFrame


logger = logging.getLogger(__name__)


def build_message(frame: TrackedFrame) -> dict[str, Any]:
    hands = []
    for hand, state, cv_analysis in zip(
        frame.hands,
        frame.gestures,
        frame.motion.hands,
        strict=True,
    ):
        hands.append(
            {
                "handedness": hand.handedness,
                "confidence": state.confidence,
                "gesture": state.gesture.value,
                "raw_gesture": state.raw_gesture.value,
                "pinching": state.pinching,
                "pinch_ratio": state.pinch_ratio,
                "position": {"x": state.palm_center[0], "y": state.palm_center[1]},
                "velocity": {"x": state.velocity[0], "y": state.velocity[1]},
                "palm_angle": state.palm_angle,
                "rotation_velocity": state.rotation_velocity,
                "swipe": state.swipe,
                "extended_fingers": state.extended_fingers,
                "opencv_finger_count": state.opencv_finger_count,
                "finger_count_agrees": state.finger_count_agrees,
                "flow_velocity": {
                    "x": cv_analysis.flow_velocity[0],
                    "y": cv_analysis.flow_velocity[1],
                },
                "landmarks": [
                    {"x": point.x, "y": point.y, "z": point.z}
                    for point in hand.landmarks
                ],
            }
        )

    return {
        "type": "hand_update",
        "version": 1,
        "timestamp_ms": frame.timestamp_ms,
        "sent_at_ms": time.time_ns() // 1_000_000,
        "tracking_fps": frame.tracking_fps,
        "inference_ms": frame.inference_ms,
        "motion": {
            "active": frame.motion.motion_active,
            "ratio": frame.motion.motion_ratio,
        },
        "hands": hands,
        "interaction": _interaction_message(frame.interaction),
    }


def _interaction_message(interaction: GestureFrame) -> dict[str, Any]:
    return {
        "active": interaction.interaction_active,
        "two_hand_distance": interaction.two_hand_distance,
        "two_hand_velocity": interaction.two_hand_velocity,
        "two_hand_gesture": interaction.two_hand_gesture,
        "swipe_events": list(interaction.swipe_events),
    }


class WebSocketServer:
    def __init__(self, config: VisionConfig, tracker: HandTracker) -> None:
        self._config = config
        self._tracker = tracker
        self._connections: set[ServerConnection] = set()
        self._stop_event = threading.Event()
        self._ready_event = threading.Event()
        self._thread = threading.Thread(
            target=self._thread_main,
            name="cosmos-websocket-server",
            daemon=True,
        )
        self._error: Exception | None = None

    @property
    def error(self) -> Exception | None:
        return self._error

    def start(self) -> None:
        self._thread.start()
        if not self._ready_event.wait(timeout=5.0):
            self.stop()
            raise RuntimeError("Timed out while starting the WebSocket server.")
        if self._error is not None:
            raise RuntimeError(f"Could not start WebSocket server: {self._error}") from self._error
        logger.info(
            "Gesture WebSocket listening at ws://%s:%s",
            self._config.websocket_host,
            self._config.websocket_port,
        )

    def stop(self) -> None:
        self._stop_event.set()
        if self._thread.is_alive():
            self._thread.join(timeout=3.0)
            if self._thread.is_alive():
                logger.warning("WebSocket server thread did not stop in time")

    def _thread_main(self) -> None:
        try:
            asyncio.run(self._serve())
        except Exception as error:
            self._error = error
            self._ready_event.set()
            logger.exception("WebSocket server stopped unexpectedly")

    async def _serve(self) -> None:
        try:
            async with serve(
                self._handle_client,
                self._config.websocket_host,
                self._config.websocket_port,
                max_size=64 * 1024,
                max_queue=1,
                ping_interval=20,
                ping_timeout=20,
            ):
                self._ready_event.set()
                await self._broadcast_frames()
        finally:
            self._ready_event.set()

    async def _handle_client(self, connection: ServerConnection) -> None:
        self._connections.add(connection)
        remote = connection.remote_address
        logger.info("Browser connected to gesture stream: %s", remote)
        try:
            await connection.wait_closed()
        finally:
            self._connections.discard(connection)
            logger.info("Browser disconnected from gesture stream: %s", remote)

    async def _broadcast_frames(self) -> None:
        last_frame_id = 0
        while not self._stop_event.is_set():
            if not self._connections:
                await asyncio.sleep(0.05)
                continue
            frame = await asyncio.to_thread(
                self._tracker.frames.wait_for_newer,
                last_frame_id,
                0.1,
            )
            if frame is None:
                continue
            last_frame_id = frame.frame_id
            payload = json.dumps(
                build_message(frame),
                separators=(",", ":"),
                allow_nan=False,
            )
            connections = tuple(self._connections)
            results = await asyncio.gather(
                *(connection.send(payload) for connection in connections),
                return_exceptions=True,
            )
            for connection, result in zip(connections, results, strict=True):
                if isinstance(result, (Exception, ConnectionClosed)):
                    self._connections.discard(connection)
                    logger.warning("Gesture WebSocket client send failed: %s", result)
