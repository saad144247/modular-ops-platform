"use client";

import React, { useCallback, useEffect, useState } from "react";
import { RefreshCw, Lock, Layers } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { OrganizationSwitcher } from "./organization-switcher";
import { WorkflowOperationsTable } from "./workflow-operations-table";
import { RbacMatrixPanel } from "./rbac-matrix-panel";
import { hasPermission } from "@/lib/rbac";
import type {
  BackgroundJobRecord,
  OrganizationRecord,
  Role,
  WorkflowRecord,
} from "@/lib/types";

const TOKEN_STORAGE_KEY = "ops_auth_token";
const TENANT_STORAGE_KEY = "ops_active_tenant_id";

const DEMO_ACCOUNTS = [
  {
    label: "Admin (Acme Ops)",
    email: "admin@acme-ops.io",
    password: "AdminPass123!",
    tenantId: "11111111-1111-4111-8111-111111111111",
  },
  {
    label: "Manager (Acme Ops)",
    email: "manager@acme-ops.io",
    password: "ManagerPass123!",
    tenantId: "11111111-1111-4111-8111-111111111111",
  },
  {
    label: "Member (Acme Ops)",
    email: "member@acme-ops.io",
    password: "MemberPass123!",
    tenantId: "11111111-1111-4111-8111-111111111111",
  },
];

