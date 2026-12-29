import { useEffect, useRef } from 'react';
import { SimClient } from '../state/simClient';
import { useAppStore } from '../state/store';
import { MIN_YEAR, type SimIntervention } from '../sim/types';

export function useCompareWorker(seed: number) {
  const ref = useRef<SimClient | null>(null);
  const compareMode = useAppStore((s) => s.compareMode);
  const snapshotYear = useAppStore((s) => s.snapshot?.year);
  const setCompareState = useAppStore((s) => s.setCompareState);

  useEffect(() => {
    return () => {
      ref.current?.dispose();
      ref.current = null;
    };
  }, []);

  useEffect(() => {
    if (compareMode && typeof snapshotYear === 'number' && ref.current) {
      void ref.current.jumpToYear(snapshotYear);
    }
  }, [compareMode, snapshotYear]);

  const forkCompare = (nextInterventions: SimIntervention[]) => {
    const targetYear = useAppStore.getState().snapshot?.year ?? MIN_YEAR;
    setCompareState(true, nextInterventions, null);
    if (!ref.current) {
      ref.current = new SimClient(
        (readySnap) => {
          setCompareState(true, nextInterventions, readySnap);
          void ref.current?.jumpToYear(targetYear);
        },
        (nextSnap) => {
          setCompareState(true, nextInterventions, nextSnap);
        }
      );
      ref.current.init(seed, nextInterventions);
    } else {
      ref.current.setInterventions(nextInterventions, targetYear);
    }
  };

  const exitCompare = () => {
    setCompareState(false, [], null);
  };

  return { forkCompare, exitCompare };
}
