interface HeaderProps {
  code: string;
  online: boolean;
  connected: number;
  total: number;
}

// Top bar of the lobby: connection indicator, lobby code and player count
export function Header({ code, online, connected, total }: HeaderProps) {
  return (
    <header className="bar">
      <span className="indicator">
        <span className={online ? "dot on" : "dot"} />
        Lobby {code}
      </span>
      <span className="stats">
        {connected}/{total} player(s) online
      </span>
    </header>
  );
}
