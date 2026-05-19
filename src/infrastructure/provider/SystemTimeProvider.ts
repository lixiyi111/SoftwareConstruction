import type { TimeProvider } from '../../domain/index.js';

export class SystemTimeProvider implements TimeProvider {
  now(): Date {
    return new Date();
  }
}
