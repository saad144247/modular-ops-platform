"use client";

import React from "react";
import { Building2, ShieldCheck } from "lucide-react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import type { OrganizationRecord, Role } from "@/lib/types";

interface OrganizationSwitcherProps {
  organizations: OrganizationRecord[];
  activeTenantId: string;
  activeRole: Role;
  onSelectTenant: (tenantId: string) => void;
  disabled?: boolean;
}

export function OrganizationSwitcher({
  organizations,
  activeTenantId,
  activeRole,
  onSelectTenant,
  disabled = false,
}: OrganizationSwitcherProps) {
  const currentOrg = organizations.find((org) => org.id === activeTenantId);

  return (
    <div className="flex flex-wrap items-center gap-3">
      <div className="flex items-center gap-2 text-xs font-medium text-slate-600">
        <Building2 className="h-4 w-4 text-blue-600" />
        <span>Tenant Scope</span>
      </div>

      <div className="w-64">
        <Select
          value={activeTenantId}
          onValueChange={onSelectTenant}
          disabled={disabled}
        >
          <SelectTrigger data-testid="org-switcher-select" aria-label="Organization Switcher">
            <SelectValue placeholder="Select organization">
              {currentOrg ? currentOrg.name : "Select organization"}
            </SelectValue>
          </SelectTrigger>
          <SelectContent>
            {organizations.map((org) => (
              <SelectItem key={org.id} value={org.id}>
                {org.name} ({org.region})
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <Badge variant="outline" className="gap-1.5" data-testid="active-role-badge">
        <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
        <span>Role: {activeRole}</span>
      </Badge>
    </div>
  );
}