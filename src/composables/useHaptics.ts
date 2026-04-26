import { WebHaptics } from "web-haptics";

let instance: WebHaptics | null = null;

export function useHaptics() {
  if (!instance) {
    instance = new WebHaptics({
      debug: true,
      showSwitch: false,
    });
  }
  return instance;
}
