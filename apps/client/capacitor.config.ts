import { capacitorConfig } from './src/native/capacitorConfig';

// Spec 027: the config lives in src/native/capacitorConfig.ts, where it is unit-tested.
export default capacitorConfig(process.env);
