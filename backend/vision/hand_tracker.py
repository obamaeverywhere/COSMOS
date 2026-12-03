import logging
import threading
import time
from dataclasses import dataclass

import cv2
import mediapipe as mp
import numpy as np
from mediapipe.tasks import python
from mediapipe.tasks.python import vision
from mediapipe.tasks.python.vision.hand_landmarker import (
    HandLandmarker,
    HandLandmarkerResult,
)

from backend.config.config import VisionConfig
from backend.gestures.engine import GestureEngine, GestureFrame, HandGestureState
from backend.vision.camera_manager import CameraManager
from backend.vision.latest_value import LatestValue
from backend.vision.motion import MotionAnalysis, OpenCVMotionAnalyzer


logger = logging.getLogger(__name__)


@dataclass(frozen=True)
class Landmark:
    x: float
    y: float
    z: float


@dataclass(frozen=True)
class HandObservation:
    landmarks: tuple[Landmark, ...]
    handedness: str
    confidence: float


@dataclass(frozen=True)
class TrackedFrame:
    frame_id: int
    timestamp_ms: int
    image_bgr: np.ndarray
    hands: tuple[HandObservation, ...]
    gestures: tuple[HandGestureState, ...]
    motion: MotionAnalysis
    interaction: GestureFrame
    tracking_fps: float
    inference_ms: float


class HandTracker:
    def __init__(self, config: VisionConfig, camera: CameraManager) -> None:
        self._config = config
        self._camera = camera
        self._gesture_engine = GestureEngine(config)
        self._motion_analyzer = OpenCVMotionAnalyzer(
            motion_pixel_threshold=config.motion_pixel_threshold,
            motion_ratio_threshold=config.motion_ratio_threshold,
            min_defect_depth_ratio=config.hand_contour_defect_depth_ratio,
        )
        self.frames: LatestValue[TrackedFrame] = LatestValue()
        self._stop_event = threading.Event()
        self._started_event = threading.Event()
        self._thread = threading.Thread(
            target=self._tracking_loop,
            name="cosmos-hand-tracker",
            daemon=True,
        )
        self._error: Exception | None = None

    @property
    def error(self) -> Exception | None:
        return self._error

    def start(self) -> None:
        self._thread.start()
        if not self._started_event.wait(timeout=self._config.startup_timeout_seconds):
            self.stop()
            raise RuntimeError("Timed out while loading the hand tracking model.")
        if self._error is not None:
            self.stop()
            raise RuntimeError(f"Could not start hand tracking: {self._error}") from self._error
        logger.info("MediaPipe Hand Landmarker started")

    def stop(self) -> None:
        self._stop_event.set()
        self.frames.close()
        if self._thread.is_alive():
            self._thread.join(timeout=5.0)
            if self._thread.is_alive():
                logger.warning("Hand tracking thread did not stop in time")

    def _tracking_loop(self) -> None:
        landmarker: HandLandmarker | None = None
        try:
            if not self._config.model_path.is_file():
                raise FileNotFoundError(
                    f"Hand Landmarker model not found: {self._config.model_path}. "
                    "Download the model described in backend/models/README.md."
                )

            options = vision.HandLandmarkerOptions(
                base_options=python.BaseOptions(
                    model_asset_path=str(self._config.model_path)
                ),
                running_mode=vision.RunningMode.VIDEO,
                num_hands=self._config.num_hands,
                min_hand_detection_confidence=self._config.min_hand_detection_confidence,
                min_hand_presence_confidence=self._config.min_hand_presence_confidence,
                min_tracking_confidence=self._config.min_tracking_confidence,
            )
            landmarker = vision.HandLandmarker.create_from_options(options)
            self._started_event.set()
            last_frame_id = 0
            previous_inference_time: float | None = None
            tracking_fps = 0.0

            while not self._stop_event.is_set():
                frame = self._camera.wait_for_frame(last_frame_id)
                if frame is None:
                    if self._camera.error is not None:
                        raise RuntimeError(
                            f"Camera stopped: {self._camera.error}"
                        ) from self._camera.error
                    continue
                last_frame_id = frame.frame_id
                started_at = time.perf_counter()
                rgb_image = cv2.cvtColor(frame.image_bgr, cv2.COLOR_BGR2RGB)
                mp_image = mp.Image(
                    image_format=mp.ImageFormat.SRGB,
                    data=np.ascontiguousarray(rgb_image),
                )
                result = landmarker.detect_for_video(mp_image, frame.timestamp_ms)
                finished_at = time.perf_counter()
                elapsed = finished_at - started_at
                if elapsed > 0:
                    instant_fps = 1.0 / elapsed
                    tracking_fps = (
                        instant_fps
                        if tracking_fps == 0
                        else tracking_fps * 0.85 + instant_fps * 0.15
                    )
                if previous_inference_time is not None:
                    frame_interval = finished_at - previous_inference_time
                    if frame_interval > 0:
                        tracking_fps = min(tracking_fps, 1.0 / frame_interval)
                previous_inference_time = finished_at

                hands = self._observations(result)
                frame_height, frame_width = frame.image_bgr.shape[:2]
                motion = self._motion_analyzer.analyze(
                    frame.image_bgr,
                    hands,
                    timestamp_ms=frame.timestamp_ms,
                )
                interaction = self._gesture_engine.process(
                    hands,
                    timestamp_ms=frame.timestamp_ms,
                    frame_width=frame_width,
                    frame_height=frame_height,
                    opencv_finger_counts=tuple(
                        hand.finger_count for hand in motion.hands
                    ),
                    optical_flow_velocities=tuple(
                        hand.flow_velocity for hand in motion.hands
                    ),
                )
                self.frames.publish(
                    TrackedFrame(
                        frame_id=frame.frame_id,
                        timestamp_ms=frame.timestamp_ms,
                        image_bgr=frame.image_bgr,
                        hands=hands,
                        gestures=interaction.hands,
                        motion=motion,
                        interaction=interaction,
                        tracking_fps=tracking_fps,
                        inference_ms=elapsed * 1000,
                    )
                )
        except Exception as error:
            self._error = error
            logger.exception("Hand tracking failed")
        finally:
            self._started_event.set()
            if landmarker is not None:
                landmarker.close()
            self.frames.close()

    @staticmethod
    def _observations(result: HandLandmarkerResult) -> tuple[HandObservation, ...]:
        observations: list[HandObservation] = []
        for index, normalized_landmarks in enumerate(result.hand_landmarks):
            categories = (
                result.handedness[index]
                if index < len(result.handedness)
                else ()
            )
            category = categories[0] if categories else None
            observations.append(
                HandObservation(
                    landmarks=tuple(
                        Landmark(x=point.x, y=point.y, z=point.z)
                        for point in normalized_landmarks
                    ),
                    handedness=category.category_name if category else "Unknown",
                    confidence=float(category.score) if category else 0.0,
                )
            )
        return tuple(observations)
