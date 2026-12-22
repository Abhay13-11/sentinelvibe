// Replaceable AI provider interface (PRD 15.6)
export class AIProvider {
  get name() {
    throw new Error('AIProvider.name must be implemented.');
  }

  get model() {
    throw new Error('AIProvider.model must be implemented.');
  }

  isConfigured() {
    return false;
  }

  // eslint-disable-next-line no-unused-vars
  async analyzeFinding(_payload) {
    throw new Error('AIProvider.analyzeFinding must be implemented.');
  }
}
