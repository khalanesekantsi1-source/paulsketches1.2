"use client";

import { useEffect, useRef, useState } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { PerspectiveCamera } from "three";
import { shouldWalk } from "@/lib/gallery/motion";
import { placeAt, type Plan } from "@/lib/gallery/plan";
import { useGallery } from "@/lib/gallery/store";
import { EYE_HEIGHT, Walker } from "@/lib/gallery/walker";
import { TAP_PIXELS } from "./artworks";

const METRES_PER_WHEEL_PIXEL = 0.006;
const FRAMES_BETWEEN_REPORTS = 12;

const reducedMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Turns input into movement, and is the only thing that moves the camera. */
export function Visitor({ plan }: { plan: Plan }) {
  const canvas = useThree((state) => state.gl.domElement);
  const size = useThree((state) => state.size);
  const invalidate = useThree((state) => state.invalidate);
  const frames = useRef(0);
  const [walker] = useState(() => {
    const { send, setVeiled, stage, here } = useGallery.getState();
    const resumeAt = stage === "inside" || stage === "viewing" ? here : undefined;
    const exit = () => useGallery.getState().setWalkedOut(true);
    return new Walker({ plan, screen: size, reducedMotion, send, setVeiled, exit, resumeAt });
  });

  useEffect(() => {
    walker.setPlan(plan);
    invalidate();
  }, [walker, plan, invalidate]);

  useEffect(() => {
    walker.setScreen({ width: size.width, height: size.height });
    invalidate();
  }, [walker, size.width, size.height, invalidate]);

  useEffect(() => {
    walker.follow(useGallery.getState());
    return useGallery.subscribe((state, previous) => {
      if (state.stage !== previous.stage || state.slug !== previous.slug) walker.follow(state);
      if (state.request && state.request !== previous.request) {
        if ("walkTo" in state.request) walker.walkTo(state.request.walkTo);
        else if ("through" in state.request) walker.passThrough(state.request.through);
        else walker.goTo(state.request.goTo);
      }
      invalidate();
    });
  }, [walker, invalidate]);

  useEffect(() => {
    const { learn } = useGallery.getState();
    let finger: { id: number; x: number; y: number; dragging: boolean } | null = null;

    const down = (event: PointerEvent) => {
      if (event.button === 0 && !finger) finger = { id: event.pointerId, x: event.clientX, y: event.clientY, dragging: false };
    };
    const move = (event: PointerEvent) => {
      if (finger?.id !== event.pointerId) return;
      const dx = event.clientX - finger.x, dy = event.clientY - finger.y;
      if (!finger.dragging && Math.hypot(dx, dy) < TAP_PIXELS) return;
      if (!finger.dragging) canvas.setPointerCapture(event.pointerId);
      finger = { id: event.pointerId, x: event.clientX, y: event.clientY, dragging: true };
      walker.drag(dx, dy);
      learn("look");
      invalidate();
    };
    const up = (event: PointerEvent) => {
      if (finger?.id === event.pointerId) finger = null;
    };
    const wheel = (event: WheelEvent) => {
      if (event.ctrlKey) return;
      event.preventDefault();
      const pixels = event.deltaY * (event.deltaMode === WheelEvent.DOM_DELTA_LINE ? 16 : 1);
      walker.scroll(pixels * METRES_PER_WHEEL_PIXEL);
      learn("walk");
      invalidate();
    };
    const keyDown = (event: KeyboardEvent) => {
      const { stage } = useGallery.getState();
      if ((stage !== "inside" && stage !== "viewing") || !shouldWalk(event)) return;
      event.preventDefault();
      walker.hold(event.key, true);
      learn(event.key === "ArrowLeft" || event.key === "ArrowRight" ? "look" : "walk");
      invalidate();
    };
    const keyUp = (event: KeyboardEvent) => walker.hold(event.key, false);
    const blur = () => {
      finger = null;
      walker.releaseKeys();
    };

    canvas.addEventListener("pointerdown", down);
    canvas.addEventListener("pointermove", move);
    // The press may end over a control rather than the canvas.
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
    canvas.addEventListener("wheel", wheel, { passive: false });
    window.addEventListener("keydown", keyDown);
    window.addEventListener("keyup", keyUp);
    window.addEventListener("blur", blur);
    return () => {
      canvas.removeEventListener("pointerdown", down);
      canvas.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
      canvas.removeEventListener("wheel", wheel);
      window.removeEventListener("keydown", keyDown);
      window.removeEventListener("keyup", keyUp);
      window.removeEventListener("blur", blur);
    };
  }, [walker, canvas, invalidate]);

  useFrame(({ camera }, delta) => {
    // Nobody walks in until the doors are open.
    const { stage, doorsOpen } = useGallery.getState();
    const waiting = stage === "entering" && !doorsOpen;
    // A long gap means the tab was hidden or the scene was loading: don't leap ahead.
    const moving = !waiting && walker.update(Math.min(delta, 0.05));
    const { x, z, heading, pitch, shift, side } = walker.eye;
    camera.position.set(x, EYE_HEIGHT, z);
    camera.rotation.set(pitch, -heading, 0, "YXZ");
    if (camera instanceof PerspectiveCamera) {
      const { width, height } = size;
      camera.fov = walker.fov;
      camera.setViewOffset(width, height, (side * width) / 2, (shift * height) / 2, width, height);
    }

    frames.current++;
    // Drawing stops when nothing moves, so the last frame always reports.
    if (!moving || frames.current % FRAMES_BETWEEN_REPORTS === 0) {
      const { place, here, setWhereabouts } = useGallery.getState();
      const now = placeAt(plan, walker.eye);
      if (now !== place || Math.hypot(here.x - x, here.z - z) > 0.1) setWhereabouts(now, { x, z });
    }
    if (moving) invalidate();
  });

  return null;
}
