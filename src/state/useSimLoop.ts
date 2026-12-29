import { useEffect, useRef } from 'react';
import { SECONDS_PER_YEAR, SimClient, SPEED_OPTIONS } from './simClient';
import { setVisualTime, stepVisualClock } from './visualClock';
import { useAppStore } from './store';
import { MAX_YEAR, MIN_YEAR } from '../sim/types';

export function useSimLoop() {
  const clientRef = useRef<SimClient | null>(null);
  const accYearsRef = useRef(0);
  const fracRef = useRef(0.25);
  const visualTimeRef = useRef(0);

  const seed = useAppStore((s) => s.seed);
  const playing = useAppStore((s) => s.playing);
  const reverse = useAppStore((s) => s.reverse);
  const speedId = useAppStore((s) => s.speedId);
  const setSnapshot = useAppStore((s) => s.setSnapshot);
  const setSimReady = useAppStore((s) => s.setSimReady);
  const setYearFraction = useAppStore((s) => s.setYearFraction);
  const setPlaying = useAppStore((s) => s.setPlaying);

  useEffect(() => {
    const client = new SimClient(
      (snap) => {
        setSnapshot(snap);
        setSimReady(true);
      },
      (snap) => {
        setSnapshot(snap);
      }
    );
    clientRef.current = client;
    client.init(useAppStore.getState().seed, useAppStore.getState().interventions);

    return () => {
      client.dispose();
      clientRef.current = null;
    };
  }, [setSimReady, setSnapshot]);

  useEffect(() => {
    if (!playing) return;
    const speed = SPEED_OPTIONS.find((o) => o.id === speedId) ?? SPEED_OPTIONS[6]!;
    const dir = reverse ? -1 : 1;
    let last = performance.now();
    let lastUiFrac = 0;
    let raf = 0;

    const tick = (now: number) => {
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      const dYears = (dt * speed.simSecondsPerRealSecond * dir) / SECONDS_PER_YEAR;
      fracRef.current += dYears;
      accYearsRef.current += dYears;
      visualTimeRef.current = stepVisualClock(visualTimeRef.current, dt, true, reverse, speedId);
      setVisualTime(visualTimeRef.current);

      while (fracRef.current >= 1) fracRef.current -= 1;
      while (fracRef.current < 0) fracRef.current += 1;

      const whole = accYearsRef.current > 0 ? Math.floor(accYearsRef.current) : Math.ceil(accYearsRef.current);
      if (whole !== 0 && clientRef.current) {
        accYearsRef.current -= whole;
        const curYear = useAppStore.getState().snapshot?.year ?? MIN_YEAR;
        if ((curYear <= MIN_YEAR && whole < 0) || (curYear >= MAX_YEAR && whole > 0)) {
          setPlaying(false);
        } else {
          clientRef.current.stepYears(whole);
        }
      }

      if (now - lastUiFrac > 120) {
        lastUiFrac = now;
        setYearFraction(fracRef.current);
      }

      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing, reverse, speedId, setPlaying, setYearFraction]);

  useEffect(() => {
    const onKey = (ev: KeyboardEvent) => {
      if (ev.target instanceof HTMLInputElement || ev.target instanceof HTMLTextAreaElement || ev.target instanceof HTMLSelectElement) {
        return;
      }
      if (ev.code === 'Space') {
        ev.preventDefault();
        setPlaying(!useAppStore.getState().playing);
      } else if (ev.key === 'ArrowRight') {
        clientRef.current?.stepYears(ev.shiftKey ? 50 : 1);
      } else if (ev.key === 'ArrowLeft') {
        clientRef.current?.stepYears(ev.shiftKey ? -50 : -1);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [setPlaying]);

  return {
    jumpToYear: (year: number) => void clientRef.current?.jumpToYear(year),
    stepYears: (delta: number) => clientRef.current?.stepYears(delta),
    applyInterventions: (items: typeof useAppStore extends { getState: () => { interventions: infer T } } ? T : never) => {
      const targetYear = useAppStore.getState().snapshot?.year ?? MIN_YEAR;
      useAppStore.getState().setInterventions(items);
      clientRef.current?.setInterventions(items, targetYear);
    },
    resetWorld: (newSeed?: number, targetYear?: number) => {
      const s = newSeed ?? seed;
      useAppStore.getState().setSeed(s);
      clientRef.current?.reset(s, useAppStore.getState().interventions, targetYear);
    },
  };
}
