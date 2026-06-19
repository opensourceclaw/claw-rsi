/** claw-rsi v4.1.0 — REST API routes for PatternQueryAPI */
import { Router, type Request, type Response } from "express";
import { PatternStore } from "../store/pattern_store.js";
import { CrossDomainPatterns } from "../cortex/cross_domain.js";
import { PatternLibrary } from "../evolution/pattern_library.js";
import type { MinedPatternType, ExecutionTrajectory } from "../evolution/types.js";

export function createRoutes(store: PatternStore, crossDomain: CrossDomainPatterns): Router {
  const router = Router();

  // GET /health
  router.get("/health", (_req: Request, res: Response) => {
    res.json({ status: "ok", timestamp: Date.now() });
  });

  // GET /api/v1/patterns
  router.get("/api/v1/patterns", (req: Request, res: Response) => {
    try {
      const { type, project, minConfidence, minFrequency, limit, offset } = req.query;
      const result = store.query({
        type: type as MinedPatternType | undefined,
        project: project as string | undefined,
        minConfidence: minConfidence ? parseFloat(minConfidence as string) : undefined,
        minFrequency: minFrequency ? parseInt(minFrequency as string) : undefined,
        limit: limit ? Math.min(parseInt(limit as string), 100) : 20,
        offset: offset ? parseInt(offset as string) : 0,
      });
      store.recordQuery(`patterns:${type ?? ""}:${project ?? ""}`, result.total);
      res.json(result);
    } catch (err) {
      res.status(500).json({ error: "internal error", code: 500, detail: err instanceof Error ? err.message : String(err) });
    }
  });

  // GET /api/v1/patterns/cross-domain
  router.get("/api/v1/patterns/cross-domain", async (req: Request, res: Response) => {
    try {
      const patterns = await crossDomain.findCrossDomain();
      store.recordQuery("cross-domain", patterns.length);
      res.json({ count: patterns.length, patterns });
    } catch (err) {
      res.status(500).json({ error: "internal error", code: 500, detail: err instanceof Error ? err.message : String(err) });
    }
  });

  // GET /api/v1/patterns/search
  router.get("/api/v1/patterns/search", (req: Request, res: Response) => {
    try {
      const q = req.query.q as string;
      if (!q) { res.status(400).json({ error: "missing query parameter", code: 400 }); return; }
      const results = store.search(q, {
        type: req.query.type as MinedPatternType | undefined,
        project: req.query.project as string | undefined,
      });
      store.recordQuery(`search:${q.slice(0, 50)}`, results.length);
      res.json({ query: q, count: results.length, patterns: results });
    } catch (err) {
      res.status(500).json({ error: "internal error", code: 500 });
    }
  });

  // GET /api/v1/patterns/:id
  router.get("/api/v1/patterns/:id", (req: Request, res: Response) => {
    try {
      const pattern = store.getById(String(req.params.id!));
      pattern ? res.json(pattern) : res.status(404).json({ error: "not found", code: 404 });
    } catch {
      res.status(500).json({ error: "internal error", code: 500 });
    }
  });

  // POST /api/v1/patterns/mine
  router.post("/api/v1/patterns/mine", async (req: Request, res: Response) => {
    try {
      const { project, trajectories, persist } = req.body as {
        project: string;
        trajectories: ExecutionTrajectory[];
        persist?: boolean;
      };
      if (!project || !trajectories) {
        res.status(400).json({ error: "missing project or trajectories", code: 400 });
        return;
      }

      const lib = new PatternLibrary();
      const mined = lib.miner.mine(trajectories);
      if (persist) {
        store.insertBatch(mined);
      }
      store.recordQuery(`mine:${project}`, mined.length);

      res.json({
        success: true,
        mined: mined.length,
        merged: 0,
        total: await store.count(),
        patterns: mined,
      });
    } catch (err) {
      res.status(500).json({ error: "internal error", code: 500, detail: err instanceof Error ? err.message : String(err) });
    }
  });

  // GET /api/v1/stats
  router.get("/api/v1/stats", (req: Request, res: Response) => {
    try {
      res.json(store.getStats());
    } catch {
      res.status(500).json({ error: "internal error", code: 500 });
    }
  });

  return router;
}
