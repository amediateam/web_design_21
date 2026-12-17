import {runtime} from '../config/runtime.js';
// TODO: inferred from build — deliberately fail closed until API contracts are recovered.
export async function generateCreative(){if(!runtime.networkEnabled) throw new Error('Generation unavailable: backend contract not recovered');throw new Error('Not implemented');}
