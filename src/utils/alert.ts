import { Alert as NativeAlert, Platform, type AlertButton } from "react-native";

export type DialogRequest = { id: number; title: string; message?: string; buttons: AlertButton[] };

let queue: DialogRequest[] = [];
let nextId = 1;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((listener) => listener());

/** Same call as React Native's Alert. Browsers have none, so there DialogHost shows it. */
export const Alert = {
  alert(title: string, message?: string, buttons?: AlertButton[]) {
    if (Platform.OS !== "web") {
      NativeAlert.alert(title, message, buttons);
      return;
    }
    queue = [...queue, { id: nextId++, title, message, buttons: buttons?.length ? buttons : [{ text: "OK" }] }];
    notify();
  },
};

export const dialogs = {
  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
  current: () => queue[0] ?? null,
  close(id: number) {
    queue = queue.filter((request) => request.id !== id);
    notify();
  },
};
