# StudentSphere workspace design

## Foundations

DM Sans sets interface text, Bricolage sets compact section headings, and Baskervville distinguishes page titles. An evergreen navigation rail anchors both themes. The light workspace pairs a warm neutral canvas with white working surfaces. The dark workspace uses green-black surfaces and mint links. Controls share a visible focus outline, active links carry an inset marker, and long-form text stays within a comfortable reading width.

## Layout

The desktop navigation rail collapses to labeled-on-focus icons. On small screens the main destinations remain immediately reachable and campus tools expand on demand. The page toolbar identifies the current destination and opens workspace search. Dashboard panels use a twelve-column grid; a single column preserves reading order on phones. Study activity comes from project timestamps and recorded milestones.

## Interaction

Alt+B toggles the desktop rail. Ctrl/Cmd K opens a searchable command list. Escape dismisses transient controls. The sidebar contains the theme toggle, and the toolbar includes a quick-action popover. Navigation and popover motion respect reduced-motion preferences. Initial workspace reads show skeletons. Action results retain inline status and use transient notifications. Focus and status cues are available without relying on color.

## Boundaries

Existing HTML routes, form IDs and Firebase ownership rules remain the integration points. The résumé document has its own printable styling. Shared navigation and editor controls sit outside its export surface.
