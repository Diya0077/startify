export type ElementorWidgetType =
  | "hero"
  | "about"
  | "services"
  | "courses"
  | "gallery"
  | "testimonials"
  | "faqs"
  | "contact"
  | "heading"
  | "text"
  | "image"
  | "button"
  | "cta"
  | "divider"
  | "spacer"
  | "video"
  | "pricing"
  | "booking"
  | "payment"
  | "social"
  | "navbar"
  | "footer"
  | "html";

export interface ResponsiveVisibility {
  desktop?: boolean;
  tablet?: boolean;
  mobile?: boolean;
}

export interface ResponsiveStyleOverride {
  align?: "left" | "center" | "right";
  fontSize?: "sm" | "md" | "lg" | "xl" | "2xl";
  padding?: "none" | "sm" | "md" | "lg";
  margin?: "none" | "sm" | "md" | "lg";
  display?: "flex" | "grid";
  flexDirection?: "row" | "column";
  gridColumns?: 1 | 2 | 3 | 4;
  gap?: "none" | "sm" | "md" | "lg";
}

export interface ResponsiveStyles {
  desktop?: ResponsiveStyleOverride;
  tablet?: ResponsiveStyleOverride;
  mobile?: ResponsiveStyleOverride;
}

export interface ContainerSettings {
  display: "flex" | "grid";
  flexDirection: "row" | "column";
  gridColumns: 1 | 2 | 3 | 4;
  gap: "none" | "sm" | "md" | "lg";
  padding: "none" | "sm" | "md" | "lg";
  justifyContent: "start" | "center" | "between" | "end";
  alignItems: "stretch" | "start" | "center" | "end";
  wrap: boolean;
  bgColor?: string;
  textColor?: string;
  borderRadius?: "none" | "md" | "xl" | "2xl";
  border?: boolean;
  margin?: "none" | "sm" | "md" | "lg";
  visibility?: ResponsiveVisibility;
  responsive?: ResponsiveStyles;
}

export interface WidgetSettings {
  heading?: string;
  subheadline?: string;
  body?: string;
  buttonText?: string;
  buttonHref?: string;
  buttonWidth?: "auto" | "full";
  buttonSize?: "sm" | "md" | "lg" | "xl";
  buttonVariant?: "solid" | "outline" | "ghost";
  buttons?: Array<{
    id: string;
    text: string;
    href: string;
    variant?: "solid" | "outline" | "ghost";
    bgColor?: string;
    textColor?: string;
    fullWidth?: boolean;
  }>;
  imageUrl?: string;
  align?: "left" | "center" | "right";
  fontSize?: "sm" | "md" | "lg" | "xl" | "2xl";
  textColor?: string;
  bgColor?: string;
  borderRadius?: "none" | "md" | "xl" | "2xl";
  padding?: "none" | "sm" | "md" | "lg";
  margin?: "none" | "sm" | "md" | "lg";
  height?: number;
  videoUrl?: string;
  fontWeight?: "normal" | "medium" | "semibold" | "bold";
  paymentAmount?: number;
  paymentDescription?: string;
  socialLinks?: Array<{ platform: string; url: string }>;
  pricingPlans?: Array<{
    name: string;
    price: string;
    description?: string;
    features?: string[];
    ctaText?: string;
    highlighted?: boolean;
  }>;
  visibility?: ResponsiveVisibility;
  responsive?: ResponsiveStyles;
}

export interface ContainerNode {
  id: string;
  kind: "container";
  label: string;
  settings: ContainerSettings;
  children: string[];
}

export interface WidgetNode {
  id: string;
  kind: "widget";
  widgetType: ElementorWidgetType;
  label: string;
  settings: WidgetSettings;
}

export type ElementorNode = ContainerNode | WidgetNode;

export interface LayoutTree {
  schemaVersion?: number;
  rootId: string;
  nodes: Record<string, ElementorNode>;
}

let treeSeq = 0;
export function nextTreeNodeId(prefix: string): string {
  treeSeq += 1;
  return `${prefix}-${Date.now().toString(36)}-${treeSeq}`;
}

