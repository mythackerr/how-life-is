import { computed } from "vue";
import * as store from "../store/dataStore";
import type { ChipTemplate } from "../types";

export function useChipTemplates() {
  const templates = computed<readonly ChipTemplate[]>(() => {
    store.version.value;
    return [...store.getTemplates()];
  });

  function add(icon: string, label: string) {
    store.addTemplate(icon, label);
  }

  function update(id: string, icon: string, label: string) {
    store.updateTemplate(id, icon, label);
  }

  function remove(id: string) {
    store.removeTemplate(id);
  }

  return { templates, add, update, remove };
}
