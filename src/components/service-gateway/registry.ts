import { localDemoRegistry } from "./local-demo-services";
import type { ServiceRegistry } from "./contract";

/**
 * The prototype uses the same service boundary planned for FastAPI, backed by IndexedDB for this
 * browser-only demo. The seeded challenge scenario is the starting dataset, not a remote backend.
 */
export const usingPreviewData = false;
export const registry: ServiceRegistry = localDemoRegistry;
