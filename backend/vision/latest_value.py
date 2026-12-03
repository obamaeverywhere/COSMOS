from threading import Condition
from typing import Generic, Protocol, TypeVar


class HasFrameId(Protocol):
    frame_id: int


T = TypeVar("T", bound=HasFrameId)


class LatestValue(Generic[T]):
    """A condition-backed one-item buffer that replaces stale values."""

    def __init__(self) -> None:
        self._condition = Condition()
        self._value: T | None = None
        self._closed = False

    def publish(self, value: T) -> None:
        with self._condition:
            if self._closed:
                return
            self._value = value
            self._condition.notify_all()

    def wait_for_newer(self, previous_id: int, timeout: float) -> T | None:
        with self._condition:
            self._condition.wait_for(
                lambda: self._closed
                or (
                    self._value is not None
                    and self._value.frame_id > previous_id
                ),
                timeout=timeout,
            )
            if (
                self._value is None
                or self._value.frame_id <= previous_id
            ):
                return None
            return self._value

    def close(self) -> None:
        with self._condition:
            self._closed = True
            self._condition.notify_all()
