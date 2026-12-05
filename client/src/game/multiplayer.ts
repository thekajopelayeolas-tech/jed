export interface MultiplayerPlayer {
  id: string;
  name: string;
  team: number;
  position: [number, number, number];
  yaw: number;
  health: number;
  alive: boolean;
}

export interface MultiplayerRoom {
  id: string;
  mode: "bedwars" | "eggwars";
  state: "lobby" | "countdown" | "playing" | "finished";
  needed: number;
  joined: number;
  countdown: number;
  players: MultiplayerPlayer[];
  beds: boolean[];
  eggs: boolean[];
}

export class MultiplayerClient {
  socket: WebSocket | null = null;
  playerId = "";
  room: MultiplayerRoom | null = null;

  constructor(private mode: "bedwars" | "eggwars", private onUpdate: (room: MultiplayerRoom) => void) {}

  connect(name = "You") {
    const configured = (import.meta as any).env?.VITE_MULTIPLAYER_URL as string | undefined;
    const url = configured ?? (location.protocol === "https:" ? `wss://${location.host}` : `ws://${location.hostname}:3001`);
    const wsUrl = url.replace(/^http/, "ws").replace(/\/$/, "") + "/ws";
    this.socket = new WebSocket(wsUrl);
    this.socket.onopen = () => this.socket?.send(JSON.stringify({ type: "join", mode: this.mode, name }));
    this.socket.onmessage = (event) => {
      const msg = JSON.parse(event.data);
      if (msg.type === "joined") {
        this.playerId = msg.playerId;
        this.room = msg.room as MultiplayerRoom;
        this.onUpdate(msg.room as MultiplayerRoom);
      } else if (msg.type === "room") {
        this.room = msg;
        this.onUpdate(msg);
      } else if (msg.type === "friendly_fire") {
        window.dispatchEvent(new CustomEvent("voxelcraft-friendly-fire", { detail: msg }));
      } else if (msg.type === "hit_confirm" || msg.type === "knockout") {
        window.dispatchEvent(new CustomEvent("voxelcraft-player-hit", { detail: msg }));
      } else if (msg.type === "state") {
        if (this.room) {
          this.room = { ...this.room, players: msg.players };
          this.onUpdate(this.room);
        }
      }
    };
  }

  sendState(position: [number, number, number], yaw: number, health: number, alive: boolean) {
    if (this.socket?.readyState === WebSocket.OPEN) {
      this.socket.send(JSON.stringify({ type: "state", position, yaw, health, alive }));
    }
  }

  hit(targetId: string, damage: number) {
    if (this.socket?.readyState === WebSocket.OPEN) {
      this.socket.send(JSON.stringify({ type: "hit", targetId, damage }));
    }
  }

  destroy(team: number) {
    this.socket?.send(JSON.stringify({ type: "destroy", team }));
  }

  close() {
    this.socket?.close();
  }
}
