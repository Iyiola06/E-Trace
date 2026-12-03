'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowUpRight,
  FileCheck2,
  GitCommitHorizontal,
  Info,
} from 'lucide-react';
import {
  Candidate,
  ExtractedFigure,
  ResultDocument,
  ResultEvent,
} from '@/lib/data/types';
import { STAGE_LABELS } from '@/lib/verification/engine';
import { VerificationAlert } from '@/lib/verification/types';
import { HashChip } from './ui';

interface GraphNode {
  id: string;
  kind: 'document' | 'claim' | 'event';
  x: number;
  y: number;
  title: string;
  subtitle: string;
  tone: 'verified' | 'discrepancy' | 'critical' | 'evidence' | 'neutral';
  doc?: ResultDocument;
  claim?: ExtractedFigure;
  alert?: VerificationAlert;
  event?: ResultEvent;
}

interface GraphEdge {
  id: string;
  from: GraphNode;
  to: GraphNode;
  tone: 'verified' | 'discrepancy' | 'evidence' | 'neutral';
  dashed?: boolean;
  label?: string;
}

const NODE_WIDTH = 216;
const NODE_HEIGHT = 64;

function toneStroke(tone: GraphNode['tone'] | GraphEdge['tone']): string {
  switch (tone) {
    case 'verified':
      return 'var(--accent-verified)';
    case 'discrepancy':
      return 'var(--accent-discrepancy)';
    case 'critical':
      return 'var(--accent-critical)';
    case 'evidence':
      return 'var(--accent-evidence)';
    default:
      return 'var(--border-hairline)';
  }
}

