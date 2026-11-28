
import {
  FolderOpen,
  FileCode,
  ChevronDown,
} from "lucide-react";

export default function Sidebar() {
  return (
    <aside className="sidebar">
      <div className="panel-heading">EXPLORER</div>

      <div className="folder">
        <ChevronDown size={15} />
        <FolderOpen size={17} />
        <span>CODESYNC-AI</span>
      </div>

      <div className="file-item active-file">
        <FileCode size={16} color="#60a5fa" />
        <span>main.py</span>
      </div>

      <div className="sidebar-note">
        Python Workspace
      </div>
    </aside>
  );
}
