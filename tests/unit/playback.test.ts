import { describe, expect, it } from "vitest";
import { createPlaybackMeter, pickSource } from "@/lib/playback";
import type { VideoSource } from "@/lib/types";

const webm = (height: number): VideoSource => ({ label: `${height}p`, height, type: "video/webm", src: `${height}.webm` });
const mov: VideoSource = { label: "360p", height: 360, type: "video/quicktime", src: "360.mov" };
const all = [webm(1080), webm(480), mov, webm(240)];
const yes = () => true;

describe("pickSource", () => {
  it("gives a large screen the sharpest version", () => {
    expect(pickSource(all, { height: 1080, pixelRatio: 1, saveData: false }, yes)?.height).toBe(1080);
  });
  it("does not send 1080p to a small screen", () => {
    expect(pickSource(all, { height: 390, pixelRatio: 2, saveData: false }, yes)?.height).toBe(480);
  });
  it("sends the smallest version to someone saving data", () => {
    expect(pickSource(all, { height: 1440, pixelRatio: 2, saveData: true }, yes)?.height).toBe(240);
  });
  it("falls back to the older format when WebM is unsupported", () => {
    expect(pickSource(all, { height: 900, pixelRatio: 1, saveData: false }, (t) => t !== "video/webm")).toBe(mov);
  });
  it("returns nothing when no version can play", () => {
    expect(pickSource(all, { height: 900, pixelRatio: 1, saveData: false }, () => false)).toBeUndefined();
  });
});

describe("createPlaybackMeter", () => {
  const setup = () => {
    let time = 0;
    return { meter: createPlaybackMeter(() => time), at: (t: number) => { time = t; } };
  };
  it("measures from the request to the first frame", () => {
    const { meter, at } = setup();
    at(100); meter.play(); at(850); meter.playing();
    expect(meter.read().startup).toBe(750);
  });
  it("leaves out time spent waiting for a click", () => {
    const { meter, at } = setup();
    meter.play(); at(50); meter.blocked(); at(9000); meter.play(); at(9200); meter.playing();
    expect(meter.read().startup).toBe(200);
  });
  it("counts stalls but not the first load or seeking", () => {
    const { meter, at } = setup();
    meter.waiting(false); meter.play(); at(100); meter.playing();
    meter.waiting(true); at(200); meter.playing();
    at(1000); meter.waiting(false); at(1400); meter.waiting(false); at(1600); meter.playing();
    expect(meter.read()).toEqual({ startup: 100, stalls: 1, stalledFor: 600 });
  });
});
