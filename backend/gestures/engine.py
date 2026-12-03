from collections import deque
from dataclasses import dataclass, field
from math import hypot, pi
from typing import Protocol, Sequence

from backend.config.config import VisionConfig
from backend.gestures.classify import Gesture, LandmarkLike, classify_hand


class HandInput(Protocol):
    landmarks: Sequence[LandmarkLike]
    handedness: str
    confidence: float


@dataclass(frozen=True)
class SmoothedLandmark:
    x: float
    y: float
    z: float


@dataclass(frozen=True)
class HandGestureState:
    handedness: str
    confidence: float
    raw_gesture: Gesture
    gesture: Gesture
    pinch_ratio: float | None
    extended_fingers: int
    palm_center: tuple[float, float]
    velocity: tuple[float, float]
    palm_angle: float
    rotation_velocity: float
    pinching: bool
    swipe: str | None
    opencv_finger_count: int | None
    finger_count_agrees: bool | None


@dataclass(frozen=True)
class GestureFrame:
    hands: tuple[HandGestureState, ...]
    interaction_active: bool
    two_hand_distance: float | None
    two_hand_velocity: float
    two_hand_gesture: str
    swipe_events: tuple[str, ...]


@dataclass
class _HandTrack:
    landmarks: tuple[SmoothedLandmark, ...] | None = None
    active_gesture: Gesture = Gesture.NEUTRAL
    candidate_gesture: Gesture = Gesture.NEUTRAL
    candidate_frames: int = 0
    release_frames: int = 0
    pinching: bool = False
    previous_position: tuple[float, float] | None = None
    previous_timestamp: float | None = None
    velocity: tuple[float, float] = (0.0, 0.0)
    position_history: deque[tuple[float, float]] = field(
        default_factory=lambda: deque(maxlen=8)
    )
    previous_angle: float | None = None
    previous_angle_timestamp: float | None = None
    rotation_velocity: float = 0.0
    last_swipe_timestamp: float = -1e9
    missing_frames: int = 0


