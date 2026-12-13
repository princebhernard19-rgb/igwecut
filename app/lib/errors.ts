/** The project was saved from another tab or device after this one loaded it. */
export class StaleError extends Error {
  constructor() {
    super('This project was changed somewhere else.');
    this.name = 'StaleError';
  }
}
