"""Draws the app icon (a crosshair with a locked centre) as PNGs, using only the standard library."""
import struct
import zlib
from pathlib import Path

BACKGROUND = (22, 22, 22)
ACCENT = (255, 106, 43)


def rounded_box(x, y, half_w, half_h, radius):
    """Signed distance to a rounded rectangle centred on the origin."""
    dx, dy = abs(x) - half_w + radius, abs(y) - half_h + radius
    return (max(dx, 0) ** 2 + max(dy, 0) ** 2) ** 0.5 + min(max(dx, dy), 0) - radius


def mark(x, y):
    """Distance to the mark, in a 1024-unit design centred on the origin."""
    ring = abs((x * x + y * y) ** 0.5 - 230) - 28
    dot = (x * x + y * y) ** 0.5 - 62
    ticks = min(rounded_box(abs(x) - 268, y, 92, 28, 28), rounded_box(x, abs(y) - 268, 28, 92, 28))
    return min(ring, dot, ticks)


def render(size, full_bleed):
    unit = 1024 / size
    cover = lambda distance: min(1.0, max(0.0, 0.5 - distance / unit))
    rows = bytearray()
    for row in range(size):
        rows.append(0)
        y = (row + 0.5) * unit - 512
        for column in range(size):
            x = (column + 0.5) * unit - 512
            # Full-bleed icons are cropped by the system; the others follow the macOS icon shape.
            tile = 1.0 if full_bleed else cover(rounded_box(x, y, 412, 412, 186))
            ink = cover(mark(x, y))
            rows.extend(round(b + (a - b) * ink) for a, b in zip(ACCENT, BACKGROUND))
            rows.append(round(255 * tile))
    return bytes(rows)


def chunk(kind, data):
    return struct.pack('>I', len(data)) + kind + data + struct.pack('>I', zlib.crc32(kind + data))


def write(name, size, full_bleed=False):
    header = struct.pack('>IIBBBBB', size, size, 8, 6, 0, 0, 0)
    png = b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', header) + chunk(b'IDAT', zlib.compress(render(size, full_bleed), 9)) + chunk(b'IEND', b'')
    (Path(__file__).parent.parent / 'public' / name).write_bytes(png)


write('icon-1024.png', 1024)
write('icon-512.png', 512)
write('icon-192.png', 192)
write('icon-maskable-512.png', 512, full_bleed=True)
write('apple-touch-icon.png', 180, full_bleed=True)
