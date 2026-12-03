from __future__ import annotations

from dataclasses import dataclass
from math import hypot, pi
from statistics import median
from typing import TYPE_CHECKING, Sequence

import cv2
import numpy as np

if TYPE_CHECKING:
    from backend.vision.hand_tracker import HandObservation


@dataclass(frozen=True)
class HandCVAnalysis:
    handedness: str
    finger_count: int
    flow_velocity: tuple[float, float]
    flow_vectors: tuple[tuple[tuple[int, int], tuple[int, int]], ...]
    hull: tuple[tuple[int, int], ...]
    defects: tuple[tuple[tuple[int, int], tuple[int, int], tuple[int, int]], ...]


@dataclass(frozen=True)
class MotionAnalysis:
    motion_active: bool
    motion_ratio: float
    motion_mask: np.ndarray
    hands: tuple[HandCVAnalysis, ...]


class OpenCVMotionAnalyzer:
    def __init__(
        self,
        motion_pixel_threshold: int = 24,
        motion_ratio_threshold: float = 0.004,
        min_defect_depth_ratio: float = 0.12,
    ) -> None:
        self._motion_pixel_threshold = motion_pixel_threshold
        self._motion_ratio_threshold = motion_ratio_threshold
        self._min_defect_depth_ratio = min_defect_depth_ratio
        self._previous_gray: np.ndarray | None = None
        self._previous_points: dict[str, np.ndarray] = {}
        self._previous_timestamp: float | None = None

    def analyze(
        self,
        image_bgr: np.ndarray,
        hands: Sequence[HandObservation],
        *,
        timestamp_ms: int,
    ) -> MotionAnalysis:
        gray = cv2.cvtColor(image_bgr, cv2.COLOR_BGR2GRAY)
        if self._previous_gray is None:
            motion_mask = np.zeros_like(gray)
        else:
            difference = cv2.absdiff(self._previous_gray, gray)
            _, motion_mask = cv2.threshold(
                difference,
                self._motion_pixel_threshold,
                255,
                cv2.THRESH_BINARY,
            )
            motion_mask = cv2.morphologyEx(
                motion_mask,
                cv2.MORPH_OPEN,
                np.ones((3, 3), dtype=np.uint8),
            )

        motion_ratio = float(cv2.countNonZero(motion_mask)) / motion_mask.size
        timestamp = timestamp_ms / 1000
        elapsed = (
            timestamp - self._previous_timestamp
            if self._previous_timestamp is not None
            else 0.0
        )
        current_keys: set[str] = set()
        hand_results: list[HandCVAnalysis] = []
        height, width = gray.shape

        for index, hand in enumerate(hands):
            key = hand.handedness if hand.handedness != "Unknown" else f"hand:{index}"
            if key in current_keys:
                key = f"{key}:{index}"
            current_keys.add(key)
            mask, hand_scale = self._landmark_mask(hand, width, height)
            contour_result = self._contour_analysis(mask, hand_scale)
            flow_velocity, flow_vectors, next_points = self._optical_flow(
                key,
                gray,
                mask,
                elapsed,
                width,
                height,
            )
            if next_points is not None:
                self._previous_points[key] = next_points
            else:
                self._previous_points.pop(key, None)

            hand_results.append(
                HandCVAnalysis(
                    handedness=hand.handedness,
                    finger_count=contour_result[0],
                    flow_velocity=flow_velocity,
                    flow_vectors=flow_vectors,
                    hull=contour_result[1],
                    defects=contour_result[2],
                )
            )

        for key in list(self._previous_points):
            if key not in current_keys:
                del self._previous_points[key]

        self._previous_gray = gray
        self._previous_timestamp = timestamp
        return MotionAnalysis(
            motion_active=motion_ratio >= self._motion_ratio_threshold,
            motion_ratio=motion_ratio,
            motion_mask=motion_mask,
            hands=tuple(hand_results),
        )

    @staticmethod
    def _landmark_mask(
        hand: HandObservation,
        width: int,
        height: int,
    ) -> tuple[np.ndarray, float]:
        points = np.array(
            [
                (round(landmark.x * width), round(landmark.y * height))
                for landmark in hand.landmarks
            ],
            dtype=np.int32,
        )
        mask = np.zeros((height, width), dtype=np.uint8)
        if len(points) != 21:
            return mask, 0.0

        wrist = points[0]
        middle_mcp = points[9]
        hand_scale = float(np.linalg.norm(middle_mcp - wrist))
        if hand_scale <= 1:
            return mask, 0.0

        palm_indices = np.array([0, 1, 2, 5, 9, 13, 17], dtype=np.int32)
        palm_hull = cv2.convexHull(points[palm_indices])
        cv2.fillConvexPoly(mask, palm_hull, 255)
        thickness = max(3, round(hand_scale * 0.075))
        connections = (
            (0, 1), (1, 2), (2, 3), (3, 4),
            (0, 5), (5, 6), (6, 7), (7, 8),
            (5, 9), (9, 10), (10, 11), (11, 12),
            (9, 13), (13, 14), (14, 15), (15, 16),
            (13, 17), (0, 17), (17, 18), (18, 19), (19, 20),
        )
        for start, end in connections:
            cv2.line(mask, tuple(points[start]), tuple(points[end]), 255, thickness)
        radius = max(2, thickness // 2)
        for point in points:
            cv2.circle(mask, tuple(point), radius, 255, -1)
        return mask, hand_scale

    def _contour_analysis(
        self,
        mask: np.ndarray,
        hand_scale: float,
    ) -> tuple[
        int,
        tuple[tuple[int, int], ...],
        tuple[tuple[tuple[int, int], tuple[int, int], tuple[int, int]], ...],
    ]:
        contours, _ = cv2.findContours(
            mask,
            cv2.RETR_EXTERNAL,
            cv2.CHAIN_APPROX_SIMPLE,
        )
        if not contours or hand_scale <= 0:
            return 0, (), ()

        contour = max(contours, key=cv2.contourArea)
        hull = cv2.convexHull(contour)
        hull_points = tuple(
            (int(point[0][0]), int(point[0][1])) for point in hull
        )
        if len(contour) < 4 or len(hull) < 3:
            return 0, hull_points, ()

        hull_indices = cv2.convexHull(contour, returnPoints=False)
        if hull_indices is None or len(hull_indices) < 3:
            return 0, hull_points, ()
        raw_defects = cv2.convexityDefects(contour, hull_indices)
        if raw_defects is None:
            return 1, hull_points, ()

        defects = []
        min_depth = hand_scale * self._min_defect_depth_ratio
        for start_index, end_index, far_index, depth in raw_defects.reshape(-1, 4):
            start = contour[start_index][0]
            end = contour[end_index][0]
            far = contour[far_index][0]
            start_point = (int(start[0]), int(start[1]))
            end_point = (int(end[0]), int(end[1]))
            far_point = (int(far[0]), int(far[1]))
            start_far = hypot(
                start_point[0] - far_point[0],
                start_point[1] - far_point[1],
            )
            end_far = hypot(
                end_point[0] - far_point[0],
                end_point[1] - far_point[1],
            )
            start_end = hypot(
                start_point[0] - end_point[0],
                start_point[1] - end_point[1],
            )
            if min(start_far, end_far) <= 1e-6:
                continue
            cosine = (
                start_far**2 + end_far**2 - start_end**2
            ) / (2 * start_far * end_far)
            angle = np.arccos(np.clip(cosine, -1.0, 1.0))
            if depth / 256 >= min_depth and angle < pi * 0.62:
                defects.append((start_point, end_point, far_point))

        return min(5, max(1, len(defects) + 1)), hull_points, tuple(defects)

    def _optical_flow(
        self,
        key: str,
        gray: np.ndarray,
        hand_mask: np.ndarray,
        elapsed: float,
        width: int,
        height: int,
    ) -> tuple[
        tuple[float, float],
        tuple[tuple[tuple[int, int], tuple[int, int]], ...],
        np.ndarray | None,
    ]:
        points = self._previous_points.get(key)
        if self._previous_gray is not None and points is not None and elapsed > 0:
            next_points, status, _ = cv2.calcOpticalFlowPyrLK(
                self._previous_gray,
                gray,
                points,
                None,
                winSize=(15, 15),
                maxLevel=2,
                criteria=(
                    cv2.TERM_CRITERIA_EPS | cv2.TERM_CRITERIA_COUNT,
                    10,
                    0.03,
                ),
            )
            if next_points is not None and status is not None:
                good = status.reshape(-1) == 1
                old = points.reshape(-1, 2)[good]
                new = next_points.reshape(-1, 2)[good]
                if len(old) > 0:
                    displacements = new - old
                    velocity = (
                        float(median(displacements[:, 0])) / width / elapsed,
                        float(median(displacements[:, 1])) / height / elapsed,
                    )
                    vectors = tuple(
                        (
                            (round(start[0]), round(start[1])),
                            (round(end[0]), round(end[1])),
                        )
                        for start, end in zip(old, new, strict=True)
                        if hypot(end[0] - start[0], end[1] - start[1]) >= 0.5
                    )
                else:
                    velocity, vectors = (0.0, 0.0), ()
            else:
                velocity, vectors = (0.0, 0.0), ()
        else:
            velocity, vectors = (0.0, 0.0), ()

        next_points = cv2.goodFeaturesToTrack(
            gray,
            maxCorners=80,
            qualityLevel=0.01,
            minDistance=5,
            mask=hand_mask,
            blockSize=7,
        )
        if next_points is not None and len(next_points) < 3:
            next_points = None
        return velocity, vectors, next_points
