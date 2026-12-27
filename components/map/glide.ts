/** The share of a glide that is left at `x`, its rate times how long it has run (s): it sets off gently, then closes in like a damped spring. */
export const glideLeft = (x: number): number => (1 + x) * Math.exp(-x);

/** How fast the camera flies to an open floor and back, and the floor up to meet it (1/s): about 750 ms. */
export const FLIGHT_RATE = 9;
