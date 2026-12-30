let text: string | null = null;
let timer: ReturnType<typeof setTimeout> | undefined;
const listeners = new Set<() => void>();
const set = (next: string | null) => {
  text = next;
  listeners.forEach((listener) => listener());
};

/** Says that something worked, on whatever screen comes next. Goes away by itself. */
export function showNotice(message: string) {
  clearTimeout(timer);
  set(message);
  timer = setTimeout(() => set(null), 3500);
}

export const notices = {
  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
  current: () => text,
};
