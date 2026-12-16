import type { PenDocument, PenNode } from '@open-pencil/pen';

export type FlowEdgeSide = 'top' | 'right' | 'bottom' | 'left';
export type FlowEdgeKind = 'happy' | 'branch' | 'error';
export type FlowFrameState = 'populated' | 'empty' | 'loading' | 'error' | 'mobile';
export type FlowViewport = 'desktop' | 'tablet' | 'mobile';
export type FlowPlatform = 'web' | 'native';
export type FlowTheme = 'dark' | 'light';
export type StoryStatus = 'proposed' | 'designed' | 'building' | 'shipped' | 'deprecated';

export interface FlowEdge {
	id: string;
	fromFrameId: string;
	fromNodeId?: string;
	toFrameId: string;
	toNodeId?: string;
	fromSide: FlowEdgeSide;
	toSide: FlowEdgeSide;
	label: string;
	kind: FlowEdgeKind;
}

export interface FlowSection {
	id: string;
	title: string;
	description?: string;
	frameIds: string[];
}

export interface FlowFrameMeta {
	state: FlowFrameState;
	viewport: FlowViewport;
	theme: FlowTheme;
	platform: FlowPlatform;
	liveRoute?: string;
	caption?: string;
}

export interface FlowMetadata {
	storyId: string;
	route: string;
	previewUrl?: string;
	sections: FlowSection[];
	frames: Record<string, FlowFrameMeta>;
	edges: FlowEdge[];
}

export interface NomiPenNode extends Omit<PenNode, 'fill' | 'stroke' | 'children' | 'width' | 'height' | 'cornerRadius' | 'padding'> {
	id: string;
	name?: string;
	x?: number;
	y?: number;
	width?: number | string;
	height?: number | string;
	fill?: unknown;
	stroke?: unknown;
	cornerRadius?: number | [number, number, number, number];
	content?: string;
	fontSize?: number;
	fontWeight?: string | number;
	fontFamily?: string;
	opacity?: number;
	layout?: string;
	gap?: number;
	padding?: number | number[];
	children?: NomiPenNode[];
}

export interface NomiPenDocument extends Omit<PenDocument, 'children'> {
	version: string;
	children: NomiPenNode[];
	flow?: FlowMetadata;
}

export interface FlowStoryStateRow {
	name: string;
	behaviour: string;
}

export interface FlowStoryRecord {
	id: string;
	slug: string;
	file: string;
	domain: string;
	title: string;
	status: StoryStatus;
	routes: string[];
	routeFiles: string[];
	previewUrl: string | null;
	pr: string | null;
	penPath: string | null;
	penJson: string | null;
	userStory: string;
	acceptance: string[];
	happyPath: string[];
	states: FlowStoryStateRow[];
	components: string[];
}

export interface FlowDomainMeta {
	id: string;
	title: string;
}

export interface FlowDeployEntry {
	id: string;
	env: 'production' | 'staging' | 'branch';
	branch: string;
	sha: string;
	title: string;
	author: string;
	deployedAt: string;
	prNumber?: number;
	commitUrl?: string;
	runUrl?: string;
	url: string;
	deployedBy?: string;
	current?: boolean;
}

export interface FlowCatalog {
	stories: FlowStoryRecord[];
	domains: FlowDomainMeta[];
	deploys: FlowDeployEntry[];
	currentEnv: 'local' | 'staging' | 'production';
	currentBranch: string;
	currentSha: string;
	generatedAt: string;
}

export interface ViewportPreset {
	id: string;
	label: string;
	viewport: FlowViewport;
	platform: FlowPlatform;
	width: number;
	height: number;
}

export const VIEWPORT_PRESETS: ViewportPreset[] = [
	{ id: 'desktop-1280', label: 'Desktop · 1280×800', viewport: 'desktop', platform: 'web', width: 1280, height: 800 },
	{ id: 'tablet-820', label: 'Tablet · 820×1180', viewport: 'tablet', platform: 'web', width: 820, height: 1180 },
	{ id: 'iphone-16', label: 'iPhone 16 · 393×852', viewport: 'mobile', platform: 'web', width: 393, height: 852 },
	{ id: 'narrow-320', label: 'Narrow · 320×568', viewport: 'mobile', platform: 'web', width: 320, height: 568 },
	{ id: 'android-390', label: 'Android · 390×844', viewport: 'mobile', platform: 'native', width: 390, height: 844 },
	{ id: 'ios-393', label: 'iOS · 393×852', viewport: 'mobile', platform: 'native', width: 393, height: 852 },
];
