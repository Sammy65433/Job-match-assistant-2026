import {
  BookOpen,
  Building2,
  ClipboardList,
  ClipboardPaste,
  Compass,
  FileCheck2,
  FileText,
  LayoutDashboard,
  LogOut,
  PenLine,
  Sparkles
} from "lucide-react";

const GROUPS = [
  {
    label: "Menu",
    items: [["dashboard", "Dashboard", LayoutDashboard]]
  },
  {
    label: "Find jobs",
    items: [
      ["jobs", "Recommended Jobs", Sparkles],
      ["explore", "Explore", Compass],
      ["preview", "Preview a pasted job", ClipboardPaste]
    ]
  },
  {
    label: "Track",
    items: [["applications", "Applications", ClipboardList]]
  },
  {
    label: "Create",
    items: [
      ["resume", "Resume evidence", FileCheck2],
      ["cover", "Cover letter", PenLine],
      ["builder", "Resume builder", FileText],
      ["library", "Answer library", BookOpen]
    ]
  },
  {
    label: "Research",
    items: [["company", "Company & interviews", Building2]]
  }
];

export default function AppNav({ page, onChangePage, onSignOut }) {
  return (
    <nav aria-label="App views" className="page-nav">
      {GROUPS.map((group) => (
        <div className="nav-group" key={group.label}>
          <p className="nav-group-label">{group.label}</p>
          {group.items.map(([id, label, Icon]) => (
            <button
              key={id}
              type="button"
              onClick={() => onChangePage(id)}
              aria-current={page === id ? "page" : undefined}
            >
              <Icon size={18} aria-hidden="true" />
              {label}
            </button>
          ))}
        </div>
      ))}
      <button type="button" className="nav-signout" onClick={onSignOut}>
        <LogOut size={18} aria-hidden="true" />
        Sign out
      </button>
    </nav>
  );
}
