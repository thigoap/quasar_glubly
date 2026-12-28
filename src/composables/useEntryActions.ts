import { reactive, ref } from 'vue';
import { t } from '@/i18n';
import { useHydrationStore } from '@/stores/hydration';
import type { WaterEntry } from '@/types/models';
import { formatMlValue } from '@/utils/format';

export interface EntrySubmitPayload {
  amountMl: number;
  consumedAt: Date;
}

/**
 * Shared add/edit/delete/undo workflow for the dashboard and history pages.
 * All operations go through the hydration store, which writes locally first.
 */
export function useEntryActions() {
  const hydration = useHydrationStore();
  const dialogOpen = ref(false);
  const editingEntry = ref<WaterEntry | null>(null);
  const snackbar = reactive({
    show: false,
    message: '',
    undoEntryId: null as string | null,
  });

  function notify(message: string, undoEntryId: string | null = null): void {
    snackbar.message = message;
    snackbar.undoEntryId = undoEntryId;
    snackbar.show = true;
  }

  async function quickAdd(amountMl: number): Promise<void> {
    const entry = await hydration.addEntry(amountMl);
    if (entry) notify(t('home.added_snackbar', { amount: formatMlValue(entry.amountMl) }));
  }

  function openCustomAdd(): void {
    editingEntry.value = null;
    dialogOpen.value = true;
  }

  function openEdit(entry: WaterEntry): void {
    editingEntry.value = entry;
    dialogOpen.value = true;
  }

  async function submitEntry(payload: EntrySubmitPayload): Promise<void> {
    if (editingEntry.value) {
      const updated = await hydration.updateEntry(editingEntry.value.id, payload);
      if (updated) {
        dialogOpen.value = false;
        notify(t('home.updated_snackbar'));
      }
      return;
    }

    const entry = await hydration.addEntry(payload.amountMl, payload.consumedAt);
    if (entry) {
      dialogOpen.value = false;
      notify(t('home.added_snackbar', { amount: formatMlValue(entry.amountMl) }));
    }
  }

  async function deleteEntry(entry: WaterEntry): Promise<void> {
    const deleted = await hydration.deleteEntry(entry.id);
    if (deleted) notify(t('home.deleted_snackbar'), deleted.id);
  }

  async function undoDelete(): Promise<void> {
    if (!snackbar.undoEntryId) return;
    await hydration.restoreEntry(snackbar.undoEntryId);
    snackbar.undoEntryId = null;
    snackbar.show = false;
  }

  return {
    dialogOpen,
    editingEntry,
    snackbar,
    quickAdd,
    openCustomAdd,
    openEdit,
    submitEntry,
    deleteEntry,
    undoDelete,
  };
}