class GestureEngine:
    """Smooth landmarks and stabilize hand gestures across video frames."""

    def __init__(self, config: VisionConfig) -> None:
        self._config = config
        self._tracks: dict[str, _HandTrack] = {}
        self._previous_two_hand_distance: float | None = None
        self._previous_frame_timestamp: float | None = None

    def process(
        self,
        hands: Sequence[HandInput],
        *,
        timestamp_ms: int,
        frame_width: int,
        frame_height: int,
        opencv_finger_counts: Sequence[int] | None = None,
        optical_flow_velocities: Sequence[tuple[float, float]] | None = None,
    ) -> GestureFrame:
        timestamp = timestamp_ms / 1000
        current_keys: set[str] = set()
        states: list[HandGestureState] = []
        swipe_events: list[str] = []

        for index, hand in enumerate(hands):
            key = hand.handedness
            if key == "Unknown" or key in current_keys:
                key = f"{key}:{index}"
            current_keys.add(key)
            track = self._tracks.setdefault(key, _HandTrack())
            track.missing_frames = 0
            smoothed = self._smooth_landmarks(track, hand.landmarks)
            metrics = classify_hand(
                smoothed,
                hand.confidence,
                frame_width=frame_width,
                frame_height=frame_height,
                min_confidence=self._config.min_gesture_confidence,
                pinch_on_ratio=self._config.pinch_on_ratio,
                pinch_off_ratio=self._config.pinch_off_ratio,
                previously_pinching=track.pinching,
                finger_extension_ratio=self._config.finger_extension_ratio,
            )
            track.pinching = (
                metrics.pinch_ratio is not None
                and metrics.pinch_ratio
                <= (
                    self._config.pinch_off_ratio
                    if track.pinching
                    else self._config.pinch_on_ratio
                )
                and hand.confidence >= self._config.min_gesture_confidence
            )
            self._update_gesture(track, metrics.gesture)
            rotation_velocity = self._update_rotation(track, metrics.palm_angle, timestamp)
            velocity = self._update_velocity(track, metrics.palm_center, timestamp)
            flow_velocity = (
                optical_flow_velocities[index]
                if optical_flow_velocities is not None
                and index < len(optical_flow_velocities)
                else None
            )
            swipe = self._detect_swipe(
                track,
                metrics.palm_center,
                timestamp,
                flow_velocity,
            )
            if swipe is not None:
                swipe_events.append(swipe)

            opencv_finger_count = (
                opencv_finger_counts[index]
                if opencv_finger_counts is not None
                and index < len(opencv_finger_counts)
                else None
            )
            if opencv_finger_count is None:
                finger_count_agrees = None
            elif metrics.gesture == Gesture.OPEN_PALM:
                finger_count_agrees = opencv_finger_count >= 4
            elif metrics.gesture == Gesture.CLOSED_FIST:
                finger_count_agrees = opencv_finger_count <= 3
            else:
                finger_count_agrees = (
                    abs(opencv_finger_count - metrics.extended_fingers) <= 1
                )
            confidence = hand.confidence
            if finger_count_agrees is not None:
                confidence = min(
                    1.0,
                    max(0.0, confidence + (0.05 if finger_count_agrees else -0.15)),
                )
            states.append(
                HandGestureState(
                    handedness=hand.handedness,
                    confidence=confidence,
                    raw_gesture=metrics.gesture,
                    gesture=track.active_gesture,
                    pinch_ratio=metrics.pinch_ratio,
                    extended_fingers=metrics.extended_fingers,
                    palm_center=metrics.palm_center,
                    velocity=velocity,
                    palm_angle=metrics.palm_angle,
                    rotation_velocity=rotation_velocity,
                    pinching=track.pinching,
                    swipe=swipe,
                    opencv_finger_count=opencv_finger_count,
                    finger_count_agrees=finger_count_agrees,
                )
            )

        for key in list(self._tracks):
            if key not in current_keys:
                track = self._tracks[key]
                track.missing_frames += 1
                track.candidate_frames = 0
                if track.missing_frames >= self._config.tracking_loss_frames:
                    del self._tracks[key]

        distance = self._two_hand_distance(states, frame_width, frame_height)
        two_hand_velocity = 0.0
        if distance is not None and self._previous_two_hand_distance is not None:
            elapsed = (
                timestamp - self._previous_frame_timestamp
                if self._previous_frame_timestamp is not None
                else 0.0
            )
            if elapsed > 0:
                two_hand_velocity = (
                    distance - self._previous_two_hand_distance
                ) / elapsed
        self._previous_two_hand_distance = distance
        self._previous_frame_timestamp = timestamp

        if distance is None:
            two_hand_gesture = "NONE"
            self._previous_two_hand_distance = None
        elif two_hand_velocity > self._config.two_hand_speed_threshold:
            two_hand_gesture = "EXPAND"
        elif two_hand_velocity < -self._config.two_hand_speed_threshold:
            two_hand_gesture = "CONTRACT"
        else:
            two_hand_gesture = "HOLD"

        interaction_active = any(
            state.gesture in (Gesture.OPEN_PALM, Gesture.PINCH)
            for state in states
        ) or distance is not None
        return GestureFrame(
            hands=tuple(states),
            interaction_active=interaction_active,
            two_hand_distance=distance,
            two_hand_velocity=two_hand_velocity,
            two_hand_gesture=two_hand_gesture,
            swipe_events=tuple(swipe_events),
        )

    def _smooth_landmarks(
        self,
        track: _HandTrack,
        landmarks: Sequence[LandmarkLike],
    ) -> tuple[SmoothedLandmark, ...]:
        alpha = self._config.landmark_smoothing_alpha
        incoming = tuple(
            SmoothedLandmark(
                x=float(point.x),
                y=float(point.y),
                z=float(point.z),
            )
            for point in landmarks
        )
        if track.landmarks is None:
            track.landmarks = incoming
        else:
            track.landmarks = tuple(
                SmoothedLandmark(
                    x=alpha * current.x + (1 - alpha) * previous.x,
                    y=alpha * current.y + (1 - alpha) * previous.y,
                    z=alpha * current.z + (1 - alpha) * previous.z,
                )
                for previous, current in zip(track.landmarks, incoming)
            )
        return track.landmarks

    def _update_gesture(self, track: _HandTrack, raw: Gesture) -> None:
        candidate = Gesture.NEUTRAL if raw == Gesture.LOW_CONFIDENCE else raw
        if candidate == track.active_gesture:
            track.candidate_gesture = candidate
            track.candidate_frames = 0
            track.release_frames = 0
            return

        if candidate != track.candidate_gesture:
            track.candidate_gesture = candidate
            track.candidate_frames = 1
        else:
            track.candidate_frames += 1

        if track.active_gesture != Gesture.NEUTRAL and candidate == Gesture.NEUTRAL:
            track.release_frames += 1
            if track.release_frames < self._config.gesture_end_frames:
                return
        elif track.candidate_frames < self._config.gesture_start_frames:
            return

        track.active_gesture = candidate
        track.candidate_frames = 0
        track.release_frames = 0

    @staticmethod
    def _update_velocity(
        track: _HandTrack,
        position: tuple[float, float],
        timestamp: float,
    ) -> tuple[float, float]:
        if track.previous_position is not None and track.previous_timestamp is not None:
            elapsed = timestamp - track.previous_timestamp
            if elapsed > 0:
                instantaneous = (
                    (position[0] - track.previous_position[0]) / elapsed,
                    (position[1] - track.previous_position[1]) / elapsed,
                )
                track.velocity = (
                    track.velocity[0] * 0.5 + instantaneous[0] * 0.5,
                    track.velocity[1] * 0.5 + instantaneous[1] * 0.5,
                )
        track.previous_position = position
        track.previous_timestamp = timestamp
        track.position_history.append((timestamp, position[0]))
        return track.velocity

    @staticmethod
    def _update_rotation(
        track: _HandTrack,
        angle: float,
        timestamp: float,
    ) -> float:
        if track.previous_angle is not None and track.previous_angle_timestamp is not None:
            elapsed = timestamp - (track.previous_angle_timestamp or timestamp)
            if elapsed > 0:
                delta = (angle - track.previous_angle + pi) % (2 * pi) - pi
                instantaneous = delta / elapsed
                track.rotation_velocity = (
                    track.rotation_velocity * 0.5 + instantaneous * 0.5
                )
        track.previous_angle = angle
        track.previous_angle_timestamp = timestamp
        return track.rotation_velocity

    def _detect_swipe(
        self,
        track: _HandTrack,
        position: tuple[float, float],
        timestamp: float,
        flow_velocity: tuple[float, float] | None,
    ) -> str | None:
        history = track.position_history
        if len(history) < 3 or timestamp - track.last_swipe_timestamp < self._config.swipe_cooldown_seconds:
            return None
        oldest_time, oldest_x = history[0]
        elapsed = timestamp - oldest_time
        if elapsed <= 0:
            return None
        displacement = position[0] - oldest_x
        landmark_speed = displacement / elapsed
        speed = landmark_speed
        if (
            flow_velocity is not None
            and abs(flow_velocity[0]) >= self._config.swipe_speed_threshold * 0.3
        ):
            if displacement * flow_velocity[0] < 0:
                return None
            speed = flow_velocity[0]
        if (
            abs(speed) < self._config.swipe_speed_threshold
            or abs(displacement) < self._config.swipe_distance_threshold
        ):
            return None
        track.last_swipe_timestamp = timestamp
        return "RIGHT" if displacement > 0 else "LEFT"

    @staticmethod
    def _two_hand_distance(
        hands: Sequence[HandGestureState],
        frame_width: int,
        frame_height: int,
    ) -> float | None:
        if len(hands) < 2:
            return None
        first, second = hands[:2]
        pixel_distance = hypot(
            (first.palm_center[0] - second.palm_center[0]) * frame_width,
            (first.palm_center[1] - second.palm_center[1]) * frame_height,
        )
        return pixel_distance / hypot(frame_width, frame_height)
