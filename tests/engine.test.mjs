import test from "node:test";
import assert from "node:assert/strict";
import { applyEasing, createAnimator, evaluateKeyframes, findTrack, lerpValue } from "../src/engine/keyframes.ts";
import { formatTime, evaluateTextAnim, mapTimelineTime } from "../src/engine/animation/time.ts";
import { ASPECT_RATIOS, aspectValue, canvasSizeFor, resolutionFor } from "../src/lib/aspect.ts";

test("easing curves stay in range and hit their endpoints", () => {
  for (const easing of ["linear", "easeIn", "easeOut", "easeInOut", "cubicBezier"]) {
    assert.equal(applyEasing(easing, 0), 0, `${easing} at 0`);
    assert.ok(Math.abs(applyEasing(easing, 1) - 1) < 1e-6, `${easing} at 1`);
    for (const t of [0.1, 0.25, 0.5, 0.75, 0.9]) {
      const v = applyEasing(easing, t);
      assert.ok(v >= -1e-6 && v <= 1 + 1e-6, `${easing} at ${t} in range`);
    }
  }
  assert.equal(applyEasing("step", 0.99), 0);
  assert.equal(applyEasing("step", 1), 1);
});

test("lerpValue interpolates numbers and hex colours", () => {
  assert.equal(lerpValue(0, 10, 0.5), 5);
  assert.equal(lerpValue("#000000", "#ffffff", 0.5), "#808080");
  assert.equal(lerpValue("#ff0000", "#0000ff", 0), "#ff0000");
  assert.equal(lerpValue("#ff0000", "#0000ff", 1), "#0000ff");
  assert.equal(lerpValue("a", "b", 0.4), "a");
  assert.equal(lerpValue("a", "b", 1), "b");
});

test("evaluateKeyframes interpolates, clamps and respects the segment easing", () => {
  const kfs = [
    { id: "b", time: 2, value: 10, easing: "linear" },
    { id: "a", time: 0, value: 0, easing: "linear" },
    { id: "c", time: 4, value: 20, easing: "easeIn" },
  ];
  assert.equal(evaluateKeyframes([], 1, 7), 7);
  // Sorted internally: unsorted input still works.
  assert.equal(evaluateKeyframes(kfs, -1, 0), 0);
  assert.equal(evaluateKeyframes(kfs, 0, 0), 0);
  assert.equal(evaluateKeyframes(kfs, 1, 0), 5);
  assert.equal(evaluateKeyframes(kfs, 2, 0), 10);
  assert.equal(evaluateKeyframes(kfs, 3, 0), 15);
  assert.equal(evaluateKeyframes(kfs, 4, 0), 20);
  assert.equal(evaluateKeyframes(kfs, 99, 0), 20);

  const eased = [
    { id: "a", time: 0, value: 0, easing: "easeIn" },
    { id: "b", time: 1, value: 8, easing: "linear" },
  ];
  // easeIn is cubic: at the midpoint the value is 8 * 0.125 = 1.
  assert.equal(evaluateKeyframes(eased, 0.5, 0), 1);
});

test("createAnimator falls back to base values and skips hidden tracks", () => {
  const tracks = [
    {
      id: "t1",
      target: "param",
      property: "radius",
      label: "Radius",
      keyframes: [
        { id: "k1", time: 0, value: 2, easing: "linear" },
        { id: "k2", time: 2, value: 6, easing: "linear" },
      ],
    },
    {
      id: "t2",
      target: "camera",
      property: "orbit",
      label: "Orbit",
      hidden: true,
      keyframes: [
        { id: "k3", time: 0, value: 0, easing: "linear" },
        { id: "k4", time: 2, value: 90, easing: "linear" },
      ],
    },
  ];
  const val = createAnimator(tracks, 1);
  assert.equal(val("param", "radius", 3), 4);
  assert.equal(val("param", "missing", 3), 3);
  assert.equal(val("camera", "orbit", 15), 15);
  assert.equal(findTrack(tracks, "param", "radius")?.id, "t1");
  assert.equal(findTrack(tracks, "param", "nope"), undefined);
});

