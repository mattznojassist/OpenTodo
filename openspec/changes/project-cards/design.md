## Decisions
1. Render cards on the existing hosted Projects page. Both the browser and native shells can reuse the local cache, task panel, permissions, completion with undo and quick add. A second client would have to duplicate those behaviours.
2. Read project pins from Favourites. Store only the layout on the device. Users who have never chosen a layout see the table. Keep selection tools in the table so a hidden project cannot be selected.
3. Use one layout switch beside Find. Keep the existing header action budget. Use local, lazy images, a bounded list preview and the shared task row. No new dependency, server call or database field.
