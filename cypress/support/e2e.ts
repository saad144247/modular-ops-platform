// Global Cypress E2E support configuration for Modular Multi-Tenant Operations Platform
beforeEach(() => {
  cy.clearCookies();
  cy.clearLocalStorage();
});