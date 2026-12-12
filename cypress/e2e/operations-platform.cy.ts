describe("Modular Multi-Tenant Operations & Workflow Platform", () => {
  const loginAsTenant = (email: string, password: string, tenantId: string) => {
    cy.request({
      method: "POST",
      url: "/api/auth/login",
      body: {
        email,
        password,
        tenantId,
      },
    }).then((response) => {
      expect(response.status).to.eq(200);
      expect(response.body.token).to.be.a("string").and.not.be.empty;

      cy.visit("/", {
        onBeforeLoad(win) {
          win.localStorage.setItem("ops_auth_token", response.body.token);
          win.localStorage.setItem("ops_active_tenant_id", tenantId);
        },
      });
    });
  };

  it("loads the operations dashboard with strict tenant isolation and operational metrics", () => {
    loginAsTenant(
      "admin@acme-ops.io",
      "AdminPass123!",
      "11111111-1111-4111-8111-111111111111"
    );

    cy.contains("Modular Multi-Tenant Operations").should("be.visible");
    cy.contains("Acme Global Operations").should("be.visible");
    cy.contains("Ledger Reconciliation Batch").should("be.visible");
    cy.contains("Northwind Logistics").should("not.exist");
  });

  it("switches organization context and isolates rows to the selected tenant", () => {
    loginAsTenant(
      "admin@acme-ops.io",
      "AdminPass123!",
      "11111111-1111-4111-8111-111111111111"
    );

    cy.get('[data-testid="org-switcher-select"]').click();
    cy.contains('[role="option"]', "Northwind Logistics").click();

    cy.contains("Northwind Logistics").should("be.visible");
    cy.contains("Fleet Telemetry Sync").should("be.visible");
    cy.contains("Ledger Reconciliation Batch").should("not.exist");
  });

  it("enforces RBAC permissions when triggering background workflows", () => {
    // Member role can view workflows but cannot trigger execution
    loginAsTenant(
      "member@acme-ops.io",
      "MemberPass123!",
      "11111111-1111-4111-8111-111111111111"
    );

    cy.get('[data-testid^="trigger-workflow-"]').first().should("be.disabled");

    // Switch to Admin role and trigger a background job
    loginAsTenant(
      "admin@acme-ops.io",
      "AdminPass123!",
      "11111111-1111-4111-8111-111111111111"
    );

    cy.get('[data-testid^="trigger-workflow-"]').first().should("not.be.disabled").click();
    cy.contains("QUEUED").should("be.visible");
  });

  it("rejects unauthorized cross-tenant requests with 403 Forbidden", () => {
    cy.request({
      method: "POST",
      url: "/api/auth/login",
      body: {
        email: "member@acme-ops.io",
        password: "MemberPass123!",
        tenantId: "11111111-1111-4111-8111-111111111111",
      },
    }).then((loginRes) => {
      const token = loginRes.body.token as string;
      const otherTenantId = "22222222-2222-4222-8222-222222222222";

      cy.request({
        method: "GET",
        url: `/api/workflows?tenantId=${otherTenantId}`,
        headers: {
          Authorization: `Bearer ${token}`,
          "x-tenant-id": otherTenantId,
        },
        failOnStatusCode: false,
      }).then((res) => {
        expect(res.status).to.eq(403);
      });
    });
  });
});