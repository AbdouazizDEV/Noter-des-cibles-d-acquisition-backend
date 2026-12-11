export class PersistenceError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'PersistenceError';
  }
}

export class DuplicateRecordError extends PersistenceError {
  constructor(message: string) {
    super(message);
    this.name = 'DuplicateRecordError';
  }
}
