# StudentSphere

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Students working toward skill goals keep a record of the projects they build. They choose what to share with classmates, collaborators, and portfolio visitors.

## Product Purpose

Help a student turn a learning goal into a finished project they can show. A successful session can be as short as recording one milestone. Later, the same project supplies material for a résumé or public portfolio.

## Operating Context

Students use the workspace on phones and larger screens. Their signed-in calendars sync across devices. The campus board, chat, and course notes support the work between milestones.

## Capabilities and Constraints

- Removing a goal preserves project history.
- Private reflections, contact information and milestones belong to the student. Portfolio publication copies explicitly selected public project fields into a revocable snapshot.
- Résumé wording can be edited independently of the project. Seven templates support PDF export.
- Visitors can read published portfolios without an account.

## Evidence on Hand

The two-account browser regression in `tests/student_journey.py` exercises the student workflow against local Firebase emulators.
