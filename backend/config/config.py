from dataclasses import dataclass
from pathlib import Path


PROJECT_ROOT = Path(__file__).resolve().parents[2]


@dataclass(frozen=True)
class VisionConfig:
    camera_index: int = 0
    frame_width: int = 640
    frame_height: int = 480
    target_fps: int = 30
    mirror_preview: bool = True
    clahe_enabled: bool = False
    clahe_clip_limit: float = 2.0
    clahe_tile_grid_size: tuple[int, int] = (8, 8)
    model_path: Path = PROJECT_ROOT / "backend" / "models" / "hand_landmarker.task"
    num_hands: int = 2
    min_hand_detection_confidence: float = 0.55
    min_hand_presence_confidence: float = 0.55
    min_tracking_confidence: float = 0.55
    min_gesture_confidence: float = 0.55
    pinch_on_ratio: float = 0.3
    pinch_off_ratio: float = 0.42
    finger_extension_ratio: float = 1.15
    landmark_smoothing_alpha: float = 0.45
    gesture_start_frames: int = 3
    gesture_end_frames: int = 2
    swipe_speed_threshold: float = 0.9
    swipe_distance_threshold: float = 0.15
    swipe_cooldown_seconds: float = 0.65
    two_hand_speed_threshold: float = 0.12
    tracking_loss_frames: int = 8
    motion_pixel_threshold: int = 24
    motion_ratio_threshold: float = 0.004
    hand_contour_defect_depth_ratio: float = 0.12
    websocket_host: str = "127.0.0.1"
    websocket_port: int = 8765
    startup_timeout_seconds: float = 10.0
    window_name: str = "COSMOS - OpenCV Hand Tracking"


DEFAULT_CONFIG = VisionConfig()
