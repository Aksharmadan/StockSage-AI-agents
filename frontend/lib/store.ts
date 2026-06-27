"use client";

// Minimal pub/sub so the global ParticleBackground can react to research activity
// without threading state through the server-rendered layout.

type Listener = (activity: number) => void;

let activity = 0; // 0 = calm, 1 = all agents firing
const listeners = new Set<Listener>();

export function setActivity(value: number) {
  activity = Math.max(0, Math.min(1, value));
  listeners.forEach((l) => l(activity));
}

export function getActivity() {
  return activity;
}

export function subscribeActivity(listener: Listener) {
  listeners.add(listener);
  listener(activity);
  return () => {
    listeners.delete(listener);
  };
}

// One-shot "burst" pulse used when a research run completes.
const burstListeners = new Set<() => void>();
export function triggerBurst() {
  burstListeners.forEach((l) => l());
}
export function subscribeBurst(listener: () => void) {
  burstListeners.add(listener);
  return () => {
    burstListeners.delete(listener);
  };
}
