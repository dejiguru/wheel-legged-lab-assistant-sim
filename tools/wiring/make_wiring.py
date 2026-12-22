"""Draws docs/wiring_power.svg and docs/wiring_signals.svg. Change the lists here, then run: python make_wiring.py"""
from pathlib import Path

DOCS = Path(__file__).resolve().parents[2] / "docs"
INK, SOFT, PAPER, BOX = "#1b2430", "#5b6776", "#ffffff", "#f3f6fa"
POWER = {"BAT": ("#c62828", "battery +"), "6V": ("#ef6c00", "6 V"), "5V": ("#d81b60", "5 V (2)"), "5VH": ("#ad1457", "5 V (1)"), "3V3H": ("#6a1b9a", "3.3 V (H)"), "3V3": ("#8e24aa", "3.3 V"), "GND": ("#263238", "GND")}


class Svg:
    def __init__(self, w, h, title):
        self.w, self.h, self.s = w, h, []
        self.text(40, 46, title, 26, bold=True)

    def text(self, x, y, t, size=15, anchor="start", color=INK, bold=False):
        t = t.replace("&", "&amp;").replace("<", "&lt;")
        self.s.append(f'<text x="{x}" y="{y}" font-size="{size}" text-anchor="{anchor}" fill="{color}" font-weight="{700 if bold else 400}">{t}</text>')

    def box(self, x, y, w, h, title, sub="", fill=BOX):
        self.s.append(f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="10" fill="{fill}" stroke="{INK}" stroke-width="2"/>')
        self.text(x + w / 2, y + 24, title, 16, "middle", bold=True)
        if sub:
            self.text(x + w / 2, y + 42, sub, 12.5, "middle", SOFT)

    def line(self, pts, color, width=3):
        p = " ".join(f"{a},{b}" for a, b in pts)
        self.s.append(f'<polyline points="{p}" fill="none" stroke="#fff" stroke-width="{width + 4}"/><polyline points="{p}" fill="none" stroke="{color}" stroke-width="{width}" stroke-linejoin="round"/>')

    def dot(self, x, y, color):
        self.s.append(f'<circle cx="{x}" cy="{y}" r="5" fill="{color}"/>')

    def tag(self, x, y, net, side):
        """A power pin: a short wire and a coloured label. Same label = join these wires together."""
        color, name = POWER[net]
        d = 1 if side == "right" else -1
        self.line([(x, y), (x + 18 * d, y)], color)
        left = x + 18 if d == 1 else x - 18 - 62
        self.s.append(f'<rect x="{left}" y="{y - 11}" width="62" height="22" rx="11" fill="{color}"/>')
        self.text(left + 31, y + 5, name if net != "BAT" else "BAT +", 12.5, "middle", "#fff", True)

    def save(self, name):
        (DOCS / name).write_text(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {self.w} {self.h}" font-family="Segoe UI, Arial, sans-serif"><rect width="100%" height="100%" fill="{PAPER}"/>' + "\n".join(self.s) + "</svg>", encoding="utf-8")


def signals():
    g = Svg(1500, 1250, "LEO wiring 2: signals (thin wires, 24 to 26 AWG)")
    g.text(40, 72, "Pills are power: join pills with the same name. Never join 5 V (1) with 5 V (2).", 14, color=SOFT)
    ex, ew, top, row = 640, 220, 120, 44
    left = ["3V3", "EN", "36", "39", "34", "35", "32", "33", "25", "26", "27", "14", "12", "GND", "13", "SD2", "SD3", "CMD", "5V"]
    right = ["GND", "23", "22", "1 TX", "3 RX", "21", "GND", "19", "18", "5", "17", "16", "4", "0", "2", "15", "SD1", "SD0", "CLK"]
    g.box(ex, top - 46, ew, row * 19 + 60, "MAIN BOARD", "ESP32 NodeMCU-32S")
    g.text(ex + ew / 2, top + row * 19 + 2, "USB plug at this end", 12.5, "middle", SOFT)
    used = {"3V3", "36", "39", "34", "35", "32", "33", "25", "26", "27", "14", "GND", "13", "5V", "23", "22", "21", "19", "18", "17", "16", "4"}
    L, Rr = {}, {}
    for i, (a, b) in enumerate(zip(left, right)):
        y = top + 30 + i * row
        for n, x, d, anchor in ((a, ex, 10, "start"), (b, ex + ew, -10, "end")):
            on = n in used
            g.s.append(f'<circle cx="{x}" cy="{y}" r="6" fill="{INK if on else "#c3ccd6"}"/>')
            g.text(x + d, y + 5, n, 15, anchor, INK if on else "#9aa6b2", on)
        L.setdefault(a, y)
        Rr.setdefault(b, y)
    g.tag(ex, L["3V3"], "3V3", "left"); g.tag(ex, L["GND"], "GND", "left"); g.tag(ex, L["5V"], "5V", "left"); g.tag(ex + ew, Rr["GND"], "GND", "right")

    def part(x, y, title, sub, pins, side):
        """pins: (name, net or None). Returns the y of each pin. side: where its pins are."""
        w, h, out = 250, 56 + 28 * len(pins), {}
        g.box(x, y, w, h, title, sub)
        for k, (n, net) in enumerate(pins):
            py = y + 64 + 28 * k
            px = x + w if side == "right" else x
            g.s.append(f'<circle cx="{px}" cy="{py}" r="5" fill="{INK}"/>')
            g.text(px + (-10 if side == "right" else 10), py + 5, n, 14, "end" if side == "right" else "start")
            if net:
                g.tag(px, py, net, side)
            out[n] = (px, py)
        return out

    def wire(a, b, lane, color):
        g.line([a, (lane, a[1]), (lane, b[1]), b], color)

    # left side of the board
    re = part(40, 100, "Right wheel encoder", "in the motor", [("A (C1)", None), ("B (C2)", None), ("VCC", "3V3"), ("GND", "GND")], "right")
    le = part(40, 290, "Left wheel encoder", "in the motor", [("A (C1)", None), ("B (C2)", None), ("VCC", "3V3"), ("GND", "GND")], "right")
    ls = part(40, 480, "Left leg servo", "35 kg", [("Signal", None), ("+", "6V"), ("GND", "GND")], "right")
    bv = part(40, 640, "Battery voltage", "100k on top, 22k + 100 nF to GND", [("Middle", None), ("Top (100k)", "BAT"), ("Bottom (22k)", "GND")], "right")
    md = part(40, 800, "Motor driver XY-160D", "small signal pins", [("ENA", None), ("IN1", None), ("IN2", None), ("ENB", None), ("IN3", None), ("IN4", None), ("+5V", "3V3"), ("GND", "GND")], "right")
    c = {"enc": "#1565c0", "servo": "#2e7d32", "bat": "#c62828", "drv": "#00838f", "sda": "#1565c0", "scl": "#f9a825", "x": "#6d4c41", "uart": "#2e7d32", "touch": "#7b1fa2"}
    for n, p, lane, col in (("36", re["A (C1)"], 470, "enc"), ("39", re["B (C2)"], 455, "enc"), ("34", le["A (C1)"], 440, "enc"), ("35", le["B (C2)"], 425, "enc"), ("32", ls["Signal"], 410, "servo"), ("33", bv["Middle"], 425, "bat"),
                            ("25", md["ENA"], 520, "drv"), ("26", md["IN1"], 505, "drv"), ("27", md["IN2"], 490, "drv"), ("14", md["ENB"], 475, "drv"), ("13", md["IN3"], 460, "drv")):
        wire(p, (ex, L[n]), lane, c[col])
    x4, y4 = md["IN4"]                                                       # GPIO 18 is on the other side: go below the board
    g.line([(x4, y4), (470, y4), (470, 1050), (900, 1050), (900, Rr["18"]), (ex + ew, Rr["18"])], c["drv"])

    # right side of the board
    fl = part(1130, 100, "Floor laser", "VL53L0X, bottom front of the torso", [("VIN", "3V3"), ("GND", "GND"), ("SCL", None), ("SDA", None), ("XSHUT", None)], "left")
    im = part(1130, 310, "Motion sensor", "MPU-6050, middle shelf", [("VCC", "5V"), ("GND", "GND"), ("SCL", None), ("SDA", None)], "left")
    fr = part(1130, 490, "Front laser", "VL53L0X, front of the torso", [("VIN", "3V3"), ("GND", "GND"), ("SCL", None), ("SDA", None), ("XSHUT", None)], "left")
    rs = part(1130, 700, "Right leg servo", "35 kg", [("Signal", None), ("+", "6V"), ("GND", "GND")], "left")
    hd = part(1130, 860, "HEAD (screen board)", "Guition JC4880P443C, plug JP1", [("7: GPIO 28 (TX)", None), ("9: GPIO 29 (RX)", None), ("25: 5V in", "5VH"), ("5, 6: GND", "GND"), ("GPIO 30: touch", None)], "left")
    e = ex + ew
    for n, lane, col, ends in (("22", 1000, "scl", (fl["SCL"], im["SCL"], fr["SCL"])), ("21", 980, "sda", (fl["SDA"], im["SDA"], fr["SDA"]))):
        ys = [p[1] for p in ends] + [Rr[n]]
        g.line([(e, Rr[n]), (lane, Rr[n])], c[col]); g.line([(lane, min(ys)), (lane, max(ys))], c[col])
        for p in ends:
            g.line([(lane, p[1]), p], c[col]); g.dot(lane, p[1], c[col])
        g.dot(lane, Rr[n], c[col])
    wire((e, Rr["23"]), fl["XSHUT"], 1020, c["x"]); wire((e, Rr["4"]), fr["XSHUT"], 1020, c["x"]); wire((e, Rr["19"]), rs["Signal"], 960, c["servo"])
    wire((e, Rr["16"]), hd["7: GPIO 28 (TX)"], 920, c["uart"]); wire((e, Rr["17"]), hd["9: GPIO 29 (RX)"], 940, c["uart"])
    # inside the head
    to = part(1130, 1085, "TOUCH SENSOR", "TTP223, top of the head, under the roof", [("I/O", None), ("VCC", "3V3H"), ("GND", "GND")], "left")
    wire(hd["GPIO 30: touch"], to["I/O"], 1020, c["touch"])
    g.text(1010, 1118, "short wires inside the head,", 13, "end", SOFT); g.text(1010, 1136, "nothing goes through the neck.", 13, "end", SOFT); g.text(1010, 1154, "3.3 V (H) = from the head plug JP1", 13, "end", SOFT)
    g.save("wiring_signals.svg")


def power():
    g = Svg(1500, 860, "LEO wiring 1: power (thick wires)")
    g.text(40, 72, "Red = battery (11 to 12.6 V). Every GND goes back to the GND joint with its own wire.", 14, color=SOFT)
    bat, six, five, gnd = POWER["BAT"][0], POWER["6V"][0], POWER["5V"][0], POWER["GND"][0]
    g.box(40, 330, 170, 100, "Battery", "3S LiPo, XT60 plug"); g.box(260, 330, 130, 100, "Switch", "KCD1-101"); g.box(440, 330, 130, 100, "Fuse", "15 A")
    g.box(620, 110, 70, 560, "", "", "#fdecea"); g.text(655, 100, "BAT + joint", 14, "middle", bat, True)
    g.box(620, 720, 640, 60, "", "", "#eceff1"); g.text(940, 757, "GND joint", 17, "middle", gnd, True)
    for a, b in ((210, 260), (390, 440), (570, 620)):
        g.line([(a, 380), (b, 380)], bat, 7)
    g.text(415, 318, "14 AWG", 13, "middle", SOFT)
    g.line([(125, 430), (125, 750), (620, 750)], gnd, 7)
    rows = [(110, "Motor driver XY-160D", "2 capacitors 470 to 1000 uF 25 V on its power screws", "14 AWG", bat, "2 wheel motors", "OUT1/2 left, OUT3/4 right, 16 AWG", bat, 7),
            (260, "UBEC, jumper on 6.0 V", "5 A", "16 AWG", bat, "2 leg servos", "red to 6 V, brown to GND", six, 5),
            (410, "Mini560 number 1", "makes 5 V (1), 3 A", "18 AWG", bat, "HEAD (screen board)", "JP1 pin 25 = 5 V, pins 5 and 6 = GND", five, 4),
            (560, "Mini560 number 2", "makes 5 V (2), 3 A", "18 AWG", bat, "MAIN BOARD ESP32", "pin 5V; it also feeds the motion sensor", five, 4)]
    for k, (y, a, sa, gauge, c1, b, sb, c2, w) in enumerate(rows):
        g.box(860, y, 240, 100, a, sa if len(sa) < 40 else ""); g.box(1200, y, 270, 100, b, sb)
        if len(sa) >= 40:
            g.text(980, y + 46, sa.split(" on ")[0], 12.5, "middle", SOFT); g.text(980, y + 64, "on " + sa.split(" on ")[1], 12.5, "middle", SOFT)
        g.line([(690, y + 40), (860, y + 40)], c1, w); g.text(718, y + 30, gauge, 13, "middle", SOFT); g.line([(1100, y + 40), (1200, y + 40)], c2, w)
        if k:
            g.line([(1100, y + 75), (1200, y + 75)], gnd, w); g.text(1150, y + 93, "GND", 12.5, "middle", SOFT)
        g.text(1150, y + 30, "6 V" if c2 == six else "5 V" if c2 == five else "motor", 13, "middle", SOFT)
        lane = 835 - 20 * k
        g.line([(860, y + 82), (lane, y + 82), (lane, 720)], gnd, 3)
    g.text(40, 815, "The motor driver's small GND pin goes to the main board. Do not join it to the big power GND on the driver itself: they meet only at the GND joint.", 14, color=INK)
    g.text(40, 840, "Never plug a computer's USB cable into a board while the battery switch is on.", 14, color=bat, bold=True)
    g.save("wiring_power.svg")


signals()
power()
print("drawn")
