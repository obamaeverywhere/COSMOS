import logging

import cv2
import numpy as np

from backend.config.config import DEFAULT_CONFIG
from backend.gestures.engine import HandGestureState
from backend.server.websocket_server import WebSocketServer
from backend.vision.camera_manager import CameraManager, CameraError
from backend.vision.hand_tracker import HandObservation, HandTracker, TrackedFrame
from backend.vision.motion import HandCVAnalysis


logger = logging.getLogger("cosmos")

HAND_CONNECTIONS = (
    (0, 1), (1, 2), (2, 3), (3, 4),
    (0, 5), (5, 6), (6, 7), (7, 8),
    (5, 9), (9, 10), (10, 11), (11, 12),
    (9, 13), (13, 14), (14, 15), (15, 16),
    (13, 17), (0, 17), (17, 18), (18, 19), (19, 20),
)


def draw_hand(
    image: np.ndarray,
    hand: HandObservation,
    gesture: HandGestureState,
    cv_analysis: HandCVAnalysis,
    hand_index: int,
    show_landmarks: bool,
) -> None:
    height, width = image.shape[:2]
    points = [
        (round(landmark.x * width), round(landmark.y * height))
        for landmark in hand.landmarks
    ]
    color = (61, 224, 255) if hand_index == 0 else (246, 92, 139)
    if show_landmarks:
        for start, end in HAND_CONNECTIONS:
            if start < len(points) and end < len(points):
                cv2.line(image, points[start], points[end], color, 2, cv2.LINE_AA)
        for point in points:
            cv2.circle(image, point, 4, (230, 241, 255), -1, cv2.LINE_AA)
            cv2.circle(image, point, 5, color, 1, cv2.LINE_AA)

    if points:
        label = (
            f"{hand.handedness}  {gesture.gesture.value}"
            f" ({gesture.raw_gesture.value})  {gesture.confidence:.2f}"
        )
        cv2.putText(
            image,
            label,
            (points[0][0] + 12, points[0][1] - 12),
            cv2.FONT_HERSHEY_SIMPLEX,
            0.55,
            color,
            2,
            cv2.LINE_AA,
        )
        details = (
            f"pinch {gesture.pinch_ratio:.2f}  "
            f"v {gesture.velocity[0]:+.2f},{gesture.velocity[1]:+.2f}  "
            f"rot {gesture.rotation_velocity:+.2f}"
            if gesture.pinch_ratio is not None
            else f"v {gesture.velocity[0]:+.2f},{gesture.velocity[1]:+.2f}  "
            f"rot {gesture.rotation_velocity:+.2f}"
        )
        cv2.putText(
            image,
            details,
            (points[0][0] + 12, points[0][1] + 10),
            cv2.FONT_HERSHEY_SIMPLEX,
            0.42,
            (230, 241, 255),
            1,
            cv2.LINE_AA,
        )
        cv2.putText(
            image,
            f"OpenCV fingers {cv_analysis.finger_count}"
            f"  {'agree' if gesture.finger_count_agrees else 'check'}",
            (points[0][0] + 12, points[0][1] + 28),
            cv2.FONT_HERSHEY_SIMPLEX,
            0.4,
            (230, 241, 255),
            1,
            cv2.LINE_AA,
        )

    if show_landmarks:
        if cv_analysis.hull:
            cv2.polylines(
                image,
                [np.array(cv_analysis.hull, dtype=np.int32).reshape(-1, 1, 2)],
                True,
                (80, 190, 130),
                2,
                cv2.LINE_AA,
            )
        for start, end, far in cv_analysis.defects:
            cv2.line(image, start, far, (50, 80, 255), 1, cv2.LINE_AA)
            cv2.line(image, end, far, (50, 80, 255), 1, cv2.LINE_AA)
            cv2.circle(image, far, 4, (50, 80, 255), -1, cv2.LINE_AA)
        for start, end in cv_analysis.flow_vectors:
            cv2.arrowedLine(
                image,
                start,
                end,
                (100, 240, 150),
                1,
                cv2.LINE_AA,
                tipLength=0.25,
            )


