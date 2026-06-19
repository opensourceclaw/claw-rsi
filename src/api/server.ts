/** claw-rsi v4.1.0 — PatternQueryAPI: Express HTTP server */
import express from "express";
import { PatternStore } from "../store/pattern_store.js";
import { CrossDomainPatterns } from "../cortex/cross_domain.js";
import { createRoutes } from "./routes.js";

export class PatternQueryAPI {
  private app: express.Application;
  private store: PatternStore;
  private crossDomain: CrossDomainPatterns;
  private port: number;
  private server: ReturnType<express.Application["listen"]> | null = null;

  constructor(options?: { port?: number; dbPath?: string }) {
    this.port = options?.port ?? 3001;
    this.store = new PatternStore(options?.dbPath);
    this.crossDomain = new CrossDomainPatterns(this.store);
    this.app = express();

    this.app.use(express.json());
    this.app.use(createRoutes(this.store, this.crossDomain));
  }

  async start(): Promise<void> {
    return new Promise((resolve) => {
      this.server = this.app.listen(this.port, () => {
        resolve();
      });
    });
  }

  async stop(): Promise<void> {
    return new Promise((resolve) => {
      this.store.close();
      if (this.server) {
        this.server.close(() => resolve());
      } else {
        resolve();
      }
    });
  }

  getApp(): express.Application {
    return this.app;
  }
}