export function EvidenceRelationshipGraph({
  documents,
  claims,
  events,
  alerts,
  candidates,
}: {
  documents: ResultDocument[];
  claims: ExtractedFigure[];
  events: ResultEvent[];
  alerts: VerificationAlert[];
  candidates: Candidate[];
}) {
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);

  const { nodes, edges, svgHeight } = useMemo(() => {
    const builtNodes: GraphNode[] = [];
    const builtEdges: GraphEdge[] = [];

    const docSlice = documents.slice(0, 6);

    // Pick representative claims: any superseded + superseding claims, plus Cand A / Cand B / total across stages
    const prioritizedClaims = claims
      .filter(
        (c) =>
          Boolean(c.supersedesClaimId) ||
          claims.some((other) => other.supersedesClaimId === c.id) ||
          c.candidateId === 'cand-a' ||
          c.candidateId === 'cand-b' ||
          c.field === 'total_votes_cast'
      )
      .slice(0, 7);

    // Combine deterministic alerts + unit events for column 3
    const rightItems: Array<
      | { type: 'alert'; alert: VerificationAlert }
      | { type: 'event'; event: ResultEvent }
    > = [
      ...alerts.slice(0, 4).map((alert) => ({ type: 'alert' as const, alert })),
      ...events.slice(0, 3).map((event) => ({ type: 'event' as const, event })),
    ].slice(0, 6);

    const rowGap = 86;
    const topPad = 56;
    const maxRows = Math.max(docSlice.length, prioritizedClaims.length, rightItems.length, 1);
    const height = Math.max(320, topPad + maxRows * rowGap + 24);

    // Column X coordinates (SVG viewBox width = 880)
    const col1X = 20;
    const col2X = 332;
    const col3X = 644;

    const docNodeMap = new Map<string, GraphNode>();
    docSlice.forEach((doc, idx) => {
      const tone: GraphNode['tone'] =
        doc.status === 'critical'
          ? 'critical'
          : doc.status === 'discrepancy'
          ? 'discrepancy'
          : doc.status === 'verified'
          ? 'verified'
          : 'evidence';
      const node: GraphNode = {
        id: `doc-${doc.id}`,
        kind: 'document',
        x: col1X,
        y: topPad + idx * rowGap,
        title: `${doc.documentCode} (v${doc.version})`,
        subtitle: `${STAGE_LABELS[doc.stage]} · ${doc.sourceClassification}`,
        tone,
        doc,
      };
      builtNodes.push(node);
      docNodeMap.set(doc.id, node);
    });

    const claimNodeMap = new Map<string, GraphNode>();
    prioritizedClaims.forEach((clm, idx) => {
      const cand = candidates.find((c) => c.id === clm.candidateId);
      const label = cand
        ? `${cand.partyCode}: ${clm.value}`
        : `${clm.field ?? 'figure'}: ${clm.value}`;
      const isSuperseded = prioritizedClaims.some((o) => o.supersedesClaimId === clm.id);
      const hasDiscrepancy = alerts.some(
        (a) =>
          a.comparedRecords.some((r) => r.claimId === clm.id) ||
          (a.candidateId && a.candidateId === clm.candidateId && a.affectedStage === clm.stage)
      );
      const tone: GraphNode['tone'] = hasDiscrepancy
        ? 'discrepancy'
        : clm.supersedesClaimId
        ? 'verified'
        : isSuperseded
        ? 'neutral'
        : 'evidence';

      const node: GraphNode = {
        id: `clm-${clm.id}`,
        kind: 'claim',
        x: col2X,
        y: topPad + idx * rowGap,
        title: `${clm.id.toUpperCase()} · ${label}`,
        subtitle: `${STAGE_LABELS[clm.stage]}${clm.supersedesClaimId ? ' · Correction' : ''}`,
        tone,
        claim: clm,
      };
      builtNodes.push(node);
      claimNodeMap.set(clm.id, node);

      const sourceDocNode = docNodeMap.get(clm.documentId);
      if (sourceDocNode) {
        builtEdges.push({
          id: `e-${sourceDocNode.id}-${node.id}`,
          from: sourceDocNode,
          to: node,
          tone: hasDiscrepancy ? 'discrepancy' : 'evidence',
        });
      }
    });

    // Supersession links between claims
    prioritizedClaims.forEach((clm) => {
      if (clm.supersedesClaimId) {
        const fromNode = claimNodeMap.get(clm.supersedesClaimId);
        const toNode = claimNodeMap.get(clm.id);
        if (fromNode && toNode) {
          builtEdges.push({
            id: `e-sup-${fromNode.id}-${toNode.id}`,
            from: fromNode,
            to: toNode,
            tone: 'verified',
            dashed: true,
            label: 'supersedes',
          });
        }
      }
    });

    rightItems.forEach((item, idx) => {
      if (item.type === 'alert') {
        const a = item.alert;
        const node: GraphNode = {
          id: `alt-${a.id}`,
          kind: 'event',
          x: col3X,
          y: topPad + idx * rowGap,
          title: `${a.category}`,
          subtitle: `${STAGE_LABELS[a.affectedStage]} · ${a.severity} severity`,
          tone: a.severity === 'High' ? 'critical' : 'discrepancy',
          alert: a,
        };
        builtNodes.push(node);

        // Link compared claims or documents into this alert
        let linked = false;
        for (const rec of a.comparedRecords) {
          if (rec.claimId && claimNodeMap.has(rec.claimId)) {
            builtEdges.push({
              id: `e-${rec.claimId}-${node.id}`,
              from: claimNodeMap.get(rec.claimId)!,
              to: node,
              tone: 'discrepancy',
            });
            linked = true;
          } else if (rec.documentId && docNodeMap.has(rec.documentId)) {
            builtEdges.push({
              id: `e-${rec.documentId}-${node.id}`,
              from: docNodeMap.get(rec.documentId)!,
              to: node,
              tone: 'discrepancy',
              dashed: true,
            });
            linked = true;
          }
        }
        if (!linked && builtNodes.length > 0) {
          const fallbackClaim = Array.from(claimNodeMap.values())[0];
          if (fallbackClaim) {
            builtEdges.push({
              id: `e-fb-${fallbackClaim.id}-${node.id}`,
              from: fallbackClaim,
              to: node,
              tone: 'discrepancy',
            });
          }
        }
      } else {
        const evt = item.event;
        const node: GraphNode = {
          id: `evt-${evt.id}`,
          kind: 'event',
          x: col3X,
          y: topPad + idx * rowGap,
          title: evt.title.length > 26 ? `${evt.title.slice(0, 25)}...` : evt.title,
          subtitle: `${STAGE_LABELS[evt.stage]} · ${evt.actorName}`,
          tone: evt.eventType === 'discrepancy_flagged' ? 'discrepancy' : 'verified',
          event: evt,
        };
        builtNodes.push(node);

        if (evt.documentId && docNodeMap.has(evt.documentId)) {
          const matchingClaim = Array.from(claimNodeMap.values()).find(
            (cn) => cn.claim?.documentId === evt.documentId
          );
          const source = matchingClaim ?? docNodeMap.get(evt.documentId)!;
          builtEdges.push({
            id: `e-evt-${source.id}-${node.id}`,
            from: source,
            to: node,
            tone: node.tone === 'discrepancy' ? 'discrepancy' : 'verified',
          });
        }
      }
    });

    return { nodes: builtNodes, edges: builtEdges, svgHeight: height };
  }, [documents, claims, events, alerts, candidates]);

  const selectedNode =
    nodes.find((n) => n.id === selectedNodeId) ??
    nodes.find((n) => n.tone === 'discrepancy' || n.tone === 'critical') ??
    nodes[0];

  return (
    <section
      aria-label="Evidence Relationship Graph"
      className="surface-card rounded-[8px] p-5 space-y-4"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-serif-display text-2xl text-[var(--text-primary)]">
            Evidence Relationship Graph
          </h2>
          <p className="text-xs text-[var(--text-muted)] mt-0.5">
            Forensic lineage connecting registered documents, append-only claims, and flagged verification events
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-4 text-[11px] text-[var(--text-muted)]">
          <span className="inline-flex items-center gap-1.5">
            <FileCheck2 className="w-3.5 h-3.5 text-[var(--accent-evidence)]" aria-hidden="true" />
            <span>Documents ({documents.length})</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <GitCommitHorizontal className="w-3.5 h-3.5 text-[var(--accent-verified)]" aria-hidden="true" />
            <span>Claims ({claims.length})</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <AlertTriangle className="w-3.5 h-3.5 text-[var(--accent-discrepancy)]" aria-hidden="true" />
            <span>Alerts & Events ({alerts.length + events.length})</span>
          </span>
        </div>
      </div>

      {nodes.length === 0 ? (
        <div className="surface-raised rounded-[6px] p-6 text-center text-xs text-[var(--text-muted)]">
          No documentation available to build an evidence graph for this polling unit.
        </div>
      ) : (
        <>
          <div className="overflow-x-auto rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)]">
            <svg
              viewBox={`0 0 880 ${svgHeight}`}
              className="w-full min-w-[740px] h-auto block select-none"
              role="img"
              aria-label="Interactive evidence lineage graph from documents to claims and verification events"
            >
              {/* Column headers */}
              <text
                x={20}
                y={28}
                fill="var(--text-muted)"
                fontSize="11"
                fontWeight="600"
                letterSpacing="0.06em"
              >
                1. SOURCE DOCUMENTS
              </text>
              <text
                x={332}
                y={28}
                fill="var(--text-muted)"
                fontSize="11"
                fontWeight="600"
                letterSpacing="0.06em"
              >
                2. APPEND-ONLY CLAIMS
              </text>
              <text
                x={644}
                y={28}
                fill="var(--text-muted)"
                fontSize="11"
                fontWeight="600"
                letterSpacing="0.06em"
              >
                3. EVENTS &amp; VERIFICATION LEADS
              </text>

              {/* Edges */}
              {edges.map((edge) => {
                const startX =
                  edge.from.x === edge.to.x
                    ? edge.from.x + NODE_WIDTH
                    : edge.from.x + NODE_WIDTH;
                const startY = edge.from.y + NODE_HEIGHT / 2;
                const endX =
                  edge.from.x === edge.to.x ? edge.to.x + NODE_WIDTH : edge.to.x;
                const endY = edge.to.y + NODE_HEIGHT / 2;

                const isHighlighted =
                  selectedNode &&
                  (selectedNode.id === edge.from.id || selectedNode.id === edge.to.id);

                const pathD =
                  edge.from.x === edge.to.x
                    ? `M ${startX} ${startY} C ${startX + 48} ${startY}, ${endX + 48} ${endY}, ${endX} ${endY}`
                    : `M ${startX} ${startY} C ${startX + 46} ${startY}, ${endX - 46} ${endY}, ${endX} ${endY}`;

                return (
                  <path
                    key={edge.id}
                    d={pathD}
                    fill="none"
                    stroke={toneStroke(edge.tone)}
                    strokeWidth={isHighlighted ? 2.25 : 1.35}
                    strokeOpacity={isHighlighted ? 0.95 : 0.45}
                    strokeDasharray={edge.dashed ? '4 4' : undefined}
                  />
                );
              })}

              {/* Nodes */}
              {nodes.map((node) => {
                const isSelected = selectedNode?.id === node.id;
                const stroke = toneStroke(node.tone);
                return (
                  <g
                    key={node.id}
                    transform={`translate(${node.x}, ${node.y})`}
                    onClick={() => setSelectedNodeId(node.id)}
                    style={{ cursor: 'pointer' }}
                  >
                    <rect
                      width={NODE_WIDTH}
                      height={NODE_HEIGHT}
                      rx={6}
                      fill="var(--bg-surface)"
                      stroke={isSelected ? stroke : 'var(--border-hairline)'}
                      strokeWidth={isSelected ? 2 : 1}
                    />
                    <rect
                      x={1}
                      y={1}
                      width={4}
                      height={NODE_HEIGHT - 2}
                      rx={2}
                      fill={stroke}
                    />
                    <text
                      x={14}
                      y={25}
                      fill="var(--text-primary)"
                      fontSize="11.5"
                      fontWeight="600"
                      fontFamily="var(--font-mono), monospace"
                    >
                      {node.title.length > 26
                        ? `${node.title.slice(0, 25)}...`
                        : node.title}
                    </text>
                    <text
                      x={14}
                      y={44}
                      fill="var(--text-muted)"
                      fontSize="10.5"
                      fontFamily="var(--font-sans), sans-serif"
                    >
                      {node.subtitle.length > 31
                        ? `${node.subtitle.slice(0, 30)}...`
                        : node.subtitle}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>

          {/* Selected Node Inspector Bar */}
          {selectedNode && (
            <div className="surface-raised rounded-[6px] p-4 flex flex-wrap items-center justify-between gap-4">
              <div className="space-y-1 min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <Info className="w-3.5 h-3.5 text-[var(--accent-evidence)] shrink-0" aria-hidden="true" />
                  <span className="font-mono-tabular font-semibold text-[var(--text-primary)]">
                    {selectedNode.title}
                  </span>
                  <span className="text-[var(--text-muted)]">· {selectedNode.subtitle}</span>
                </div>

                {selectedNode.doc && (
                  <div className="flex flex-wrap items-center gap-3 pt-1">
                    <HashChip hash={selectedNode.doc.sha256Hash} label="SHA-256" />
                    <span className="text-[11px] text-[var(--text-muted)]">
                      Collector: {selectedNode.doc.collectorName} ({selectedNode.doc.sourceOrganization})
                    </span>
                  </div>
                )}

                {selectedNode.claim && (
                  <p className="text-xs text-[var(--text-muted)]">
                    Recorded {selectedNode.claim.recordedAt} · Confidence{' '}
                    <span className="font-mono-tabular text-[var(--text-primary)]">
                      {Math.round(selectedNode.claim.confidence * 100)}%
                    </span>
                    {selectedNode.claim.correctionReason
                      ? ` · Reason: ${selectedNode.claim.correctionReason}`
                      : ''}
                  </p>
                )}

                {selectedNode.alert && (
                  <p className="text-xs text-[var(--text-muted)]">
                    {selectedNode.alert.whatDetected}
                  </p>
                )}

                {selectedNode.event && (
                  <p className="text-xs text-[var(--text-muted)]">
                    {selectedNode.event.description}
                  </p>
                )}
              </div>

              {(selectedNode.doc || selectedNode.claim?.documentId || selectedNode.event?.documentId) && (
                <div className="flex items-center gap-2 shrink-0">
                  <Link
                    href={`/evidence-vault/${
                      selectedNode.doc?.id ??
                      selectedNode.claim?.documentId ??
                      selectedNode.event?.documentId
                    }`}
                    className="inline-flex items-center gap-1.5 rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-medium text-[var(--accent-evidence)] hover:bg-[var(--bg-raised)] transition-colors"
                  >
                    <span>Open Source Document</span>
                    <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </Link>
                </div>
              )}
            </div>
          )}
        </>
      )}
    </section>
  );
}
