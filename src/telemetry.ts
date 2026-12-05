import { EventEmitter } from "node:events";
import * as grpc from "@grpc/grpc-js";
import * as protoLoader from "@grpc/proto-loader";
import type { Frame } from "./players.js";

interface TelemetryEvents {
  frame: [frame: Frame];
  status: [connected: boolean, error: string | null];
}

/**
 * Subscribes to the local game's TelemetryStream.
 * Reconnects automatically when the game is closed or restarted.
 */
export class TelemetryClient extends EventEmitter<TelemetryEvents> {
  private readonly client: grpc.Client & Record<string, any>;
  private call: grpc.ClientReadableStream<Frame> | null = null;
  private connected = false;
  private stopped = false;

  constructor(
    address: string,
    protoPath: string,
    private readonly reconnectDelayMs: number,
  ) {
    super();
    // Options chosen to match grpcurl's JSON output, so local and remote players look the same
    const definition = protoLoader.loadSync(protoPath, {
      keepCase: false, // lowerCamelCase field names, like grpcurl
      longs: String,   // int64 -> string, like grpcurl
      enums: String,   // enum values as names
      defaults: false, // omit absent fields so a missing block means the data is gone
    });
    const pkg = grpc.loadPackageDefinition(definition) as any;
    const Service = pkg.sc.game.telemetry.v1.GameTelemetryService as grpc.ServiceClientConstructor;
    this.client = new Service(address, grpc.credentials.createInsecure()) as grpc.Client & Record<string, any>;
  }

  start(): void {
    this.stopped = false;
    this.subscribe();
  }

  stop(): void {
    this.stopped = true;
    this.call?.cancel();
    this.client.close();
  }

  private subscribe(): void {
    let retried = false;
    const retry = (reason: string) => {
      if (retried || this.stopped) return;
      retried = true;
      this.connected = false;
      this.emit("status", false, reason);
      setTimeout(() => this.subscribe(), this.reconnectDelayMs);
    };

    this.call = this.client.TelemetryStream({}) as grpc.ClientReadableStream<Frame>;

    this.call.on("data", (frame: Frame) => {
      if (!this.connected) {
        this.connected = true;
        this.emit("status", true, null);
      }
      this.emit("frame", frame);
    });
    this.call.on("error", (err: grpc.ServiceError) => retry(err.details || err.message));
    this.call.on("end", () => retry("Stream ended"));
  }
}
