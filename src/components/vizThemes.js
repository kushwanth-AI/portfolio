// Colour themes for InteractiveStripeVisualization (kept in their own module so the component
// file only exports components, as required for React Fast Refresh).
export const VIZ_THEMES = {
  stripe: {
    label: 'Stripe Blue',
    // Default theme for the radial field. swatches: outer rays → mid → inner core (blue → violet →
    // pink). halos: warm atmosphere, its outer falloff, and the core glow (orange, yellow, pink).
    swatches: ['#4C6FFF', '#8B5CF6', '#EC4899'],
    palette: [[76,111,255],[139,92,246],[236,72,153],[251,146,60],[217,70,239],[96,165,250]],
    halos: [[255,176,84],[255,214,140],[244,114,182]],
    core: [236,72,153],
  },
  ocean: {
    label: 'Cyan / Aqua',
    swatches: ['#00D4FF', '#38BDF8', '#2DD4BF'],
    palette: [[0,212,255],[56,189,248],[45,212,191],[99,91,255],[16,185,129],[125,211,252]],
    halos: [[0,212,255],[45,212,191],[16,185,129]],
    core: [0,212,255],
  },
  sunset: {
    label: 'Pink / Orange',
    swatches: ['#EC4899', '#F97316', '#F59E0B'],
    palette: [[236,72,153],[249,115,22],[245,158,11],[239,68,68],[217,70,239],[251,191,36]],
    halos: [[236,72,153],[249,115,22],[245,158,11]],
    core: [236,72,153],
  },
  enterprise: {
    label: 'Dark Enterprise',
    swatches: ['#94A3B8', '#1E40AF', '#6366F1'],
    palette: [[148,163,184],[100,116,139],[30,64,175],[37,99,235],[99,102,241],[203,213,225]],
    halos: [[30,64,175],[99,102,241],[148,163,184]],
    core: [99,102,241],
  },
  mint: {
    label: 'Minimal Green',
    swatches: ['#34D399', '#6EE7B7', '#38BDF8'],
    palette: [[52,211,153],[110,231,183],[167,243,208],[56,189,248],[99,91,255],[0,212,255]],
    halos: [[52,211,153],[56,189,248],[99,91,255]],
    core: [52,211,153],
  },
}
