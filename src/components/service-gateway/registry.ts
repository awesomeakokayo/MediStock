import type { ServiceRegistry } from "./contract";
import { previewRegistry } from "./preview/preview-services";

/**
 * Wiring point for Track A's services.
 *
 * Register Track A's implementations in `trackA`, for example:
 *
 *   import { inventoryService, movementService } from "@/services";
 *   const trackA: ServiceRegistry = { inventory: inventoryService, movements: movementService };
 *
 * Until anything is registered, the app runs on PREVIEW DATA: the Round 2 design-study scenario in
 * ./preview, labelled "Preview data" in the shell. As soon as Track A registers any method, the
 * preview is switched off entirely (no mixing), and each method Track A hasn't provided yet shows
 * its own "not connected" state.
 */
const trackA: ServiceRegistry = {};

const hasTrackA = Object.values(trackA).some((group) => group && Object.keys(group).length > 0);

export const usingPreviewData = !hasTrackA;
export const registry: ServiceRegistry = hasTrackA ? trackA : previewRegistry;
