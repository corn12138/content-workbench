import { useState } from "react";
import { Sidebar } from "content-workbench-ui";

type View = "drafts" | "feedback" | "reading" | "settings";

function Shell({ initial, draftCount, unreadCount, disabled = false }: { initial: View; draftCount: number; unreadCount: number; disabled?: boolean }) {
  const [view, setView] = useState<View>(initial);
  return (
    <div style={{ display: "flex", height: 420, width: 220 }}>
      <Sidebar view={view} draftCount={draftCount} unreadCount={unreadCount} disabled={disabled} onChange={setView} />
    </div>
  );
}

export const Drafts = () => <Shell initial="drafts" draftCount={12} unreadCount={5} />;
export const Reading = () => <Shell initial="reading" draftCount={12} unreadCount={38} />;
export const Settings = () => <Shell initial="settings" draftCount={0} unreadCount={0} />;
export const Disabled = () => <Shell initial="drafts" draftCount={3} unreadCount={0} disabled />;
