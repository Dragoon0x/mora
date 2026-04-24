import { useCallback, useMemo, useRef, useState, type MouseEvent as ReactMouseEvent, type ReactNode } from "react";
import {
  Background, BackgroundVariant, Controls, MiniMap, ReactFlow, ReactFlowProvider,
  type Connection, type Edge, type Node, type NodeChange, type EdgeChange, type OnConnect,
  type OnNodesChange, type OnEdgesChange, type OnSelectionChangeParams, type ProOptions,
  applyEdgeChanges, applyNodeChanges, useReactFlow,
} from "@xyflow/react";
import { useShallow } from "zustand/react/shallow";

import { useStore } from "@/state/store";
import { nodeTypes } from "./nodeTypes";
import { NodePicker } from "./NodePicker";
import { createNode } from "./nodeFactory";
import { validateConnection } from "./ConnectionValidator";
import { newEdgeId } from "@/lib/id";
import type { MoraEdge } from "@/types/edge";
import type { MoraNode, NodeKind } from "@/types/node";
import { toast } from "@/ui/toast";

const proOptions: ProOptions = { hideAttribution: true };
const defaultViewport = { x: 0, y: 0, zoom: 1 };

interface CanvasProps {
  rightSlot?: ReactNode;
}

function moraToReactFlowNode(n: MoraNode): Node {
  const node: Node = {
    id: n.id,
    type: n.kind,
    position: n.position,
    data: { mora: n },
  };
  // Group nodes render behind everything else.
  if (n.kind === "group") node.zIndex = -1;
  if (n.kind === "group" && n.size) { node.width = n.size.w; node.height = n.size.h; }
  return node;
}

function moraToReactFlowEdge(e: MoraEdge): Edge {
  return {
    id: e.id,
    source: e.source,
    target: e.target,
    sourceHandle: e.sourcePort,
    targetHandle: e.targetPort,
  };
}

