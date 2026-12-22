import { interpolate } from "remotion";

/** 範囲外で値を止める interpolate */
export const ramp = (x: number, input: [number, number], output: [number, number]) =>
  input[1] <= input[0]
    ? output[1]
    : interpolate(x, input, output, { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
