
import {
    Code2,
    Play,
    Sun,
    Moon,
    Wifi,
    WifiOff,
    LoaderCircle,
} from "lucide-react";

export default function Navbar({
    connected,
    theme,
    setTheme,
    onRun,
    onCheckBackend,
    running = false,
}) {
    return (
        <header className="navbar">

            <div className="brand">
                <Code2 size={26} color="#818cf8" />
                <span>CodeSync <b>AI</b></span>
            </div>

            <div className="nav-actions">

                <button
                    className="backend-status"
                    onClick={onCheckBackend}
                >
                    {connected ? (
                        <Wifi size={16} color="#4ade80" />
                    ) : (
                        <WifiOff size={16} color="#f87171" />
                    )}

                    {connected ? "API Online" : "Check API"}
                </button>

                <button
                    className="icon-button"
                    title="Change editor theme"
                    onClick={() =>
                        setTheme(
                            theme === "vs-dark"
                                ? "light"
                                : "vs-dark"
                        )
                    }
                >
                    {theme === "vs-dark" ? (
                        <Sun size={18} />
                    ) : (
                        <Moon size={18} />
                    )}
                </button>

                <button
                    className="run-button"
                    onClick={onRun}
                    disabled={running}
                    style={{
                        opacity: running ? 0.65 : 1,
                        cursor: running
                            ? "not-allowed"
                            : "pointer",
                    }}
                >
                    {running ? (
                        <LoaderCircle
                            size={16}
                            className="execution-spinner"
                        />
                    ) : (
                        <Play size={16} />
                    )}

                    {running ? "Running..." : "Run Code"}
                </button>

            </div>
        </header>
    );
}
