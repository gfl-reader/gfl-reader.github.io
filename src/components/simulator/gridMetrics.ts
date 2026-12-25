/**
 * Shared geometry for the fixed-grid storyline chart and its edge router.
 * Kept in a tiny module so the router and the layout can both use the same
 * rhythm without importing each other's implementation.
 */
/** Rendered .story-node box height: 20px content + 8px padding + 2px borders. */
export const NODE_HEIGHT = 30;
/** Tight but non-touching row rhythm: 30px box + 28px gap. */
export const ROW_PITCH = 58;
/** Clear horizontal gap between the widest boxes of adjacent columns. */
export const COLUMN_GAP = 32;
