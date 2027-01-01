/** How many layers a page has. Every item is on one of them; items from before layers are on layer 1 (index 0). */
export const LAYERS = 3;

/** Whether an item on `layer` is shown, given the layers that are hidden. */
export const shown = (layer: number | undefined, hidden: number[] | undefined): boolean => !(hidden ?? []).includes(layer ?? 0);
