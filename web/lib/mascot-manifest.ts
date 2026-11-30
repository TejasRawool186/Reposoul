export type SoulState =
  | 'idle'
  | 'detective'
  | 'analyst'
  | 'architect'
  | 'resurrection'
  | 'technician'
  | 'guardian'
  | 'victory'
  | 'broken'
  | 'sleeping';

export interface MascotAssetEntry {
  state: SoulState;
  name: string;
  role: string;
  gif: string;
  staticSrc: string;
  width: number;
  height: number;
  glow: string;
  alt: string;
}

export const MASCOT_MANIFEST: Record<SoulState, MascotAssetEntry> = {
  idle: {
    state: 'idle',
    name: 'Soul Idle',
    role: 'Watchful workbench companion',
    gif: '/mascot/soul-idle.gif',
    staticSrc: '/mascot/static/soul-idle.png',
    width: 418,
    height: 418,
    glow: 'rgba(249, 115, 22, 0.28)',
    alt: 'Soul Idle mascot floating gently',
  },
  detective: {
    state: 'detective',
    name: 'Soul Detective',
    role: 'Graveyard search & discovery guide',
    gif: '/mascot/soul-detective.gif',
    staticSrc: '/mascot/static/soul-detective.png',
    width: 437,
    height: 399,
    glow: 'rgba(167, 139, 250, 0.30)',
    alt: 'Soul Detective mascot inspecting abandoned repositories',
  },
  analyst: {
    state: 'analyst',
    name: 'Soul Analyst',
    role: 'Autopsy & technical evidence inspector',
    gif: '/mascot/soul-analyst.gif',
    staticSrc: '/mascot/static/soul-analyst.png',
    width: 437,
    height: 399,
    glow: 'rgba(139, 92, 246, 0.30)',
    alt: 'Soul Analyst mascot examining repository metrics',
  },
  architect: {
    state: 'architect',
    name: 'Soul Architect',
    role: 'Revival blueprint & task planner',
    gif: '/mascot/soul-architect.gif',
    staticSrc: '/mascot/static/soul-architect.png',
    width: 437,
    height: 399,
    glow: 'rgba(251, 146, 60, 0.30)',
    alt: 'Soul Architect mascot drafting the revival plan',
  },
  resurrection: {
    state: 'resurrection',
    name: 'Soul Resurrection',
    role: 'Workspace cloning & live Kiro activity',
    gif: '/mascot/soul-resurrection.gif',
    staticSrc: '/mascot/static/soul-resurrection.png',
    width: 437,
    height: 399,
    glow: 'rgba(249, 115, 22, 0.36)',
    alt: 'Soul Resurrection mascot channeling portal energy',
  },
  technician: {
    state: 'technician',
    name: 'Soul Technician',
    role: 'Environment, token & MCP configuration',
    gif: '/mascot/soul-technician.gif',
    staticSrc: '/mascot/static/soul-technician.png',
    width: 437,
    height: 399,
    glow: 'rgba(252, 211, 77, 0.28)',
    alt: 'Soul Technician mascot configuring workbench tools',
  },
  guardian: {
    state: 'guardian',
    name: 'Soul Guardian',
    role: 'Validation, security & release gatekeeper',
    gif: '/mascot/soul-guardian.gif',
    staticSrc: '/mascot/static/soul-guardian.png',
    width: 437,
    height: 399,
    glow: 'rgba(249, 115, 22, 0.32)',
    alt: 'Soul Guardian mascot guarding validation checks',
  },
  victory: {
    state: 'victory',
    name: 'Soul Victory',
    role: 'Validation & release milestone complete',
    gif: '/mascot/soul-victory.gif',
    staticSrc: '/mascot/static/soul-victory.png',
    width: 433,
    height: 395,
    glow: 'rgba(132, 204, 22, 0.32)',
    alt: 'Soul Victory mascot celebrating successful check',
  },
  broken: {
    state: 'broken',
    name: 'Soul Broken',
    role: 'Failure diagnostics & recovery guide',
    gif: '/mascot/soul-broken.gif',
    staticSrc: '/mascot/static/soul-broken.png',
    width: 437,
    height: 399,
    glow: 'rgba(239, 68, 68, 0.34)',
    alt: 'Soul Broken mascot reporting an operational failure',
  },
  sleeping: {
    state: 'sleeping',
    name: 'Soul Sleeping',
    role: 'Dormant queue & empty workspace state',
    gif: '/mascot/soul-sleeping.gif',
    staticSrc: '/mascot/static/soul-sleeping.png',
    width: 437,
    height: 399,
    glow: 'rgba(167, 139, 250, 0.22)',
    alt: 'Soul Sleeping mascot resting in quiet state',
  },
};