test("mapTimelineTime handles delay, speed, loop modes and reverse", () => {
  const base = { duration: 4, speed: 1, startDelay: 0, stagger: 0, easing: "linear", loop: "repeat", reverse: false };
  assert.deepEqual(mapTimelineTime(0, base), { t: 0, u: 0 });
  assert.equal(mapTimelineTime(-1, base).t, 0);
  // start delay
  const delayed = mapTimelineTime(2, { ...base, startDelay: 1 });
  assert.equal(delayed.t, 1);
  assert.equal(delayed.u, 0.25);
  // speed
  assert.equal(mapTimelineTime(1, { ...base, speed: 2 }).t, 2);
  // loop wraps
  assert.ok(Math.abs(mapTimelineTime(5, base).t - 1) < 1e-9);
  // ping-pong
  const pp = { ...base, loop: "pingpong" };
  assert.equal(mapTimelineTime(1, pp).t, 1);
  assert.equal(mapTimelineTime(4, pp).t, 4);
  assert.equal(mapTimelineTime(5, pp).t, 3);
  assert.equal(mapTimelineTime(7, pp).t, 1);
  // reverse
  const rev = { ...base, reverse: true };
  assert.ok(Math.abs(mapTimelineTime(1, rev).t - 3) < 1e-9);
  assert.equal(mapTimelineTime(0, rev).t, 0);
});

test("evaluateTextAnim is deterministic and bounded", () => {
  const none = evaluateTextAnim("none", 0.3, 8, 1, 0);
  assert.equal(none.opacity, 1);
  assert.equal(none.reveal, 1);

  const start = evaluateTextAnim("slideUp", 0, 8, 1, 0.5);
  assert.equal(start.opacity, 0);
  assert.ok(start.translateY > 60);

  const end = evaluateTextAnim("slideUp", 0.5, 8, 1, 0.5);
  assert.equal(end.opacity, 1);
  assert.ok(Math.abs(end.translateY) < 1e-6);

  const tw0 = evaluateTextAnim("typewriter", 0, 8, 1, 0);
  // 0.05 of an 8s loop = 0.4s into a 1s typewriter animation.
  const twMid = evaluateTextAnim("typewriter", 0.05, 8, 1, 0);
  assert.equal(evaluateTextAnim("typewriter", 0.5, 8, 1, 0).reveal, 1);
  assert.equal(tw0.reveal, 0);
  assert.ok(twMid.reveal > 0 && twMid.reveal < 1);

  const fadeOut = evaluateTextAnim("fadeOut", 1, 8, 1, 0);
  assert.ok(fadeOut.opacity < 0.01);

  for (const anim of ["fadeIn", "fadeOut", "slideUp", "slideDown", "scaleReveal", "blurReveal", "typewriter", "trackingReveal", "pop"]) {
    for (const u of [0, 0.01, 0.15, 0.5, 0.95, 1]) {
      const s = evaluateTextAnim(anim, u, 8, 1, 0.1);
      assert.ok(Number.isFinite(s.opacity) && s.opacity >= 0 && s.opacity <= 1, `${anim} opacity at ${u}`);
      assert.ok(s.reveal >= 0 && s.reveal <= 1, `${anim} reveal at ${u}`);
      assert.ok(Number.isFinite(s.scale) && Number.isFinite(s.blur), `${anim} numbers at ${u}`);
    }
  }
});

test("formatTime pads minutes, seconds and centiseconds", () => {
  assert.equal(formatTime(0), "00:00.00");
  assert.equal(formatTime(65.43), "01:05.43");
  assert.equal(formatTime(-5), "00:00.00");
});

test("aspect helpers return even, proportional output sizes", () => {
  assert.equal(ASPECT_RATIOS.length, 6);
  assert.ok(Math.abs(aspectValue("16:9") - 16 / 9) < 1e-9);
  assert.ok(Math.abs(aspectValue("9:16") - 9 / 16) < 1e-9);
  assert.equal(aspectValue("unknown"), 16 / 9);

  for (const a of ASPECT_RATIOS) {
    for (const res of ["720p", "1080p", "2K", "4K", "8K"]) {
      const { width, height } = resolutionFor(a.id, res);
      assert.equal(width % 2, 0, `${a.id} ${res} width even`);
      assert.equal(height % 2, 0, `${a.id} ${res} height even`);
      const expectedRatio = a.w / a.h;
      assert.ok(Math.abs(width / height - expectedRatio) / expectedRatio < 0.01, `${a.id} ${res} ratio`);
      assert.ok(width >= 2 && height >= 2);
    }
  }
  assert.deepEqual(resolutionFor("16:9", "1080p"), { width: 1920, height: 1080 });
  assert.deepEqual(resolutionFor("9:16", "1080p"), { width: 1080, height: 1920 });
  assert.deepEqual(resolutionFor("1:1", "1080p"), { width: 1920, height: 1920 });
  // Fallback for unknown presets.
  assert.deepEqual(resolutionFor("16:9", "nope"), { width: 1920, height: 1080 });

  const c = canvasSizeFor("16:9");
  assert.equal(c.width, 1920);
  assert.equal(c.height, 1080);
  const p = canvasSizeFor("9:16");
  assert.equal(p.height, 1080);
  assert.ok(p.width < 1080);
});
