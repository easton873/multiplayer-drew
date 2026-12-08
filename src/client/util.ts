export function removeOptions(selectElement: HTMLSelectElement): void {
  for (let i = selectElement.options.length - 1; i >= 0; i--) {
    selectElement.remove(i);
  }
}
