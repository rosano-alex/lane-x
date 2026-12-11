import { N as Node, a as NodeFlags, P as PulseNode, C as ComputedNode } from './bridge-C2eBZUad.mjs';
export { B as BridgeMessage, b as BridgePort, G as GraphBridge, L as LaneTypes, R as RemoteComputed, c as RemotePulse } from './bridge-C2eBZUad.mjs';

/** Left to right: pipe(x, f, g) is g(f(x)). */
declare function pipe<A>(a: A): A;
declare function pipe<A, B>(a: A, ab: (a: A) => B): B;
declare function pipe<A, B, C>(a: A, ab: (a: A) => B, bc: (b: B) => C): C;
declare function pipe<A, B, C, D>(a: A, ab: (a: A) => B, bc: (b: B) => C, cd: (c: C) => D): D;
declare function pipe<A, B, C, D, E>(a: A, ab: (a: A) => B, bc: (b: B) => C, cd: (c: C) => D, de: (d: D) => E): E;
/** Right to left: compose(f, g)(x) is f(g(x)). */
declare function compose<T>(...fns: Array<(v: T) => T>): (v: T) => T;

declare let epoch: number;
declare function tick(): void;

declare let activeObserver: Node | null;
declare function setObserver(node: Node | null): void;

declare class EffectNode implements Node {
    fn: () => void;
    lane: number;
    flags: NodeFlags;
    private readonly scope;
    constructor(fn: () => void, lane?: number);
    dispose(): void;
    mark(): void;
    run(): void;
}

type EffectKey<T = any, R = void> = symbol & {
    readonly __payload: T;
    readonly __result: R;
};
declare function defineEffect<T = any, R = void>(name: string): EffectKey<T, R>;
type EffectHandler<T = any, R = void> = (payload: T, resume: (value: R) => void) => void;
/** Raised when an effect throws. Install a handler to catch it. */
declare const ERROR: EffectKey<Error, void>;
/** Raised just before a scope is disposed. */
declare const DISPOSE: EffectKey<Scope, void>;
/** Groups pulse writes into one unit. */
declare const TRANSACTION: EffectKey<() => void, void>;
/**
 * Owns the nodes created inside it and disposes them together. Scopes also
 * hold effect handlers; perform() walks up the tree to find one.
 */
declare class Scope {
    parent: Scope | null;
    children: Set<Scope>;
    ownedNodes: Set<Node | PulseNode<any>>;
    cleanups: (() => void)[];
    handlers: Map<symbol, EffectHandler<any, any>>;
    disposed: boolean;
    constructor(parent?: Scope | null);
    run<T>(fn: () => T): T;
    fork(): Scope;
    handle<T, R>(key: EffectKey<T, R>, handler: EffectHandler<T, R>): this;
    /** True if this scope or any ancestor has a handler for `key`. */
    hasHandler<T, R>(key: EffectKey<T, R>): boolean;
    perform<T, R>(key: EffectKey<T, R>, payload: T): R | undefined;
    own(node: Node | PulseNode<any>): void;
    disown(node: Node | PulseNode<any>): void;
    onCleanup(fn: () => void): void;
    dispose(): void;
}
declare let activeScope: Scope | null;
declare function createScope(): Scope;
declare function perform<T, R>(key: EffectKey<T, R>, payload: T): R | undefined;
declare function onCleanup(fn: () => void): void;

type Priority = "sync" | "transition" | "idle";
/**
 * An isolated fork of pulse values. Writes inside run() stay in the lane
 * until commit() applies them to the base graph, or abort() drops them.
 */
declare class Lane {
    readonly id: number;
    readonly priority: Priority;
    pulseOverrides: Map<PulseNode<any>, any>;
    computedCache: Map<ComputedNode<any>, any>;
    dirtyComputeds: Set<ComputedNode<any>>;
    pendingEffects: Node[];
    status: "active" | "committed" | "aborted";
    scope: Scope | null;
    parent: Lane | null;
    constructor(priority: Priority, parent?: Lane | null);
    run<T>(fn: () => T): T;
    read<T>(pulse: PulseNode<T>): T;
    write<T>(pulse: PulseNode<T>, value: T): void;
    readComputed<T>(node: ComputedNode<T>): T;
    commit(): void;
    abort(): void;
    fork(priority?: Priority): Lane;
    private recompute;
    private invalidateDownstream;
    private cleanup;
}
declare let activeLane: Lane | null;
declare function forkLane(priority?: Priority): Lane;
/** Runs fn in a transition lane and commits it right away. */
declare function transition(fn: () => void): void;
/** Runs fn in a lane without committing, so the caller can check the result first. */
declare function speculate(fn: () => void, priority?: Priority): Lane;

declare function schedule(node: Node): void;

export { ComputedNode, DISPOSE, ERROR, type EffectHandler, type EffectKey, EffectNode, Lane, Node, NodeFlags, type Priority, PulseNode, Scope, TRANSACTION, activeLane, activeObserver, activeScope, compose, createScope, defineEffect, epoch, forkLane, onCleanup, perform, pipe, schedule, setObserver, speculate, tick, transition };
