"""The picture header reader (spec 044, research R3)."""

from __future__ import annotations

import struct

import pytest
from news_reader_gmail_newsletters.imagesize import image_size


def png(width: int, height: int) -> bytes:
    return (
        b"\x89PNG\r\n\x1a\n"
        + struct.pack(">I", 13)
        + b"IHDR"
        + struct.pack(">II", width, height)
        + b"\x08\x02\x00\x00\x00"
    )


def gif(width: int, height: int) -> bytes:
    return b"GIF89a" + struct.pack("<HH", width, height) + b"\x00" * 6


def jpeg(width: int, height: int, *, marker: int = 0xC0, exif: int = 0) -> bytes:
    out = b"\xff\xd8"
    out += b"\xff\xe0" + struct.pack(">H", 16) + b"JFIF\x00" + b"\x00" * 9
    if exif:
        out += b"\xff\xe1" + struct.pack(">H", exif + 2) + b"\x00" * exif
    out += b"\xff\xfe" + struct.pack(">H", 4) + b"hi"  # a comment
    out += b"\xff\xdb" + struct.pack(">H", 3) + b"\x00"
    out += bytes([0xFF, marker]) + struct.pack(">HBHH", 11, 8, height, width) + b"\x03\x01\x22\x00"
    return out + b"\xff\xd9"


def webp_vp8(width: int, height: int) -> bytes:
    chunk = b"\x00\x00\x00" + b"\x9d\x01\x2a" + struct.pack("<HH", width, height)
    return (
        b"RIFF"
        + struct.pack("<I", 4 + 8 + len(chunk))
        + b"WEBP"
        + b"VP8 "
        + struct.pack("<I", len(chunk))
        + chunk
    )


def webp_vp8l(width: int, height: int) -> bytes:
    bits = (width - 1) | ((height - 1) << 14)
    chunk = b"\x2f" + struct.pack("<I", bits)
    return (
        b"RIFF"
        + struct.pack("<I", 4 + 8 + len(chunk))
        + b"WEBP"
        + b"VP8L"
        + struct.pack("<I", len(chunk))
        + chunk
    )


def webp_vp8x(width: int, height: int) -> bytes:
    chunk = (
        b"\x00\x00\x00\x00" + (width - 1).to_bytes(3, "little") + (height - 1).to_bytes(3, "little")
    )
    return (
        b"RIFF"
        + struct.pack("<I", 4 + 8 + len(chunk))
        + b"WEBP"
        + b"VP8X"
        + struct.pack("<I", len(chunk))
        + chunk
    )


@pytest.mark.parametrize(
    ("data", "size"),
    [
        (png(1200, 800), (1200, 800)),
        (gif(640, 427), (640, 427)),
        (jpeg(1600, 900), (1600, 900)),
        (jpeg(1024, 768, marker=0xC2), (1024, 768)),
        (jpeg(800, 600, exif=60_000), (800, 600)),
        (webp_vp8(1200, 630), (1200, 630)),
        (webp_vp8l(500, 300), (500, 300)),
        (webp_vp8x(3000, 2000), (3000, 2000)),
    ],
    ids=[
        "png",
        "gif",
        "jpeg",
        "jpeg-progressive",
        "jpeg-big-exif",
        "webp-vp8",
        "webp-vp8l",
        "webp-vp8x",
    ],
)
def test_reads_real_size(data: bytes, size: tuple[int, int]) -> None:
    assert image_size(data) == size


@pytest.mark.parametrize(
    "data",
    [
        b"",
        b"<svg xmlns='http://www.w3.org/2000/svg' width='600' height='400'/>",
        png(1200, 800)[:20],  # cut before the size
        gif(10, 10)[:8],
        jpeg(800, 600)[:30],  # no frame header yet
        b"\xff\xd8\xff\xc0\x00",  # frame header cut short
        b"\xff\xd8\x00\x00",  # not a marker
        b"\xff\xd8\xff\xe0\x00\x01",  # a segment length below 2
        b"RIFF\x00\x00\x00\x00WEBPVP8 \x0a\x00\x00\x00\x00\x00\x00\x00\x00\x00",  # bad VP8 start code
        b"RIFF\x00\x00\x00\x00WEBPVP8L\x05\x00\x00\x00\x00\x00\x00\x00\x00",  # bad VP8L signature
        b"RIFF\x00\x00\x00\x00WEBPABCD\x00\x00\x00\x00",  # unknown chunk
        png(0, 10),  # zero size
    ],
    ids=["empty", "svg", "png-cut", "gif-cut", "jpeg-cut", "jpeg-sof-cut", "jpeg-junk", "jpeg-bad-length",
         "vp8-bad", "vp8l-bad", "webp-unknown", "zero"],
)  # fmt: skip
def test_unknown_or_broken_is_none(data: bytes) -> None:
    assert image_size(data) is None


def test_jpeg_with_a_broken_segment_or_cut_frame_header() -> None:
    assert image_size(b"\xff\xd8\x00\x00\x00\x00") is None  # not a marker
    assert image_size(b"\xff\xd8\xff\xc0\x00\x11\x08\x01") is None  # frame header cut short
