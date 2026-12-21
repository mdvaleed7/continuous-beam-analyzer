import { useEffect, useRef, useState } from 'react';
import type { SlabJob, SlabKind, SlabResult } from '../workers/specialSlab.worker';
import type { WorkerOutbound } from '../workers/workerUtils';
import { useToast } from './ToastProvider';

export function useSlabSearch<K extends SlabKind>(input: SlabJob<K>['input'], params: SlabJob<K>['params']) {
    const { toast } = useToast();
    const active = useRef<Worker | null>(null);
    const [isOptimizing, setRunning] = useState(false);
    const [optProgress, setProgress] = useState({ done: 0, total: 0, feasible: 0 });
    const [optResult, setResult] = useState<SlabResult<K> | null>(null);

    useEffect(() => () => {
        // Discard jobs for an edited panel or sweep, including queued messages.
        if (active.current) {
            active.current.terminate();
            active.current = null;
            setRunning(false);
        }
    }, [input, params]);

    function search(job: SlabJob<K>, apply: (result: SlabResult<K>) => void) {
        active.current?.terminate();
        setResult(null);
        setProgress({ done: 0, total: 0, feasible: 0 });
        const worker = new Worker(new URL('../workers/specialSlab.worker.ts', import.meta.url));
        active.current = worker;
        setRunning(true);
        function finish() {
            worker.terminate();
            active.current = null;
            setRunning(false);
        }
        worker.onerror = () => {
            if (worker !== active.current) return;
            finish();
            toast('Slab optimization failed.', { type: 'error' });
        };
        worker.onmessage = ({ data }: MessageEvent<WorkerOutbound<SlabResult<K>>>) => {
            if (worker !== active.current) return;
            if (data.type === 'progress') return setProgress(data);
            finish();
            if (data.type === 'error') return toast(data.error, { type: 'error' });
            setResult(data.result);
            apply(data.result);
        };
        worker.postMessage(job);
    }

    return { isOptimizing, optProgress, optResult, search };
}
