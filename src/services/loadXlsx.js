let xlsxPromise;

export default function loadXlsx() {
  if (!xlsxPromise) {
    xlsxPromise = import('xlsx')
      .then((module) => module.default || module)
      .catch((error) => {
        xlsxPromise = undefined;
        throw error;
      });
  }

  return xlsxPromise;
}
