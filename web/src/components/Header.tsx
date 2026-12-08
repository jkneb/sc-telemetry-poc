import type { ReactNode } from "react";
import { StatusDot } from "./StatusDot";

interface HeaderProps {
  code: string;
  online: boolean;
  // Right-hand side: counters, players menu...
  children?: ReactNode;
}

// Top bar of the lobby: connection indicator and lobby code on the left, the rest on the right
export function Header({ code, online, children }: HeaderProps) {
  return (
    <header className="bar">
      <span className="indicator">
        <StatusDot on={online} title={online ? "Server online" : "Server offline"} />
        Lobby {code}
      </span>
      <div className="bar__aside">{children}</div>
    </header>
  );
}
