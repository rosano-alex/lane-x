declare const enum NodeFlags {
    CLEAN = 0,
    DIRTY = 1,
    QUEUED = 2,
    RUNNING = 4,
    DISPOSED = 8
}
interface Node {
    lane: number;
    flags: NodeFlags;
    observers?: Node[];
    mark(): void;
    run(): void;
}

declare class PulseNode<T> {
    value: T;
    version: number;
    observers: Node[];
    constructor(value: T);
    get(): T;
    set(next: T): void;
    /** Writes straight to the base value and notifies observers. */
    applyBase(next: T): void;
}

declare const enum LaneTypes {
    SYNC = 1,
    USER = 2,
    TRANSITION = 4,
    BACKGROUND = 8
}

declare class ComputedNode<T> implements Node {
    compute: () => T;
    value: T;
    lane: LaneTypes;
    flags: NodeFlags;
    constructor(fn: () => T);
    observers: Node[];
    get(): T;
    mark(): void;
    run(): void;
    private recompute;
}

type BridgeMessage = {
    type: "expose";
    id: string;
    value: any;
    kind: "pulse" | "computed";
    version: number;
} | {
    type: "update";
    id: string;
    value: any;
    version: number;
} | {
    type: "set";
    id: string;
    value: any;
} | {
    type: "subscribe";
    id: string;
} | {
    type: "unsubscribe";
    id: string;
} | {
    type: "dispose";
    id: string;
} | {
    type: "ping";
    timestamp: number;
} | {
    type: "pong";
    timestamp: number;
};
/**
 * Minimal transport the bridge needs. A MessagePort fits this (see the
 * worker entry point); so does any other channel, such as a native
 * thread bridge on React Native.
 */
interface BridgePort {
    postMessage(message: BridgeMessage): void;
    setListener(listener: (data: unknown) => void): void;
    close?(): void;
}
/** Mirror of a pulse on the other side of the bridge. Writes wait for the remote to confirm. */
declare class RemotePulse<T> extends PulseNode<T> {
    private bridge;
    readonly remoteId: string;
    connected: boolean;
    constructor(bridge: GraphBridge, id: string, initialValue: T);
    set(next: T): void;
    /** Updates the local value right away, then sends the write to the remote. */
    setOptimistic(next: T): void;
    _receiveUpdate(value: T): void;
    _disconnect(): void;
}
/** Mirror of a remote computed. Results arrive as messages and are stored in a local pulse. */
declare class RemoteComputed<T> {
    readonly remoteId: string;
    readonly pulse: PulseNode<T>;
    connected: boolean;
    constructor(id: string, initialValue: T);
    get(): T;
    _receiveUpdate(value: T): void;
    _disconnect(): void;
}
/** Keeps reactive nodes in sync across a BridgePort. */
declare class GraphBridge {
    private port;
    private exposed;
    private proxies;
    private active;
    private pendingSubscriptions;
    private pingWaiters;
    constructor(port: BridgePort);
    expose(id: string, node: PulseNode<any> | ComputedNode<any>): void;
    proxyPulse<T>(id: string, defaultValue?: T): RemotePulse<T>;
    proxyComputed<T>(id: string, defaultValue?: T): RemoteComputed<T>;
    awaitProxy<T>(id: string, kind: "pulse"): Promise<RemotePulse<T>>;
    awaitProxy<T>(id: string, kind: "computed"): Promise<RemoteComputed<T>>;
    send(msg: BridgeMessage): void;
    dispose(): void;
    /** Round-trip time to the remote, in milliseconds. */
    ping(): Promise<number>;
    private onMessage;
}

export { type BridgeMessage as B, ComputedNode as C, GraphBridge as G, LaneTypes as L, type Node as N, PulseNode as P, RemoteComputed as R, NodeFlags as a, type BridgePort as b, RemotePulse as c };
