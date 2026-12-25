"""What can go wrong with a Sarvam call."""


class SarvamError(Exception):
    """A Sarvam call failed. The message is safe to show and never holds the key."""


class LimitReached(SarvamError):
    """Padi refused to make the call, to protect the credits. until is "today" or "hour"."""

    def __init__(self, until: str) -> None:
        super().__init__(until)
        self.until = until
