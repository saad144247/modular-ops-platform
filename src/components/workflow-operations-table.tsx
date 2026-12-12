"use client";

import React from "react";
import { Play, Clock, Activity } from "lucide-react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { BackgroundJobRecord, WorkflowRecord, WorkflowStatus } from "@/lib/types";

interface WorkflowOperationsTableProps {
  workflows: WorkflowRecord[];
  jobs: BackgroundJobRecord[];
  canTrigger: boolean;
  triggeringWorkflowId: string | null;
  onTriggerWorkflow: (workflowId: string) => void;
}

function statusBadgeVariant(status: WorkflowStatus) {
  switch (status) {
    case "COMPLETED":
      return "success";
    case "QUEUED":
    case "RUNNING":
      return "warning";
    case "FAILED":
      return "danger";
    default:
      return "secondary";
  }
}

export function WorkflowOperationsTable({
  workflows,
  jobs,
  canTrigger,
  triggeringWorkflowId,
  onTriggerWorkflow,
}: WorkflowOperationsTableProps) {
  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between gap-4">
            <div>
              <CardTitle>Tenant Operational Workflows</CardTitle>
              <CardDescription>
                Filtered strictly by active tenant_id with indexed lookup paths.
              </CardDescription>
            </div>
            <Badge variant="outline" className="gap-1">
              <Activity className="h-3.5 w-3.5 text-blue-600" />
              <span>{workflows.length} Workflows</span>
            </Badge>
          </div>
        </CardHeader>
        <CardContent>
          <Table data-testid="workflows-table">
            <TableHeader>
              <TableRow>
                <TableHead>Workflow</TableHead>
                <TableHead>Domain</TableHead>
                <TableHead>Schedule</TableHead>
                <TableHead>Query / Run Latency</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Background Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {workflows.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="py-8 text-center text-slate-500">
                    No operational workflows found for this organization scope.
                  </TableCell>
                </TableRow>
              ) : (
                workflows.map((wf) => {
                  const isTriggering = triggeringWorkflowId === wf.id;
                  return (
                    <TableRow key={wf.id} data-testid={`workflow-row-${wf.id}`}>
                      <TableCell className="font-medium text-slate-900">{wf.name}</TableCell>
                      <TableCell>{wf.category}</TableCell>
                      <TableCell className="font-mono text-xs text-slate-600">
                        {wf.schedule_cron}
                      </TableCell>
                      <TableCell className="font-mono text-xs text-slate-700">
                        {wf.last_duration_ms} ms
                      </TableCell>
                      <TableCell>
                        <Badge variant={statusBadgeVariant(wf.status)}>{wf.status}</Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        <Button
                          size="sm"
                          variant="default"
                          disabled={!canTrigger || isTriggering}
                          data-testid={`trigger-workflow-${wf.id}`}
                          onClick={() => onTriggerWorkflow(wf.id)}
                          title={
                            canTrigger
                              ? "Enqueue asynchronous job"
                              : "Requires ADMIN or MANAGER role"
                          }
                        >
                          <Play className="h-3.5 w-3.5" />
                          <span>{isTriggering ? "Queueing..." : "Run Job"}</span>
                        </Button>
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Background Job Execution Queue</CardTitle>
          <CardDescription>
            Asynchronous worker executions scoped to the active organization.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Table data-testid="jobs-table">
            <TableHeader>
              <TableRow>
                <TableHead>Job ID</TableHead>
                <TableHead>Workflow</TableHead>
                <TableHead>Attempts</TableHead>
                <TableHead>Execution Time</TableHead>
                <TableHead>State</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {jobs.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} className="py-6 text-center text-slate-500">
                    No background jobs recorded yet for this tenant.
                  </TableCell>
                </TableRow>
              ) : (
                jobs.map((job) => (
                  <TableRow key={job.id}>
                    <TableCell className="font-mono text-xs text-slate-600">
                      {job.id.slice(0, 8)}...
                    </TableCell>
                    <TableCell className="font-medium text-slate-900">
                      {job.workflow_name ?? job.workflow_id.slice(0, 8)}
                    </TableCell>
                    <TableCell className="font-mono text-xs">{job.attempts}</TableCell>
                    <TableCell className="font-mono text-xs">
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3.5 w-3.5 text-slate-400" />
                        {job.execution_ms !== null ? `${job.execution_ms} ms` : "Pending"}
                      </span>
                    </TableCell>
                    <TableCell>
                      <Badge variant={statusBadgeVariant(job.status)}>{job.status}</Badge>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}