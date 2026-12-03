import logging
import threading
import time
from dataclasses import dataclass

import cv2
import numpy as np

from backend.config.config import VisionConfig
from backend.vision.latest_value import LatestValue


logger = logging.getLogger(__name__)


class CameraError(RuntimeError):
    """Raised when the configured camera cannot be started."""


@dataclass(frozen=True)
class CapturedFrame:
    frame_id: int
    timestamp_ms: int
    image_bgr: np.ndarray


class CameraManager:
    def __init__(self, config: VisionConfig) -> None:
        self._config = config
        self._frames: LatestValue[CapturedFrame] = LatestValue()
        self._stop_event = threading.Event()
        self._started_event = threading.Event()
        self._thread = threading.Thread(
            target=self._capture_loop,
            name="cosmos-camera",
            daemon=True,
        )
        self._error: Exception | None = None

    @property
    def error(self) -> Exception | None:
        return self._error

    def start(self) -> None:
        self._thread.start()
        if not self._started_event.wait(timeout=5.0):
            self.stop()
            raise CameraError("Timed out while opening the webcam.")
        if self._error is not None:
            self.stop()
            raise CameraError(str(self._error)) from self._error
        logger.info("Camera capture started on device %s", self._config.camera_index)

    def wait_for_frame(
        self,
        previous_id: int,
        timeout: float = 0.1,
    ) -> CapturedFrame | None:
        return self._frames.wait_for_newer(previous_id, timeout)

    def stop(self) -> None:
        self._stop_event.set()
        self._frames.close()
        if self._thread.is_alive():
            self._thread.join(timeout=3.0)
            if self._thread.is_alive():
                logger.warning("Camera capture thread did not stop in time")

    def _capture_loop(self) -> None:
        capture: cv2.VideoCapture | None = None
        try:
            capture = cv2.VideoCapture(self._config.camera_index)
            if not capture.isOpened():
                raise CameraError(
                    f"Could not open camera {self._config.camera_index}. "
                    "Check that a webcam is connected and not in use."
                )

            capture.set(cv2.CAP_PROP_FRAME_WIDTH, self._config.frame_width)
            capture.set(cv2.CAP_PROP_FRAME_HEIGHT, self._config.frame_height)
            capture.set(cv2.CAP_PROP_FPS, self._config.target_fps)
            clahe = (
                cv2.createCLAHE(
                    clipLimit=self._config.clahe_clip_limit,
                    tileGridSize=self._config.clahe_tile_grid_size,
                )
                if self._config.clahe_enabled
                else None
            )
            self._started_event.set()
            frame_id = 0

            while not self._stop_event.is_set():
                success, image = capture.read()
                if not success or image is None:
                    raise CameraError("Webcam stopped delivering frames.")

                if self._config.mirror_preview:
                    image = cv2.flip(image, 1)
                if (
                    image.shape[1] != self._config.frame_width
                    or image.shape[0] != self._config.frame_height
                ):
                    image = cv2.resize(
                        image,
                        (self._config.frame_width, self._config.frame_height),
                        interpolation=cv2.INTER_AREA,
                    )
                if clahe is not None:
                    lab_image = cv2.cvtColor(image, cv2.COLOR_BGR2LAB)
                    lightness, a_channel, b_channel = cv2.split(lab_image)
                    normalized_lightness = clahe.apply(lightness)
                    image = cv2.cvtColor(
                        cv2.merge((normalized_lightness, a_channel, b_channel)),
                        cv2.COLOR_LAB2BGR,
                    )

                frame_id += 1
                self._frames.publish(
                    CapturedFrame(
                        frame_id=frame_id,
                        timestamp_ms=time.monotonic_ns() // 1_000_000,
                        image_bgr=image,
                    )
                )
        except Exception as error:
            self._error = error
            if not self._started_event.is_set():
                logger.error("Camera startup failed: %s", error)
            else:
                logger.exception("Camera capture failed")
        finally:
            self._started_event.set()
            if capture is not None:
                capture.release()
            self._frames.close()
