import json
from pathlib import Path

import numpy as np
from manimlib import (
    Arrow, Circle, Dot, Line, Polygon, Rectangle, Scene, ShowCreation,
    UpdateFromAlphaFunc, VMobject, VGroup, linear
)


def pos(x, y):
    return np.array([(x - 800) * 8 / 900, (450 - y) * 8 / 900, 0.0])


def blend(a, b, t):
    return (1.0 - t) * a + t * b


def polyline(points, color, width=3.5):
    line = VMobject()
    line.set_points_as_corners(points)
    line.set_stroke(color, width=width)
    return line


def clip_line(a, b, floor, top):
    y0 = a[1]
    dy = b[1] - y0
    if abs(dy) < 1e-12:
        return a, b
    left, right = sorted(((floor - y0) / dy, (top - y0) / dy))
    return blend(a, b, np.clip(left, 0, 1)), blend(a, b, np.clip(right, 0, 1))


class Storyboard(Scene):
    def construct(self):
        doc = json.loads(Path("cue.json").read_text(encoding="utf-8"))
        self.palette = doc["colors"]
        self.seconds = doc["seconds"]
        self.visual = doc["visual"]
        self.animations = []
        self.clock = doc["active"] / self.seconds
        self.begin, self.end = self.visual.get("motion", [0, 1])
        if self.visual["kind"] == "plot":
            self.graph(doc)
        elif self.visual["kind"] == "region":
            self.region()
        elif self.visual["kind"] == "drawing":
            self.drawing(doc['view'])
        if self.animations:
            self.play(*self.animations, run_time=self.seconds, rate_func=linear)
        else:
            self.wait(self.seconds)

    def show(self, obj, start=0.0, end=0.25):
        scale = self.seconds * self.clock
        start, end = (blend(self.begin, self.end, n) for n in (start, end))
        self.animations.append(ShowCreation(obj, time_span=(start * scale, end * scale)))

    def move(self, obj, update, start=0.08, end=0.86, ease=True):
        start, end = (blend(self.begin, self.end, n) for n in (start, end))

        def tick(mobject, t):
            p = np.clip((t / self.clock - start) / (end - start), 0, 1)
            update(mobject, p * p * (3 - 2 * p) if ease else p)
        self.animations.append(UpdateFromAlphaFunc(obj, tick))

    def marker(self, position, color, radius=0.092):
        return VGroup(
            Dot(position, fill_color=color, radius=radius * 2, fill_opacity=0.18),
            Dot(position, fill_color=color, radius=radius, stroke_color=self.palette["bg"], stroke_width=1.6)
        )

    def region(self):
        v, k = self.visual, self.palette

        def at(p):
            return pos(770 + p[0] * 7.1, 710 - p[1] * 5.4)

        points = [at(p) for p in v["vertices"]]
        poly = Polygon(*points, color=k["mint"], stroke_width=3.4, fill_opacity=0.13)
        self.add(poly, *[Dot(p, radius=0.045, fill_color=k["mint"]) for p in points])
        a, b = at(v["a"]), at(v["b"])
        self.show(Line(a, b, color=k["gold"], stroke_width=4))
        self.add(self.marker(a, k["gold"]), self.marker(b, k["gold"]))
        lo, hi = v.get("mix", [0, 1])
        dot = self.marker(blend(a, b, lo), k["coral"], 0.112)
        self.move(dot, lambda m, t: m.move_to(blend(a, b, blend(lo, hi, t))), 0.12, 0.88)

    def graph(self, doc):
        v, k = self.visual, self.palette
        left, right = v["x"]
        floor, top = v["y"]
        f = np.polynomial.Polynomial(v["coefficients"])
        slope = f.deriv()

        def at(x, y):
            return pos(768 + 712 * (x - left) / (right - left), 698 - 500 * (y - floor) / (top - floor))

        def point(x):
            return at(x, f(x))

        if "shade" in v:
            a, b = v["shade"]
            self.add(Polygon(at(a, floor), at(b, floor), at(b, top), at(a, top), color=k["mint"],
                             stroke_width=1.5, fill_opacity=0.11))

        for x in doc["xTicks"]:
            self.add(Line(at(x, floor), at(x, top), stroke_width=1.2, color=k["soft"]).set_opacity(0.18))
        for y in doc["yTicks"]:
            self.add(Line(at(left, y), at(right, y), stroke_width=1.2, color=k["soft"]).set_opacity(0.18))
        base = np.clip(0, floor, top)
        edge = np.clip(0, left, right)
        self.add(Line(at(left, base), at(right, base), color=k["soft"], stroke_width=1.8))
        self.add(Line(at(edge, floor), at(edge, top), color=k["soft"], stroke_width=1.8))
        segment = []
        for x in np.linspace(left, right, 401):
            if floor <= f(x) <= top:
                segment.append(point(x))
            elif segment:
                if len(segment) > 1:
                    self.show(polyline(segment, k["mint"], 4.5), end=0.16)
                segment = []
        if len(segment) > 1:
            self.show(polyline(segment, k["mint"], 4.5), end=0.16)

        if "chord" in v:
            a, b = v["chord"]
            self.show(Line(point(a), point(b), color=k["gold"], stroke_width=4), 0.12, 0.34)
            self.add(self.marker(point(a), k["gold"]), self.marker(point(b), k["gold"]))
        if "cursor" in v:
            a, b = v["cursor"]
            self.move(self.marker(point(a), k["coral"]), lambda m, t: m.move_to(point(blend(a, b, t))))
            if "chord" in v:
                u, w = v["chord"]

                def on_chord(t):
                    return blend(point(u), point(w), (blend(a, b, t) - u) / (w - u))

                def gap(m, t):
                    p, q = point(blend(a, b, t)), on_chord(t)
                    m.set_points_as_corners([p, q + np.array([0, 1e-6, 0])])
                self.move(polyline([point(a), point(b)], k["coral"]), gap)
                self.move(self.marker(on_chord(0), k["gold"]), lambda m, t: m.move_to(on_chord(t)))
        if "tangent" in v:
            lo, hi = v["tangent"]

            def tangent(m, t):
                x = blend(lo, hi, t)
                a = at(left, f(x) + slope(x) * (left - x))
                b = at(right, f(x) + slope(x) * (right - x))
                m.set_points_as_corners(clip_line(a, b, at(0, floor)[1], at(0, top)[1]))
            self.move(polyline([point(left), point(right)], k["gold"]), tangent)
            self.move(self.marker(point(lo), k["gold"]), lambda m, t: m.move_to(point(blend(lo, hi, t))))
        if "steps" in v:
            steps = v["steps"]
            for i, (a, b) in enumerate(zip(steps, steps[1:])):
                start = i / (len(steps) - 1) * 0.84
                end = (i + 1) / (len(steps) - 1) * 0.84
                if a != b:
                    self.show(Line(point(a), point(b), color=k["gold"], stroke_width=2.6), start, end)

            def step(m, t):
                n = min(len(steps) - 1, t * (len(steps) - 1))
                m.move_to(point(steps[min(int(n + 0.35), len(steps) - 1)]))
            self.move(self.marker(point(steps[0]), k["coral"]), step, 0, 0.84, ease=False)

    def drawing(self, view):
        v, k = self.visual, self.palette
        scale = view["scale"]

        def at(p):
            return pos(view["x"] + p[0] * scale, view["y"] + p[1] * scale)

        for item in v["parts"]:
            kind = item["kind"]
            if kind in ("label", "tracer") or item.get("hideAfter"):
                continue
            first = item["at"] if "at" in item else item["points"][0]
            a, b = at(first), at(item.get("to", first))
            color = k[item.get("color", "mint")]
            width = item.get("size", 5) * 0.72
            opacity = item.get("fill", 1 if kind == "dot" else 0.12)
            if kind in ("dot", "ring"):
                obj = Circle(radius=item.get("size", 20) * scale * 8 / 900).move_to(a)
                width = 2.5
            elif kind == "arrow":
                obj = Arrow(a, b, buff=0, fill_color=color, thickness=width * scale)
            elif kind == "line":
                obj = Line(a, b)
            elif kind in ("box", "oval"):
                obj = Rectangle() if kind == "box" else Circle()
                obj.set_width(abs(a[0] - b[0]), stretch=True)
                obj.set_height(abs(a[1] - b[1]), stretch=True)
                obj.move_to((a + b) / 2)
            else:
                points = [at(p) for p in item["points"]]
                obj = Polygon(*points) if kind == "polygon" else polyline(points, color)
            if kind != "arrow":
                obj.set_stroke(color, width=width)
                if kind not in ("path", "line"):
                    obj.set_fill(color, opacity=opacity)
            start, end = item.get("start", 0), item.get("end", 1)
            still = item.get("still", False)
            if "turn" in item or "move" in item:
                vector = at(item.get("move", [0, 0])) - at([0, 0])
                rotation = item.get("turn", {"pivot": [0, 0], "degrees": 0})
                pivot = at(rotation["pivot"])
                theta = -np.deg2rad(rotation["degrees"])
                fill = 0 if kind in ("path", "line") else 1 if kind == "arrow" else opacity
                original = obj.copy()

                def place(m, t, ref=original, d=vector, a=fill, angle=theta, p=pivot, solid=still):
                    reveal = 1 if solid else min(1, t * 12)
                    m.become(ref.copy().rotate(t * angle, about_point=p).shift(t * d))
                    m.set_stroke(opacity=reveal)
                    m.set_fill(opacity=a * reveal)

                self.move(obj, place, start, end)
            elif still and start == 0:
                self.add(obj)
            else:
                self.show(obj, start, start + (end - start) * 0.22)