export function DashboardShell() {
  const [token, setToken] = useState<string | null>(null);
  const [activeTenantId, setActiveTenantId] = useState<string>(
    "11111111-1111-4111-8111-111111111111"
  );
  const [activeRole, setActiveRole] = useState<Role>("ADMIN");
  const [userEmail, setUserEmail] = useState<string>("");
  const [organizations, setOrganizations] = useState<OrganizationRecord[]>([]);
  const [workflows, setWorkflows] = useState<WorkflowRecord[]>([]);
  const [jobs, setJobs] = useState<BackgroundJobRecord[]>([]);
  const [queryLatencyMs, setQueryLatencyMs] = useState<number>(12);
  const [loading, setLoading] = useState<boolean>(false);
  const [triggeringWorkflowId, setTriggeringWorkflowId] = useState<string | null>(null);
  const [bannerMessage, setBannerMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [emailInput, setEmailInput] = useState("admin@acme-ops.io");
  const [passwordInput, setPasswordInput] = useState("AdminPass123!");

  const loadTenantWorkspace = useCallback(
    async (authToken: string, tenantId: string) => {
      setLoading(true);
      setErrorMessage(null);
      const started = performance.now();

      try {
        const headers: HeadersInit = {
          Authorization: `Bearer ${authToken}`,
          "x-tenant-id": tenantId,
        };

        const [orgsRes, wfRes, jobsRes] = await Promise.all([
          fetch("/api/organizations", { headers, cache: "no-store" }),
          fetch(`/api/workflows?tenantId=${encodeURIComponent(tenantId)}`, {
            headers,
            cache: "no-store",
          }),
          fetch(`/api/jobs?tenantId=${encodeURIComponent(tenantId)}`, {
            headers,
            cache: "no-store",
          }),
        ]);

        if (!orgsRes.ok || !wfRes.ok || !jobsRes.ok) {
          const errPayload = await wfRes.json().catch(() => ({}));
          throw new Error(errPayload.error ?? "Failed to load tenant workspace data.");
        }

        const orgsJson = await orgsRes.json();
        const wfJson = await wfRes.json();
        const jobsJson = await jobsRes.json();

        const orgList: OrganizationRecord[] = orgsJson.organizations ?? [];
        const currentOrg = orgList.find((o) => o.id === tenantId);
        if (currentOrg) {
          setActiveRole(currentOrg.role);
        }

        setOrganizations(orgList);
        setWorkflows(wfJson.workflows ?? []);
        setJobs(jobsJson.jobs ?? []);
        setQueryLatencyMs(Math.max(4, Math.round(performance.now() - started)));
      } catch (err) {
        setErrorMessage(err instanceof Error ? err.message : "Unexpected workspace load error.");
      } finally {
        setLoading(false);
      }
    },
    []
  );

  const authenticate = useCallback(
    async (email: string, password: string, preferredTenantId?: string) => {
      setLoading(true);
      setErrorMessage(null);
      setBannerMessage(null);

      try {
        const res = await fetch("/api/auth/login", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            email,
            password,
            tenantId: preferredTenantId ?? activeTenantId,
          }),
        });

        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error ?? "Authentication failed.");
        }

        const jwtToken: string = data.token;
        const resolvedTenantId: string = data.user.tenantId;
        const resolvedRole: Role = data.user.role;

        window.localStorage.setItem(TOKEN_STORAGE_KEY, jwtToken);
        window.localStorage.setItem(TENANT_STORAGE_KEY, resolvedTenantId);

        setToken(jwtToken);
        setActiveTenantId(resolvedTenantId);
        setActiveRole(resolvedRole);
        setUserEmail(data.user.email);

        await loadTenantWorkspace(jwtToken, resolvedTenantId);
      } catch (err) {
        setErrorMessage(err instanceof Error ? err.message : "Login failed.");
      } finally {
        setLoading(false);
      }
    },
    [activeTenantId, loadTenantWorkspace]
  );

  useEffect(() => {
    const savedToken = window.localStorage.getItem(TOKEN_STORAGE_KEY);
    const savedTenant = window.localStorage.getItem(TENANT_STORAGE_KEY);

    if (savedToken) {
      const targetTenant = savedTenant || "11111111-1111-4111-8111-111111111111";
      setToken(savedToken);
      setActiveTenantId(targetTenant);
      void loadTenantWorkspace(savedToken, targetTenant);
    }
  }, [loadTenantWorkspace]);

  const handleSelectTenant = async (nextTenantId: string) => {
    if (!token) return;
    setBannerMessage(null);
    setErrorMessage(null);

    const res = await fetch("/api/auth/login", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        email: userEmail || emailInput,
        password: passwordInput,
        tenantId: nextTenantId,
      }),
    });

    if (res.ok) {
      const switched = await res.json();
      window.localStorage.setItem(TOKEN_STORAGE_KEY, switched.token);
      window.localStorage.setItem(TENANT_STORAGE_KEY, nextTenantId);
      setToken(switched.token);
      setActiveTenantId(nextTenantId);
      setActiveRole(switched.user.role);
      await loadTenantWorkspace(switched.token, nextTenantId);
    } else {
      setActiveTenantId(nextTenantId);
      window.localStorage.setItem(TENANT_STORAGE_KEY, nextTenantId);
      await loadTenantWorkspace(token, nextTenantId);
    }
  };

  const handleTriggerWorkflow = async (workflowId: string) => {
    if (!token) return;
    setTriggeringWorkflowId(workflowId);
    setBannerMessage(null);
    setErrorMessage(null);

    try {
      const res = await fetch(`/api/workflows/${encodeURIComponent(workflowId)}/trigger`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
          "x-tenant-id": activeTenantId,
        },
        body: JSON.stringify({
          tenantId: activeTenantId,
          payload: { triggeredFrom: "ops-dashboard" },
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error ?? "Unable to enqueue background job.");
      }

      setBannerMessage(`Background job ${data.job.id.slice(0, 8)}... enqueued with status QUEUED.`);
      await loadTenantWorkspace(token, activeTenantId);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : "Workflow trigger failed.");
    } finally {
      setTriggeringWorkflowId(null);
    }
  };

  if (!token) {
    return (
      <div className="mx-auto flex min-h-screen max-w-xl items-center px-4 py-12">
        <Card className="w-full">
          <CardHeader>
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-blue-600">
              <Lock className="h-4 w-4" />
              <span>JWT & OAuth2 Tenant Gateway</span>
            </div>
            <CardTitle className="text-xl">Modular Multi-Tenant Operations</CardTitle>
            <CardDescription>
              Sign in to issue a tenant- and role-scoped JWT token verified on every API call.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {errorMessage ? (
              <div className="rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
                {errorMessage}
              </div>
            ) : null}

            <form
              onSubmit={(e) => {
                e.preventDefault();
                void authenticate(emailInput, passwordInput, activeTenantId);
              }}
              className="space-y-3"
            >
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">Email</label>
                <input
                  type="email"
                  value={emailInput}
                  onChange={(e) => setEmailInput(e.target.value)}
                  className="h-9 w-full rounded-md border border-slate-300 px-3 text-sm"
                  required
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">Password</label>
                <input
                  type="password"
                  value={passwordInput}
                  onChange={(e) => setPasswordInput(e.target.value)}
                  className="h-9 w-full rounded-md border border-slate-300 px-3 text-sm"
                  required
                />
              </div>
              <Button type="submit" className="w-full" disabled={loading}>
                {loading ? "Authenticating..." : "Sign In with Scoped Token"}
              </Button>
            </form>

            <div className="border-t border-slate-200 pt-4">
              <div className="mb-2 text-xs font-medium text-slate-500">Quick Seeded Roles</div>
              <div className="flex flex-wrap gap-2">
                {DEMO_ACCOUNTS.map((acc) => (
                  <Button
                    key={acc.email}
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setEmailInput(acc.email);
                      setPasswordInput(acc.password);
                      void authenticate(acc.email, acc.password, acc.tenantId);
                    }}
                  >
                    {acc.label}
                  </Button>
                ))}
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  const canTrigger = hasPermission(activeRole, "workflow:trigger");

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
      <header className="flex flex-col justify-between gap-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm lg:flex-row lg:items-center">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Layers className="h-5 w-5 text-blue-600" />
            <h1 className="text-lg font-bold tracking-tight text-slate-900">
              Modular Multi-Tenant Operations
            </h1>
            <Badge variant="secondary">Row-Level Tenant Isolation</Badge>
          </div>
          <p className="text-xs text-slate-500">
            Authenticated as {userEmail || emailInput} · Workspace fetch: {queryLatencyMs} ms
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <OrganizationSwitcher
            organizations={organizations}
            activeTenantId={activeTenantId}
            activeRole={activeRole}
            onSelectTenant={handleSelectTenant}
            disabled={loading}
          />
          <Button
            variant="outline"
            size="sm"
            onClick={() => void loadTenantWorkspace(token, activeTenantId)}
            disabled={loading}
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>Refresh</span>
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              window.localStorage.removeItem(TOKEN_STORAGE_KEY);
              window.localStorage.removeItem(TENANT_STORAGE_KEY);
              setToken(null);
            }}
          >
            Sign Out
          </Button>
        </div>
      </header>

      {bannerMessage ? (
        <div
          role="status"
          className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800"
        >
          {bannerMessage}
        </div>
      ) : null}

      {errorMessage ? (
        <div
          role="alert"
          className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800"
        >
          {errorMessage}
        </div>
      ) : null}

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <div className="xl:col-span-2">
          <WorkflowOperationsTable
            workflows={workflows}
            jobs={jobs}
            canTrigger={canTrigger}
            triggeringWorkflowId={triggeringWorkflowId}
            onTriggerWorkflow={handleTriggerWorkflow}
          />
        </div>
        <div className="xl:col-span-1">
          <RbacMatrixPanel currentRole={activeRole} />
        </div>
      </div>
    </div>
  );
}