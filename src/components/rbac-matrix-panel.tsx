"use client";

import React from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ROLE_PERMISSIONS, PERMISSION_DESCRIPTIONS } from "@/lib/rbac";
import type { Permission, Role } from "@/lib/types";

interface RbacMatrixPanelProps {
  currentRole: Role;
}

const ALL_PERMISSIONS: Permission[] = [
  "workflow:read",
  "workflow:trigger",
  "workflow:manage",
  "job:read",
  "rbac:read",
];

const ROLES: Role[] = ["ADMIN", "MANAGER", "MEMBER"];

export function RbacMatrixPanel({ currentRole }: RbacMatrixPanelProps) {
  return (
    <Card data-testid="rbac-matrix-card">
      <CardHeader>
        <CardTitle>RBAC Permission Matrix</CardTitle>
        <CardDescription>
          Role permissions enforced on every API mutation and background job enqueue request.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                <th className="py-2 pr-4 font-semibold">Permission</th>
                {ROLES.map((role) => (
                  <th key={role} className="px-3 py-2 text-center font-semibold">
                    {role}
                    {currentRole === role ? " (Active)" : ""}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {ALL_PERMISSIONS.map((perm) => (
                <tr key={perm}>
                  <td className="py-2.5 pr-4">
                    <div className="font-mono text-xs font-medium text-slate-900">{perm}</div>
                    <div className="text-xs text-slate-500">{PERMISSION_DESCRIPTIONS[perm]}</div>
                  </td>
                  {ROLES.map((role) => {
                    const allowed = ROLE_PERMISSIONS[role].includes(perm);
                    return (
                      <td key={role} className="px-3 py-2.5 text-center">
                        <Badge variant={allowed ? "success" : "secondary"}>
                          {allowed ? "ALLOW" : "DENY"}
                        </Badge>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </CardContent>
    </Card>
  );
}