def annotate_frame(frame: TrackedFrame, show_landmarks: bool) -> np.ndarray:
    image = frame.image_bgr.copy()
    for index, hand in enumerate(frame.hands):
        gesture = frame.gestures[index] if index < len(frame.gestures) else None
        cv_analysis = (
            frame.motion.hands[index]
            if index < len(frame.motion.hands)
            else None
        )
        if gesture is not None and cv_analysis is not None:
            draw_hand(image, hand, gesture, cv_analysis, index, show_landmarks)

    hand_text = f"{len(frame.hands)} hand(s)" if frame.hands else "No hands"
    status_color = (100, 235, 145) if frame.hands else (160, 175, 195)
    cv2.putText(
        image,
        f"TRACKING  {hand_text}",
        (18, 30),
        cv2.FONT_HERSHEY_SIMPLEX,
        0.65,
        status_color,
        2,
        cv2.LINE_AA,
    )
    cv2.putText(
        image,
        f"Vision FPS {frame.tracking_fps:4.1f}   Inference {frame.inference_ms:4.1f} ms",
        (18, 56),
        cv2.FONT_HERSHEY_SIMPLEX,
        0.52,
        (230, 241, 255),
        1,
        cv2.LINE_AA,
    )
    interaction = frame.interaction
    cv2.putText(
        image,
        f"Interaction {'ON' if interaction.interaction_active else 'OFF'}"
        f"   Two hands {interaction.two_hand_gesture}"
        f"   Swipe {', '.join(interaction.swipe_events) or '-'}"
        f"   Motion {'ON' if frame.motion.motion_active else 'OFF'}"
        f" ({frame.motion.motion_ratio:.3f})",
        (18, 82),
        cv2.FONT_HERSHEY_SIMPLEX,
        0.48,
        (190, 204, 222),
        1,
        cv2.LINE_AA,
    )
    if show_landmarks:
        mask_preview = cv2.resize(
            frame.motion.motion_mask,
            (160, 100),
            interpolation=cv2.INTER_NEAREST,
        )
        x = max(0, image.shape[1] - mask_preview.shape[1] - 14)
        y = max(0, image.shape[0] - mask_preview.shape[0] - 42)
        image[y : y + 100, x : x + 160] = cv2.cvtColor(
            mask_preview,
            cv2.COLOR_GRAY2BGR,
        )
        cv2.rectangle(image, (x, y), (x + 159, y + 99), (120, 214, 235), 1)
        cv2.putText(
            image,
            "FRAME DIFFERENCE",
            (x + 4, y - 5),
            cv2.FONT_HERSHEY_SIMPLEX,
            0.35,
            (120, 214, 235),
            1,
            cv2.LINE_AA,
        )
    cv2.putText(
        image,
        "D: landmarks on/off    Q / ESC: quit",
        (18, image.shape[0] - 18),
        cv2.FONT_HERSHEY_SIMPLEX,
        0.48,
        (190, 204, 222),
        1,
        cv2.LINE_AA,
    )
    cv2.putText(
        image,
        f"WebSocket ws://{DEFAULT_CONFIG.websocket_host}:{DEFAULT_CONFIG.websocket_port}",
        (18, image.shape[0] - 39),
        cv2.FONT_HERSHEY_SIMPLEX,
        0.44,
        (120, 214, 235),
        1,
        cv2.LINE_AA,
    )
    return image


def show_error(message: str) -> None:
    image = np.zeros((DEFAULT_CONFIG.frame_height, DEFAULT_CONFIG.frame_width, 3), dtype=np.uint8)
    cv2.putText(
        image,
        "COSMOS VISION ERROR",
        (28, 180),
        cv2.FONT_HERSHEY_SIMPLEX,
        0.75,
        (61, 160, 255),
        2,
        cv2.LINE_AA,
    )
    for line_index, line in enumerate(message.splitlines()[:3]):
        cv2.putText(
            image,
            line[:72],
            (28, 220 + line_index * 26),
            cv2.FONT_HERSHEY_SIMPLEX,
            0.45,
            (230, 241, 255),
            1,
            cv2.LINE_AA,
        )
    cv2.imshow(DEFAULT_CONFIG.window_name, image)
    cv2.waitKey(0)


def run() -> None:
    logging.basicConfig(
        level=logging.INFO,
        format="%(asctime)s %(levelname)s %(name)s: %(message)s",
    )
    camera = CameraManager(DEFAULT_CONFIG)
    tracker: HandTracker | None = None
    websocket_server: WebSocketServer | None = None
    try:
        camera.start()
        tracker = HandTracker(DEFAULT_CONFIG, camera)
        tracker.start()
        websocket_server = WebSocketServer(DEFAULT_CONFIG, tracker)
        websocket_server.start()
        cv2.namedWindow(DEFAULT_CONFIG.window_name, cv2.WINDOW_NORMAL)
        show_landmarks = True
        last_frame_id = 0

        while True:
            frame = tracker.frames.wait_for_newer(last_frame_id, timeout=0.1)
            if frame is not None:
                last_frame_id = frame.frame_id
                cv2.imshow(
                    DEFAULT_CONFIG.window_name,
                    annotate_frame(frame, show_landmarks),
                )
            elif tracker.error is not None:
                raise RuntimeError(f"Tracking stopped: {tracker.error}") from tracker.error

            key = cv2.waitKey(1) & 0xFF
            if key in (ord("q"), 27):
                break
            if key == ord("d"):
                show_landmarks = not show_landmarks
    except (CameraError, RuntimeError, FileNotFoundError) as error:
        logger.error("%s", error)
        try:
            cv2.namedWindow(DEFAULT_CONFIG.window_name, cv2.WINDOW_NORMAL)
            show_error(str(error))
        except cv2.error:
            logger.error("Could not open the OpenCV debug window")
    except KeyboardInterrupt:
        logger.info("Stopping COSMOS vision engine")
    except cv2.error as error:
        logger.error("Could not run the OpenCV debug window: %s", error)
    finally:
        if websocket_server is not None:
            websocket_server.stop()
        if tracker is not None:
            tracker.stop()
        camera.stop()
        cv2.destroyAllWindows()


if __name__ == "__main__":
    run()
