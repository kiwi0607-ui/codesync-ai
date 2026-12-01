import {
  CheckCircle,
  CloudUpload,
  Loader,
  AlertCircle,
  WifiOff,
  RefreshCw,
} from "lucide-react";

import "./SaveStatus.css";

export default function SaveStatus({ status }) {
  const states = {
    waiting: {
      label: "Waiting for synchronization",
      icon: RefreshCw,
      color: "#94a3b8",
    },
    idle: {
        label: "Ready to edit",
        icon: CheckCircle,
        color: "#94a3b8",
    },
    unavailable: {
        label: "Save status unavailable",
        icon: AlertCircle,
        color: "#f87171",
    },
    unsaved: {
      label: "Unsaved changes",
      icon: CloudUpload,
      color: "#94a3b8",
    },
    saving: {
      label: "Saving...",
      icon: Loader,
      color: "#eab308",
    },
    saved: {
      label: "Server snapshot saved",
      icon: CheckCircle,
      color: "#4ade80",
    },
    error: {
      label: "Save failed - retrying",
      icon: AlertCircle,
      color: "#f87171",
    },
    disconnected: {
      label: "Disconnected",
      icon: WifiOff,
      color: "#94a3b8",
    },
  };

  const current = states[status] || states.waiting;
  const Icon = current.icon;

  return (
    <div
      className="save-status"
      style={{ color: current.color }}
      role="status"
    >
      <Icon
        size={15}
        className={
          status === "saving" ? "save-spinner" : ""
        }
      />

      <span>{current.label}</span>
    </div>
  );
}