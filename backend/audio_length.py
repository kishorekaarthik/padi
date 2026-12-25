"""How long a recording is, without decoding it.

Saaras is paid by the second, so this is used for the length limit and for the cost.
"""

LONGEST_SARVAM_TAKES = 30.0  # seconds. Saaras refuses longer clips
LAST_PIECE = 0.06  # the longest sound one WebM block holds
BULBUL_BYTES_PER_SECOND = 16_000  # its MP3s are always 128 kbps

# The parts of a WebM file that hold other parts we need.
SEGMENT, CLUSTER, GROUP = 0x18538067, 0x1F43B675, 0xA0
CLUSTER_TIME, SIMPLE_BLOCK, BLOCK = 0xE7, 0xA3, 0xA1


def _number(data: bytes, at: int, keep_marker: bool) -> tuple[int, int, bool]:
    """Read one WebM number. Returns it, where it ends, and whether it means "unknown size"."""
    size = 9 - data[at].bit_length()  # the number of zeros at the start says how long it is
    if size > 8 or at + size > len(data):
        raise ValueError("Not a WebM number.")
    value = int.from_bytes(data[at : at + size])
    without_marker = value & ((1 << (7 * size)) - 1)
    unknown = without_marker == (1 << (7 * size)) - 1
    return (value if keep_marker else without_marker), at + size, unknown


def webm_seconds(data: bytes) -> float | None:
    """When the last piece of sound ends, or None if the file can't be read.

    Chrome doesn't write the length in the file, so we look at the time on every block.
    Times are in milliseconds, as browsers write them.
    """
    at, cluster, latest = 0, 0, -1
    try:
        while at < len(data):
            name, at, _ = _number(data, at, keep_marker=True)
            size, at, unknown = _number(data, at, keep_marker=False)
            if name in (SEGMENT, CLUSTER, GROUP):
                continue  # look inside
            if unknown:
                return None
            if name == CLUSTER_TIME:
                cluster = int.from_bytes(data[at : at + size])
            elif name in (SIMPLE_BLOCK, BLOCK):
                _, after_track, _ = _number(data, at, keep_marker=False)
                since_cluster = int.from_bytes(data[after_track : after_track + 2], signed=True)
                latest = max(latest, cluster + since_cluster)
            at += size
    except (IndexError, ValueError):
        pass  # the end may be cut off. What was read so far still counts
    return latest / 1000 + LAST_PIECE if latest >= 0 else None


def audio_seconds(audio: bytes, content_type: str) -> float:
    """The length, or the longest Saaras takes if we can't tell, so the cost is never too low."""
    seconds = None
    if content_type == "audio/webm":
        seconds = webm_seconds(audio)
    elif content_type == "audio/mpeg":  # only made by Bulbul, never sent by a visitor
        seconds = len(audio) / BULBUL_BYTES_PER_SECOND
    return LONGEST_SARVAM_TAKES if seconds is None else seconds
