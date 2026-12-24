import { expect, it } from "vitest";
import { clock, minutes } from "@/lib/format";

it("writes times the way players do", () => {
  expect([0, 9, 151.9, 3725, NaN].map(clock)).toEqual(["0:00", "0:09", "2:31", "1:02:05", "0:00"]);
});
it("never says a film is 0 minutes long", () => {
  expect([12, 237, 1018].map(minutes)).toEqual(["1 min", "4 min", "17 min"]);
});
