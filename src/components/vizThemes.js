// Colour themes for InteractiveStripeVisualization (kept in their own module so the component
// file only exports components, as required for React Fast Refresh).
//
// Every theme defines the same fields:
//   swatches: ray gradient, [outer tips, middle, inner core]; the middle also tints the mid glow.
//   palette:  six particle colours.
//   halos:    [atmosphere, atmosphere falloff, core glow].
// The site's dark mode lifts all of these towards white so hairlines stay visible; light mode
// deepens them slightly.
export const DEFAULT_VIZ_THEME = 'enterprise'

export const VIZ_THEMES = {
  enterprise: {
    // Default and reference theme: values kept exactly as they were.
    label: 'Dark Enterprise',
    swatches: ['#94A3B8', '#1E40AF', '#6366F1'],
    palette: [[148,163,184],[100,116,139],[30,64,175],[37,99,235],[99,102,241],[203,213,225]],
    halos: [[30,64,175],[99,102,241],[148,163,184]],
    core: [99,102,241],
  },
  midnight: {
    // Deep navy body, steel-blue tips, a muted cyan core.
    label: 'Midnight Blue',
    swatches: ['#6E8DB8', '#1E3A8A', '#4E9BBE'],
    palette: [[110,141,184],[30,58,138],[52,90,160],[78,155,190],[148,176,210],[88,118,170]],
    halos: [[30,58,138],[58,96,168],[78,155,190]],
    core: [78,155,190],
  },
  graphite: {
    // Silver tips, slate body, a steel-blue core.
    label: 'Graphite Silver',
    swatches: ['#CBD5E1', '#475569', '#7B93B6'],
    palette: [[203,213,225],[148,163,184],[100,116,139],[71,85,105],[123,147,182],[226,232,240]],
    halos: [[71,85,105],[123,147,182],[148,163,184]],
    core: [123,147,182],
  },
  arctic: {
    // Soft ice-blue tips, a professional blue body, a muted cyan core.
    label: 'Arctic Blue',
    swatches: ['#B6D3EC', '#3466C2', '#5AAFC9'],
    palette: [[182,211,236],[52,102,194],[90,175,201],[138,184,226],[72,128,196],[214,230,244]],
    halos: [[52,102,194],[90,175,201],[182,211,236]],
    core: [90,175,201],
  },
  emerald: {
    // Muted blue tips, a teal body, a muted emerald core.
    label: 'Emerald Enterprise',
    swatches: ['#5E8FC4', '#1F7377', '#3FA383'],
    palette: [[63,163,131],[31,115,119],[94,143,196],[112,186,158],[46,108,148],[168,210,192]],
    halos: [[31,115,119],[63,163,131],[94,143,196]],
    core: [63,163,131],
  },
}
