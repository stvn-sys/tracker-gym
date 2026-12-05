import { showAlert } from '../Dialog';

/** Resolves true when the user wants to add the food anyway. */
export const confirmAdd = (title: string, message: string) => new Promise<boolean>((resolve) => {
  showAlert(title, message, [
    { text: 'Cancel', style: 'cancel', onPress: () => resolve(false) },
    { text: 'Add anyway', onPress: () => resolve(true) },
  ]);
});

/** Asks a yes/no question; resolves true for Yes. */
export const askYesNo = (title: string, message?: string) => new Promise<boolean>((resolve) => {
  showAlert(title, message, [
    { text: 'No', onPress: () => resolve(false) },
    { text: 'Yes', onPress: () => resolve(true) },
  ]);
});
