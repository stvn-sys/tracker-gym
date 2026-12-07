/** The round "+" in the tab bar asks the Meals card to open food search. */
type Listener = () => void;
const listeners = new Set<Listener>();
export const onQuickAdd = (l: Listener) => { listeners.add(l); return () => { listeners.delete(l); }; };
export const requestQuickAdd = () => { for (const l of listeners) l(); };
