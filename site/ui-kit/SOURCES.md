# UI component sources

StudentSphere's pages share local DOM and CSS adaptations of these published components. The adaptations use HTML dialog, Popover and Web Animations APIs so they work alongside the existing Firebase pages without loading a separate React runtime.

| Local interface | Source and adaptation |
| --- | --- |
| `.ui-bento`, `.ui-bento-wide` | [Aceternity UI’s Bento Grid](https://ui.aceternity.com/components/bento-grid), published by Manu Arora [on 21st.dev](https://21st.dev/@manuarora700/components/bento-grid). The public demo’s responsive grid and spanning items are adapted to CSS classes for live dashboard panels. 21st.dev identifies this entry as MIT-licensed. |
| `.ui-kbd`, `.ui-skeleton`, `StudentUI.command` | Ported the [shadcn/ui keyboard badge](https://ui.shadcn.com/r/styles/new-york-v4/kbd.json) and [skeleton](https://ui.shadcn.com/r/styles/new-york-v4/skeleton.json) styles. The [Command](https://ui.shadcn.com/docs/components/command) input/list/item/empty layout is implemented with a native dialog and combobox backed by application-supplied commands. MIT. |
| `StudentUI.animateIn` | Adapted [Magic UI BlurFade](https://magicui.design/r/blur-fade.json) from opacity, offset and blur variants to native keyframes over 180 ms. Reduced-motion preferences bypass the transition. MIT. |
| `StudentUI.popover` | Adapted [Animate UI’s Radix Popover](https://animate-ui.com/r/primitives-radix-popover.json) trigger/content lifecycle to native popover visibility, outside dismissal, keyboard dismissal and focus restoration. The [Motion Primitives MorphingPopover](https://github.com/ibelick/motion-primitives/blob/120f64f6ca60348e251f929e9c81f11ccbe45eda/components/core/morphing-popover.tsx) shared-layout transition becomes trigger-to-panel bounding-box interpolation. Animate UI grants use as part of an application under its MIT + Commons Clause license; Motion Primitives uses MIT. |

The published license notices are bundled in [licenses](licenses/). 21st.dev is the distribution page for the Aceternity component.
