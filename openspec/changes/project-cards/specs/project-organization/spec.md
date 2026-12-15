## ADDED Requirements
### Requirement: Project cards
All projects SHALL offer a device-local choice of Table or Cards for active projects. Cards SHALL show favourites first, respect project access and use the existing task actions.

#### Scenario: Change layouts offline
- **WHEN** a user selects Cards and reloads
- **THEN** the same active projects appear as cards with pinned projects first and archived projects excluded
- **AND** Table remains available

#### Scenario: Check a task
- **WHEN** a user completes a task on an editable card
- **THEN** the normal completion action updates the task and its completed state is visible in the card
- **AND** viewers cannot complete tasks or add tasks