export function buildDefaultLayoutTree(sections?: {
  sectionOrder?: string[];
  showServices?: boolean;
  showCourses?: boolean;
  showGallery?: boolean;
  showTestimonials?: boolean;
  showFaqs?: boolean;
  showContactForm?: boolean;
}): LayoutTree {
  const order =
    sections?.sectionOrder && sections.sectionOrder.length > 0
      ? sections.sectionOrder
      : ["hero", "about", "services", "gallery", "testimonials", "faqs", "contact"];

  const nodes: Record<string, ElementorNode> = {
    root: {
      id: "root",
      kind: "container",
      label: "Page Root",
      settings: {
        display: "flex",
        flexDirection: "column",
        gridColumns: 1,
        gap: "lg",
        padding: "none",
        justifyContent: "start",
        alignItems: "stretch",
        wrap: false,
      },
      children: [],
    },
  };

  const labelMap: Record<string, string> = {
    hero: "Hero Banner",
    about: "About Business",
    services: "Programs & Services Grid",
    courses: "Courses Catalog (LMS)",
    gallery: "Photo Gallery",
    testimonials: "Client Reviews",
    faqs: "FAQs Accordion",
    contact: "Map & Contact Form",
  };

  for (const key of order) {
    if (key === "services" && sections?.showServices === false) continue;
    if (key === "courses" && sections?.showCourses === false) continue;
    if (key === "gallery" && sections?.showGallery === false) continue;
    if (key === "testimonials" && sections?.showTestimonials === false) continue;
    if (key === "faqs" && sections?.showFaqs === false) continue;
    if (key === "contact" && sections?.showContactForm === false) continue;

    if (
      key === "hero" ||
      key === "about" ||
      key === "services" ||
      key === "courses" ||
      key === "gallery" ||
      key === "testimonials" ||
      key === "faqs" ||
      key === "contact"
    ) {
      const nodeId = `widget-${key}`;
      nodes[nodeId] = {
        id: nodeId,
        kind: "widget",
        widgetType: key,
        label: labelMap[key] ?? key,
        settings: {},
      };
      (nodes.root as ContainerNode).children.push(nodeId);
    }
  }

  return { rootId: "root", nodes };
}

export function findParentContainerId(tree: LayoutTree, nodeId: string): string | null {
  for (const node of Object.values(tree.nodes)) {
    if (node.kind === "container" && node.children.includes(nodeId)) {
      return node.id;
    }
  }
  return null;
}

export function isDescendantOf(tree: LayoutTree, ancestorId: string, candidateId: string): boolean {
  if (ancestorId === candidateId) return true;
  const node = tree.nodes[ancestorId];
  if (!node || node.kind !== "container") return false;
  for (const childId of node.children) {
    if (childId === candidateId || isDescendantOf(tree, childId, candidateId)) {
      return true;
    }
  }
  return false;
}

export function deleteNodeFromTree(tree: LayoutTree, targetId: string): LayoutTree {
  if (targetId === tree.rootId) return tree;
  const nextNodes: Record<string, ElementorNode> = { ...tree.nodes };

  function removeSubtree(id: string) {
    const n = nextNodes[id];
    if (!n) return;
    if (n.kind === "container") {
      for (const cid of n.children) {
        removeSubtree(cid);
      }
    }
    delete nextNodes[id];
  }

  removeSubtree(targetId);

  for (const [nid, node] of Object.entries(nextNodes)) {
    if (node.kind === "container" && node.children.includes(targetId)) {
      nextNodes[nid] = {
        ...node,
        children: node.children.filter((c) => c !== targetId),
      };
    }
  }

  return { ...tree, nodes: nextNodes };
}

export function getLayoutTreeForCustomPage(page: {
  title: string;
  blocks: Array<{
    id?: string;
    type: string;
    heading?: string;
    body?: string;
    data?: Record<string, unknown>;
  }>;
}): LayoutTree {
  const firstDataTree = page.blocks?.[0]?.data?.layoutTree as LayoutTree | undefined;
  if (firstDataTree && firstDataTree.rootId && firstDataTree.nodes) {
    return firstDataTree;
  }

  const nodes: Record<string, ElementorNode> = {
    root: {
      id: "root",
      kind: "container",
      label: `${page.title} Root`,
      settings: {
        display: "flex",
        flexDirection: "column",
        gridColumns: 1,
        gap: "lg",
        padding: "none",
        justifyContent: "start",
        alignItems: "stretch",
        wrap: false,
      },
      children: [],
    },
  };

  for (let i = 0; i < (page.blocks ?? []).length; i++) {
    const b = page.blocks[i];
    const wType = (
      b.type === "heading" ||
      b.type === "text" ||
      b.type === "image" ||
      b.type === "cta" ||
      b.type === "contact" ||
      b.type === "spacer" ||
      b.type === "faqs" ||
      b.type === "testimonials" ||
      b.type === "gallery" ||
      b.type === "services" ||
      b.type === "hero"
        ? b.type
        : "text"
    ) as ElementorWidgetType;

    const wId = `pgw-${i}-${b.type}`;
    nodes[wId] = {
      id: wId,
      kind: "widget",
      widgetType: wType,
      label: b.heading || b.type,
      settings: {
        heading: b.heading,
        body: b.body,
        imageUrl: typeof b.data?.imageUrl === "string" ? b.data.imageUrl : undefined,
        buttonText: typeof b.data?.ctaText === "string" ? b.data.ctaText : undefined,
        buttonHref: typeof b.data?.ctaHref === "string" ? b.data.ctaHref : undefined,
      },
    };
    (nodes.root as ContainerNode).children.push(wId);
  }

  return { rootId: "root", nodes };
}

