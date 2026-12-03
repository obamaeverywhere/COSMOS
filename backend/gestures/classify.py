from dataclasses import dataclass
from enum import Enum
from math import atan2, hypot, isfinite
from typing import Protocol, Sequence


class LandmarkLike(Protocol):
    x: float
    y: float
    z: float


class Gesture(str, Enum):
    OPEN_PALM = "OPEN_PALM"
    CLOSED_FIST = "CLOSED_FIST"
    PINCH = "PINCH"
    NEUTRAL = "NEUTRAL"
    LOW_CONFIDENCE = "LOW_CONFIDENCE"


@dataclass(frozen=True)
class GestureResult:
    gesture: Gesture
    confidence: float
    pinch_ratio: float | None
    extended_fingers: int
    palm_center: tuple[float, float]
    palm_angle: float


def _distance(
    first: LandmarkLike,
    second: LandmarkLike,
    frame_width: int,
    frame_height: int,
) -> float:
    return hypot(
        (first.x - second.x) * frame_width,
        (first.y - second.y) * frame_height,
    )


def classify_hand(
    landmarks: Sequence[LandmarkLike],
    handedness_confidence: float,
    *,
    frame_width: int,
    frame_height: int,
    min_confidence: float = 0.55,
    pinch_on_ratio: float = 0.3,
    pinch_off_ratio: float = 0.42,
    previously_pinching: bool = False,
    finger_extension_ratio: float = 1.15,
) -> GestureResult:
    """Classify a single 21-landmark hand using scale-normalized geometry."""
    if len(landmarks) != 21:
        raise ValueError(f"Expected 21 hand landmarks; got {len(landmarks)}.")
    if frame_width <= 0 or frame_height <= 0:
        raise ValueError("Frame dimensions must be positive.")
    if not all(
        isfinite(value)
        for landmark in landmarks
        for value in (landmark.x, landmark.y, landmark.z)
    ):
        raise ValueError("Hand landmarks must contain finite coordinates.")

    confidence = max(0.0, min(1.0, handedness_confidence))
    wrist = landmarks[0]
    middle_mcp = landmarks[9]
    hand_size = _distance(wrist, middle_mcp, frame_width, frame_height)
    if hand_size <= 1e-6:
        raise ValueError("Hand size is zero; wrist and middle-finger MCP overlap.")

    finger_pairs = ((4, 3), (8, 6), (12, 10), (16, 14), (20, 18))
    finger_extension: list[bool] = []
    for tip_index, joint_index in finger_pairs:
        tip_distance = _distance(
            wrist, landmarks[tip_index], frame_width, frame_height
        )
        joint_distance = _distance(
            wrist, landmarks[joint_index], frame_width, frame_height
        )
        finger_extension.append(
            tip_distance / max(joint_distance, 1e-6) >= finger_extension_ratio
        )
    extended = sum(finger_extension)

    pinch_ratio = (
        _distance(landmarks[4], landmarks[8], frame_width, frame_height)
        / hand_size
    )
    center = landmarks[9]
    palm_angle = atan2(
        (middle_mcp.y - wrist.y) * frame_height,
        (middle_mcp.x - wrist.x) * frame_width,
    )

    if confidence < min_confidence:
        gesture = Gesture.LOW_CONFIDENCE
    elif pinch_ratio <= (pinch_off_ratio if previously_pinching else pinch_on_ratio):
        gesture = Gesture.PINCH
    elif extended == 5:
        gesture = Gesture.OPEN_PALM
    elif not any(finger_extension[1:]):
        gesture = Gesture.CLOSED_FIST
    else:
        gesture = Gesture.NEUTRAL

    return GestureResult(
        gesture=gesture,
        confidence=confidence,
        pinch_ratio=pinch_ratio,
        extended_fingers=extended,
        palm_center=(center.x, center.y),
        palm_angle=palm_angle,
    )
