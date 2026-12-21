import { createOptimizeHandler } from './workerUtils';
import { optimizeCantileverSlab } from '../components/cantileverSlabEngine';
import { optimizeFlatSlab } from '../components/flatSlabEngine';
import { optimizeWaffleSlab } from '../components/waffleSlabEngine';

type Engines = {
    cantilever: typeof optimizeCantileverSlab;
    flat: typeof optimizeFlatSlab;
    waffle: typeof optimizeWaffleSlab;
};
export type SlabKind = keyof Engines;
export type SlabResult<K extends SlabKind> = ReturnType<Engines[K]>;
export type SlabJob<K extends SlabKind = SlabKind> = {
    [P in K]: {
        type: 'optimize';
        kind: P;
        input: Parameters<Engines[P]>[0];
        params: Parameters<Engines[P]>[1];
    };
}[K];

createOptimizeHandler<SlabJob, SlabResult<SlabKind>>((job, _, progress) => {
    switch (job.kind) {
        case 'flat': return optimizeFlatSlab(job.input, job.params, undefined, progress);
        case 'cantilever': return optimizeCantileverSlab(job.input, job.params, 90, progress);
        case 'waffle': return optimizeWaffleSlab(job.input, job.params, 90, progress);
    }
});