export function cloneSubtreeInTree(tree: LayoutTree, sourceId: string): { tree: LayoutTree; newId: string } {
  const source = tree.nodes[sourceId];
  const parentId = findParentContainerId(tree, sourceId);
  if (!source || !parentId) return { tree, newId: sourceId };

  const nextNodes: Record<string, ElementorNode> = { ...tree.nodes };

  function deepClone(id: string): string {
    const node = tree.nodes[id];
    const clonedId = nextTreeNodeId(node.kind === "container" ? "box" : node.widgetType);
    if (node.kind === "container") {
      const clonedChildren = node.children.map((cid) => deepClone(cid));
      nextNodes[clonedId] = {
        ...node,
        id: clonedId,
        label: `${node.label} (Copy)`,
        settings: { ...node.settings },
        children: clonedChildren,
      };
    } else {
      nextNodes[clonedId] = {
        ...node,
        id: clonedId,
        label: `${node.label} (Copy)`,
        settings: { ...node.settings },
      };
    }
    return clonedId;
  }

  const newRootId = deepClone(sourceId);
  const parent = nextNodes[parentId] as ContainerNode;
  const idx = parent.children.indexOf(sourceId);
  const nextChildren = [...parent.children];
  nextChildren.splice(idx + 1, 0, newRootId);
  nextNodes[parentId] = { ...parent, children: nextChildren };

  return { tree: { ...tree, nodes: nextNodes }, newId: newRootId };
}

export function insertNodeIntoTree(
  tree: LayoutTree,
  newNode: ElementorNode,
  targetContainerId: string,
  insertIndex?: number,
  extraSubNodes?: Record<string, ElementorNode>
): LayoutTree {
  const target = tree.nodes[targetContainerId];
  const resolvedTargetId = target && target.kind === "container" ? targetContainerId : tree.rootId;
  const container = tree.nodes[resolvedTargetId] as ContainerNode;
  const nextChildren = [...container.children];
  const idx =
    typeof insertIndex === "number" && insertIndex >= 0 && insertIndex <= nextChildren.length
      ? insertIndex
      : nextChildren.length;
  nextChildren.splice(idx, 0, newNode.id);

  return {
    ...tree,
    nodes: {
      ...tree.nodes,
      ...(extraSubNodes ?? {}),
      [newNode.id]: newNode,
      [resolvedTargetId]: {
        ...container,
        children: nextChildren,
      },
    },
  };
}

export function moveNodeInTree(
  tree: LayoutTree,
  activeId: string,
  targetContainerId: string,
  insertIndex: number
): LayoutTree {
  if (activeId === tree.rootId) return tree;
  if (isDescendantOf(tree, activeId, targetContainerId)) return tree;

  const sourceParentId = findParentContainerId(tree, activeId);
  if (!sourceParentId) return tree;

  const targetContainer = tree.nodes[targetContainerId];
  if (!targetContainer || targetContainer.kind !== "container") return tree;

  const nextNodes: Record<string, ElementorNode> = { ...tree.nodes };

  if (sourceParentId === targetContainerId) {
    const oldIdx = targetContainer.children.indexOf(activeId);
    if (oldIdx === -1) return tree;
    const filtered = targetContainer.children.filter((id) => id !== activeId);
    const bounded = Math.max(0, Math.min(insertIndex, filtered.length));
    filtered.splice(bounded, 0, activeId);
    nextNodes[targetContainerId] = { ...targetContainer, children: filtered };
  } else {
    const sourceContainer = nextNodes[sourceParentId] as ContainerNode;
    nextNodes[sourceParentId] = {
      ...sourceContainer,
      children: sourceContainer.children.filter((id) => id !== activeId),
    };
    const nextTargetChildren = [...targetContainer.children];
    const bounded = Math.max(0, Math.min(insertIndex, nextTargetChildren.length));
    nextTargetChildren.splice(bounded, 0, activeId);
    nextNodes[targetContainerId] = { ...targetContainer, children: nextTargetChildren };
  }

  return { ...tree, nodes: nextNodes };
}

/**
 * Formats storefront anchor & page URLs cleanly as `/site/<slug>/#<id>` or `/site/<slug>/<page>`
 * while keeping external URLs (`https://`, `mailto:`, `tel:`) intact.
 */
export function resolveStorefrontHref(
  rawHref: string | undefined,
  slug: string,
  fallbackHash = "#contact"
): string {
  const safeSlug = slug.trim() || "site";
  const raw = (rawHref ?? fallbackHash).trim();
  if (!raw) {
    const cleanFallback = fallbackHash.replace(/^\/+/, "");
    return `/site/${safeSlug}/${cleanFallback.startsWith("#") ? cleanFallback : `#${cleanFallback}`}`;
  }
  if (/^(https?:\/\/|mailto:|tel:)/i.test(raw)) {
    return raw;
  }
  if (raw.startsWith(`/site/${safeSlug}`)) {
    return raw;
  }
  if (raw.startsWith("/site/")) {
    return raw;
  }
  if (raw === "/learn" || raw.startsWith("/learn/") || raw.startsWith("/learn?")) {
    return raw;
  }
  if (raw.startsWith("/#")) {
    return `/site/${safeSlug}/${raw.slice(1)}`;
  }
  if (raw.startsWith("#")) {
    return `/site/${safeSlug}/${raw}`;
  }
  const cleanPath = raw.replace(/^\/+/, "");
  return `/site/${safeSlug}/${cleanPath}`;
}
