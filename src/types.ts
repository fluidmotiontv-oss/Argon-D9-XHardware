export interface ProductSpecs {
  [key: string]: string;
}

export interface Product {
  id: string;
  sku: string;
  collectionId: string;
  name: string;
  category: string;
  price: number;
  stock: number;
  tag: string;
  summary: string;
  image: string;
  specs: ProductSpecs;
}

export interface StackPortRule {
  id: string;
  service: string;
  port: number;
  protocol: string;
  role: string;
  required: boolean;
}

export interface CollectionMeta {
  id: string;
  slug: string;
  name: string;
  description: string;
  updatedAt: string;
}

export interface RepoManifest {
  project: string;
  activeCollectionId: string;
  schemaVersion: string;
  syncTargetLatencyMs: number;
  stackPorts: StackPortRule[];
  collections: CollectionMeta[];
}

export interface CartItem {
  product: Product;
  quantity: number;
}

export interface StorefrontOrder {
  orderId: string;
  collectionId: string;
  customerName: string;
  customerEmail: string;
  shippingAddress: string;
  postalCode: string;
  paymentMethod: 'wire' | 'cod' | 'invoice';
  items: Array<{
    productId: string;
    sku: string;
    name: string;
    quantity: number;
    unitPrice: number;
  }>;
  subtotal: number;
  shippingFee: number;
  total: number;
  status: 'Confirmed' | 'Queued Offline' | 'Synced';
  createdAt: string;
}

export interface PortCheckResult {
  port: number;
  service: string;
  expectedProtocol: string;
  listening: boolean;
  processHint: string;
  driftState: 'Aligned' | 'Standby / Unbound';
}

export interface DiagnosticsReport {
  checkedAt: string;
  activeCollectionId: string;
  configSource: string;
  runtimePort: number;
  nodeVersion: string;
  platform: string;
  uptimeSeconds: number;
  commandOutputs: {
    portsCommand: string;
    portsRaw: string;
    processesCommand: string;
    processesRaw: string;
  };
  portMatrix: PortCheckResult[];
  driftSummary: {
    alignedCount: number;
    standbyCount: number;
    schemaVerified: boolean;
  };
}
