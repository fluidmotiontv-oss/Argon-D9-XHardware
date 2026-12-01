import express from 'express';
import fs from 'fs';
import http from 'http';
import path from 'path';
import { execFile } from 'child_process';
import { promisify } from 'util';
import { fileURLToPath } from 'url';
import type {
  DiagnosticsReport,
  PortCheckResult,
  Product,
  RepoManifest,
  StorefrontOrder,
} from './src/types.ts';

const execFileAsync = promisify(execFile);
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const REPO_DIR = path.resolve(__dirname, '_repo');
const MANIFEST_PATH = path.join(REPO_DIR, 'manifest.json');
const PRODUCTS_PATH = path.join(REPO_DIR, 'products.json');
const ORDERS_PATH = path.join(REPO_DIR, 'orders.json');

function readManifest(): RepoManifest {
  const raw = fs.readFileSync(MANIFEST_PATH, 'utf-8');
  return JSON.parse(raw) as RepoManifest;
}

function readProducts(): Product[] {
  const raw = fs.readFileSync(PRODUCTS_PATH, 'utf-8');
  return JSON.parse(raw) as Product[];
}

function readOrders(): StorefrontOrder[] {
  if (!fs.existsSync(ORDERS_PATH)) {
    return [];
  }
  try {
    const raw = fs.readFileSync(ORDERS_PATH, 'utf-8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as StorefrontOrder[]) : [];
  } catch {
    return [];
  }
}

function writeOrders(orders: StorefrontOrder[]): void {
  fs.mkdirSync(REPO_DIR, { recursive: true });
  fs.writeFileSync(ORDERS_PATH, JSON.stringify(orders, null, 2), 'utf-8');
}

function parseProcNetTcpPorts(): number[] {
  const ports = new Set<number>();
  for (const procFile of ['/proc/net/tcp', '/proc/net/tcp6']) {
    if (!fs.existsSync(procFile)) continue;
    const lines = fs.readFileSync(procFile, 'utf-8').split('\n').slice(1);
    for (const line of lines) {
      const cols = line.trim().split(/\s+/);
      if (cols.length < 4) continue;
      // st === '0A' means TCP_LISTEN
      if (cols[3] !== '0A') continue;
      const hexPort = cols[1]?.split(':')[1];
      if (!hexPort) continue;
      const portNum = parseInt(hexPort, 16);
      if (Number.isFinite(portNum) && portNum > 0) {
        ports.add(portNum);
      }
    }
  }
  return Array.from(ports).sort((a, b) => a - b);
}

async function inspectListeningPorts(): Promise<{
  commandLabel: string;
  rawOutput: string;
  listeningPorts: Set<number>;
}> {
  const candidates: Array<{ bin: string; args: string[]; label: string }> = [
    { bin: 'lsof', args: ['-iTCP', '-sTCP:LISTEN', '-n', '-P'], label: 'lsof -iTCP -sTCP:LISTEN -n -P' },
    { bin: 'ss', args: ['-tlnp'], label: 'ss -tlnp' },
  ];

  for (const cmd of candidates) {
    try {
      const { stdout } = await execFileAsync(cmd.bin, cmd.args, { timeout: 2500 });
      const ports = new Set<number>();
      for (const line of stdout.split('\n')) {
        const matches = line.match(/:(\d+)\b/g);
        if (!matches) continue;
        for (const m of matches) {
          const p = Number(m.slice(1));
          if (Number.isFinite(p) && p > 0 && p <= 65535) {
            ports.add(p);
          }
        }
      }
      return {
        commandLabel: cmd.label,
        rawOutput: stdout.trim() || '(no active TCP listeners returned)',
        listeningPorts: ports,
      };
    } catch {
      // Fall through to next inspection method
    }
  }

  const procPorts = parseProcNetTcpPorts();
  const formatted = procPorts.length
    ? procPorts.map((p) => `LISTEN 0.0.0.0:${p} (via /proc/net/tcp)`).join('\n')
    : `LISTEN 0.0.0.0:${PORT} (active Express runtime)`;
  if (!procPorts.includes(PORT)) {
    procPorts.push(PORT);
  }
  return {
    commandLabel: 'procfs /proc/net/tcp (lsof/ss fallback)',
    rawOutput: formatted,
    listeningPorts: new Set(procPorts),
  };
}

async function inspectProcesses(): Promise<{ commandLabel: string; rawOutput: string }> {
  try {
    const { stdout } = await execFileAsync('ps', ['aux'], { timeout: 2500 });
    const filtered = stdout
      .split('\n')
      .filter((line, idx) => idx === 0 || /(python|node|tsx|vite|nginx|cloudflared)/i.test(line))
      .slice(0, 20)
      .join('\n');
    return {
      commandLabel: "ps aux | grep -E 'python|node'",
      rawOutput: filtered || `node pid=${process.pid} server.ts`,
    };
  } catch {
    return {
      commandLabel: 'process.pid runtime inspection',
      rawOutput: `PID ${process.pid} · Node ${process.version} · Express Storefront Gateway (port ${PORT})`,
    };
  }
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    const manifest = readManifest();
    res.json({
      ok: true,
      service: 'argon-dragon-9-storefront',
      port: PORT,
      activeCollectionId: manifest.activeCollectionId,
      timestamp: new Date().toISOString(),
    });
  });

  app.get('/api/storefront/bootstrap', (_req, res) => {
    try {
      const manifest = readManifest();
      const products = readProducts();
      const orders = readOrders();
      res.json({ manifest, products, orders });
    } catch (error) {
      res.status(500).json({
        error: 'Failed to load _repo/ configuration source of truth.',
        detail: error instanceof Error ? error.message : 'Unknown error',
      });
    }
  });

  app.post('/api/orders', (req, res) => {
    const body = req.body as {
      orderId?: string;
      customerName?: string;
      customerEmail?: string;
      shippingAddress?: string;
      postalCode?: string;
      paymentMethod?: 'wire' | 'cod' | 'invoice';
      items?: Array<{ productId: string; quantity: number }>;
    };

    const customerName = String(body?.customerName ?? '').trim();
    const customerEmail = String(body?.customerEmail ?? '').trim();
    const shippingAddress = String(body?.shippingAddress ?? '').trim();
    const postalCode = String(body?.postalCode ?? '').trim();
    const paymentMethod = body?.paymentMethod ?? 'wire';
    const requestedItems = Array.isArray(body?.items) ? body.items : [];

    if (!customerName || !customerEmail || !shippingAddress || !postalCode) {
      res.status(400).json({ error: 'All recipient verification fields are required.' });
      return;
    }

    if (requestedItems.length === 0) {
      res.status(400).json({ error: 'Order must contain at least one hardware line item.' });
      return;
    }

    if (!['wire', 'cod', 'invoice'].includes(paymentMethod)) {
      res.status(400).json({ error: 'Unsupported payment method.' });
      return;
    }

    const catalog = readProducts();
    const manifest = readManifest();
    const catalogById = new Map(catalog.map((p) => [p.id, p]));

    const resolvedItems: StorefrontOrder['items'] = [];
    let subtotal = 0;

    for (const entry of requestedItems) {
      const product = catalogById.get(String(entry.productId));
      const qty = Math.floor(Number(entry.quantity));
      if (!product || !Number.isFinite(qty) || qty < 1 || qty > 50) {
        res.status(400).json({ error: `Invalid item or quantity for ${String(entry.productId)}.` });
        return;
      }
      subtotal += product.price * qty;
      resolvedItems.push({
        productId: product.id,
        sku: product.sku,
        name: product.name,
        quantity: qty,
        unitPrice: product.price,
      });
    }

    const shippingFee = subtotal >= 1500 ? 0 : 45;
    const total = subtotal + shippingFee;
    const existingOrders = readOrders();
    const orderId =
      body?.orderId && /^AD9-\d{4,}$/.test(body.orderId)
        ? body.orderId
        : `AD9-${1040 + existingOrders.length + 1}`;

    const duplicate = existingOrders.find((o) => o.orderId === orderId);
    if (duplicate) {
      res.status(200).json(duplicate);
      return;
    }

    const order: StorefrontOrder = {
      orderId,
      collectionId: manifest.activeCollectionId,
      customerName,
      customerEmail,
      shippingAddress,
      postalCode,
      paymentMethod,
      items: resolvedItems,
      subtotal,
      shippingFee,
      total,
      status: 'Confirmed',
      createdAt: new Date().toISOString(),
    };

    const updatedOrders = [order, ...existingOrders].slice(0, 100);
    writeOrders(updatedOrders);
    res.status(201).json(order);
  });

  app.post('/api/storefront/sync-offline-orders', (req, res) => {
    const queued = Array.isArray(req.body?.orders) ? (req.body.orders as StorefrontOrder[]) : [];
    const catalog = readProducts();
    const catalogById = new Map(catalog.map((p) => [p.id, p]));
    const manifest = readManifest();
    const existing = readOrders();
    const existingIds = new Set(existing.map((o) => o.orderId));
    const newlySynced: StorefrontOrder[] = [];

    for (const candidate of queued) {
      if (!candidate || typeof candidate.orderId !== 'string' || existingIds.has(candidate.orderId)) {
        continue;
      }
      const items: StorefrontOrder['items'] = [];
      let subtotal = 0;
      for (const item of candidate.items ?? []) {
        const prod = catalogById.get(item.productId);
        const qty = Math.max(1, Math.min(50, Math.floor(Number(item.quantity) || 1)));
        if (!prod) continue;
        subtotal += prod.price * qty;
        items.push({
          productId: prod.id,
          sku: prod.sku,
          name: prod.name,
          quantity: qty,
          unitPrice: prod.price,
        });
      }
      if (items.length === 0) continue;
      const shippingFee = subtotal >= 1500 ? 0 : 45;
      const syncedOrder: StorefrontOrder = {
        orderId: candidate.orderId,
        collectionId: manifest.activeCollectionId,
        customerName: String(candidate.customerName || 'Offline Operator').slice(0, 120),
        customerEmail: String(candidate.customerEmail || 'operator@local').slice(0, 120),
        shippingAddress: String(candidate.shippingAddress || 'Verified Terminal').slice(0, 200),
        postalCode: String(candidate.postalCode || '00000').slice(0, 24),
        paymentMethod: ['wire', 'cod', 'invoice'].includes(candidate.paymentMethod)
          ? candidate.paymentMethod
          : 'wire',
        items,
        subtotal,
        shippingFee,
        total: subtotal + shippingFee,
        status: 'Synced',
        createdAt: candidate.createdAt || new Date().toISOString(),
      };
      newlySynced.push(syncedOrder);
      existingIds.add(syncedOrder.orderId);
    }

    const merged = [...newlySynced, ...existing].slice(0, 100);
    if (newlySynced.length > 0) {
      writeOrders(merged);
    }

    res.json({ syncedCount: newlySynced.length, orders: merged });
  });

  app.get('/api/system/diagnostics', async (_req, res) => {
    try {
      const manifest = readManifest();
      const [portScan, procScan] = await Promise.all([
        inspectListeningPorts(),
        inspectProcesses(),
      ]);

      const portMatrix: PortCheckResult[] = manifest.stackPorts.map((rule) => {
        const isListening = portScan.listeningPorts.has(rule.port);
        return {
          port: rule.port,
          service: rule.service,
          expectedProtocol: rule.protocol,
          listening: isListening,
          processHint: isListening ? 'Active TCP Socket' : 'Not bound in container sandbox',
          driftState: isListening ? 'Aligned' : 'Standby / Unbound',
        };
      });

      // Include the active Express/Vite preview gateway port
      portMatrix.unshift({
        port: PORT,
        service: 'Express + Vite PWA Gateway (Active Runtime)',
        expectedProtocol: 'HTTP/WS',
        listening: true,
        processHint: `PID ${process.pid} (Node ${process.version})`,
        driftState: 'Aligned',
      });

      const alignedCount = portMatrix.filter((p) => p.driftState === 'Aligned').length;
      const standbyCount = portMatrix.length - alignedCount;

      const report: DiagnosticsReport = {
        checkedAt: new Date().toISOString(),
        activeCollectionId: manifest.activeCollectionId,
        configSource: '_repo/manifest.json',
        runtimePort: PORT,
        nodeVersion: process.version,
        platform: `${process.platform}/${process.arch}`,
        uptimeSeconds: Math.round(process.uptime()),
        commandOutputs: {
          portsCommand: portScan.commandLabel,
          portsRaw: portScan.rawOutput,
          processesCommand: procScan.commandLabel,
          processesRaw: procScan.rawOutput,
        },
        portMatrix,
        driftSummary: {
          alignedCount,
          standbyCount,
          schemaVerified:
            Boolean(manifest.activeCollectionId) && Array.isArray(manifest.stackPorts),
        },
      };

      res.json(report);
    } catch (error) {
      res.status(500).json({
        error: 'Diagnostics check failed.',
        detail: error instanceof Error ? error.message : 'Unknown error',
      });
    }
  });

  app.put('/api/system/manifest', (req, res) => {
    try {
      const current = readManifest();
      const body = req.body as Partial<RepoManifest>;
      const nextCollectionId =
        typeof body.activeCollectionId === 'string' && body.activeCollectionId.trim().length >= 8
          ? body.activeCollectionId.trim()
          : current.activeCollectionId;
      const nextLatency =
        typeof body.syncTargetLatencyMs === 'number' &&
        body.syncTargetLatencyMs >= 5 &&
        body.syncTargetLatencyMs <= 5000
          ? Math.round(body.syncTargetLatencyMs)
          : current.syncTargetLatencyMs;

      const updated: RepoManifest = {
        ...current,
        activeCollectionId: nextCollectionId,
        syncTargetLatencyMs: nextLatency,
      };
      fs.writeFileSync(MANIFEST_PATH, JSON.stringify(updated, null, 2), 'utf-8');
      res.json(updated);
    } catch (error) {
      res.status(500).json({
        error: 'Failed to update _repo/manifest.json',
        detail: error instanceof Error ? error.message : 'Unknown error',
      });
    }
  });

  const httpServer = http.createServer(app);

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const disableHmr = process.env.DISABLE_HMR === 'true';
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: disableHmr ? false : { server: httpServer },
        ws: disableHmr ? false : undefined,
      },
      appType: 'spa',
    });

    if (disableHmr) {
      app.get('/@vite/client', async (_req, res, next) => {
        try {
          const result = await vite.transformRequest('/@vite/client');
          if (!result) {
            next();
            return;
          }
          const startMarker = 'const transport = normalizeModuleRunnerTransport(';
          const endMarker = 'let willUnload = false;';
          const startIdx = result.code.indexOf(startMarker);
          const endIdx = result.code.indexOf(endMarker);
          const patchedCode =
            startIdx !== -1 && endIdx !== -1 && endIdx > startIdx
              ? `${result.code.slice(0, startIdx)}const transport = normalizeModuleRunnerTransport({ connect() {}, disconnect() {}, send() {} });\n${result.code.slice(endIdx)}`
              : result.code;
          res.type('application/javascript').send(patchedCode);
        } catch (err) {
          next(err);
        }
      });
    }

    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Argon Dragon 9 Sovereign Storefront running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