function CanvasInner({ rightSlot }: CanvasProps): ReactNode {
  const { nodes: moraNodes, edges: moraEdges, viewport } = useStore(
    useShallow((s) => ({ nodes: s.nodes, edges: s.edges, viewport: s.viewport })),
  );

  const moveNodes = useStore((s) => s.moveNodes);
  const deleteNodes = useStore((s) => s.deleteNodes);
  const deleteEdges = useStore((s) => s.deleteEdges);
  const addEdge = useStore((s) => s.addEdge);
  const setSelection = useStore((s) => s.setSelection);
  const setViewport = useStore((s) => s.setViewport);
  const addNode = useStore((s) => s.addNode);

  const rfNodes = useMemo(() => moraNodes.map(moraToReactFlowNode), [moraNodes]);
  const rfEdges = useMemo(() => moraEdges.map(moraToReactFlowEdge), [moraEdges]);

  const onNodesChange: OnNodesChange = useCallback(
    (changes: NodeChange[]) => {
      const positionUpdates = changes.flatMap((c) =>
        c.type === "position" && c.position ? [{ id: c.id, position: c.position }] : [],
      );
      if (positionUpdates.length > 0) moveNodes(positionUpdates);

      const removed = changes.flatMap((c) => (c.type === "remove" ? [c.id] : []));
      if (removed.length > 0) deleteNodes(removed);
    },
    [moveNodes, deleteNodes],
  );

  const onEdgesChange: OnEdgesChange = useCallback(
    (changes: EdgeChange[]) => {
      const removed = changes.flatMap((c) => (c.type === "remove" ? [c.id] : []));
      if (removed.length > 0) deleteEdges(removed);
      // applyEdgeChanges only used for selection, which we capture via onSelectionChange.
      void applyEdgeChanges; void applyNodeChanges;
    },
    [deleteEdges],
  );

  const onConnect: OnConnect = useCallback(
    (conn: Connection) => {
      if (!conn.source || !conn.target || !conn.sourceHandle || !conn.targetHandle) return;
      const result = validateConnection(
        {
          sourceNodeId: conn.source,
          sourcePortId: conn.sourceHandle,
          targetNodeId: conn.target,
          targetPortId: conn.targetHandle,
        },
        useStore.getState().nodes,
        useStore.getState().edges,
      );
      if (!result.ok) {
        toast.error(result.reason);
        return;
      }
      addEdge({
        id: newEdgeId(),
        source: conn.source,
        sourcePort: conn.sourceHandle,
        target: conn.target,
        targetPort: conn.targetHandle,
      });
    },
    [addEdge],
  );

  const onSelectionChange = useCallback(
    (p: OnSelectionChangeParams) => {
      const nodeIds = p.nodes.map((n) => n.id);
      const edgeIds = p.edges.map((e) => e.id);
      const cur = useStore.getState();
      const sameNodes = nodeIds.length === cur.selectedNodeIds.length &&
        nodeIds.every((id, i) => id === cur.selectedNodeIds[i]);
      const sameEdges = edgeIds.length === cur.selectedEdgeIds.length &&
        edgeIds.every((id, i) => id === cur.selectedEdgeIds[i]);
      if (!sameNodes || !sameEdges) setSelection(nodeIds, edgeIds);
    },
    [setSelection],
  );

  // Picker state
  const [picker, setPicker] = useState<
    | { screen: { x: number; y: number }; flow: { x: number; y: number } }
    | null
  >(null);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const { screenToFlowPosition } = useReactFlow();

  // Detect dbl-click on the pane (not on a node).
  const onWrapperDoubleClick = useCallback(
    (e: ReactMouseEvent<HTMLDivElement>) => {
      const target = e.target as HTMLElement;
      // React Flow's pane has class "react-flow__pane" or it's the SVG background.
      const isPane = target.classList.contains("react-flow__pane") ||
                     target.classList.contains("react-flow__background");
      if (!isPane) return;
      const flow = screenToFlowPosition({ x: e.clientX, y: e.clientY });
      // Anchor picker slightly below cursor so it doesn't cover what was clicked.
      setPicker({ screen: { x: e.clientX, y: e.clientY + 8 }, flow });
    },
    [screenToFlowPosition],
  );

  const handlePickerSelect = useCallback(
    (kind: NodeKind) => {
      if (!picker) return;
      const node = createNode(kind, picker.flow);
      addNode(node);
      // Select the new node
      setSelection([node.id], []);
      setPicker(null);
    },
    [picker, addNode, setSelection],
  );

  return (
    <div
      ref={wrapperRef}
      className="absolute inset-0 bg-mora-bg"
      data-testid="canvas-root"
      onDoubleClick={onWrapperDoubleClick}
    >
      <ReactFlow
        nodes={rfNodes}
        edges={rfEdges}
        nodeTypes={nodeTypes}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        onConnect={onConnect}
        onSelectionChange={onSelectionChange}
        onMoveEnd={(_, vp) => { setViewport(vp); }}
        onPaneClick={() => { setPicker(null); }}
        defaultViewport={viewport.zoom > 0 ? viewport : defaultViewport}
        deleteKeyCode={["Backspace", "Delete"]}
        multiSelectionKeyCode={["Meta", "Shift", "Control"]}
        selectionKeyCode={["Shift"]}
        panOnScroll
        panOnDrag={[1, 2]}
        selectionOnDrag
        zoomOnDoubleClick={false}
        proOptions={proOptions}
        fitView={moraNodes.length > 0 && viewport.zoom === 0}
        fitViewOptions={{ padding: 0.2, maxZoom: 1.2 }}
      >
        <Background variant={BackgroundVariant.Dots} gap={20} size={1.25} color="var(--color-mora-border)" />
        <Controls position="bottom-left" showInteractive={false} />
        <MiniMap pannable zoomable position="bottom-right" maskColor="rgba(0,0,0,0.55)" />
      </ReactFlow>

      {picker ? (
        <NodePicker
          screenPos={picker.screen}
          onSelect={handlePickerSelect}
          onClose={() => { setPicker(null); }}
        />
      ) : null}

      {rightSlot}
    </div>
  );
}

/** Self-contained Canvas (wraps its own ReactFlowProvider). */
export function Canvas(props: CanvasProps): ReactNode {
  return (
    <ReactFlowProvider>
      <CanvasInner {...props} />
    </ReactFlowProvider>
  );
}

/** Bare CanvasInner — exported so a parent can wrap several things in one ReactFlowProvider. */
export { CanvasInner };
