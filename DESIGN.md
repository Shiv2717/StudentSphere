# StudentSphere workspace design

## Foundations

DM Sans carries navigation, controls and body text. Bricolage sets the page titles. Blue is the action and selection color. Light mode uses white surfaces on a cool neutral canvas; dark mode uses three slate surface levels. Cards use a single border and limited elevation. Icons share a 24-unit view box, rounded joins and a 1.6-unit stroke.

## Layout

The desktop navigation rail collapses to labeled-on-focus icons. On small screens the main destinations remain immediately reachable and campus tools expand on demand. The page toolbar identifies the current destination and opens workspace search. Dashboard panels use a twelve-column grid; a single column preserves reading order on phones. Study activity comes from project timestamps and recorded milestones.

## Interaction

Ctrl/Cmd K opens a searchable command list. Escape dismisses transient controls. The sidebar contains the theme toggle, and the toolbar includes a quick-action popover. Navigation and popover motion respect reduced-motion preferences. Initial workspace reads show skeletons. Action results retain inline status and use transient notifications. Focus and status cues are available without relying on color.

## Boundaries

Existing HTML routes, form IDs and Firebase ownership rules remain the integration points. The résumé document has its own printable styling. Shared navigation and editor controls sit outside its export surface.
