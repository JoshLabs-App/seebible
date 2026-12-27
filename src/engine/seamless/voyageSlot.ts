/**
 * VoyageDirector 极薄懒加载适配器：保持 SeamlessAtlasEngine 体积与行数极简
 */

import type * as maplibregl from 'maplibre-gl';
import type { RouteTransitionSpec } from '../../data/journeys/types';
import type { VoyageDebugState, VoyageDirector, VoyageRunOptions } from './voyageDirector';
import type { VoyageFrameMatrixInput } from './voyageVehicleRuntime';

export class VoyageSlot {
  private director: VoyageDirector | null = null;
  private sessionId = 0;

  constructor(
    private map: maplibregl.Map,
    private isDisposed: () => boolean,
    private getDirectedToken: () => number,
    private bumpDirectedToken: () => number,
    private onEnsureThree?: () => void,
  ) {
    (window as unknown as Record<string, unknown>).__seebibleVoyage = {
      getState: () => this.getDebugState(),
      setProgress: (t: number) => this.director?.setProgress(t, true),
    };
  }

  public start(spec: RouteTransitionSpec, opts?: Omit<VoyageRunOptions, 'token'>): void {
    if (this.isDisposed()) return;
    this.onEnsureThree?.();
    const token = this.bumpDirectedToken();
    const session = ++this.sessionId;
    const launch = (d: VoyageDirector) => {
      if (!this.isDisposed() && session === this.sessionId && token === this.getDirectedToken()) {
        d.start(spec, { ...opts, token });
      }
    };
    if (this.director) {
      launch(this.director);
      return;
    }
    void import('./voyageDirector').then(({ VoyageDirector }) => {
      if (this.isDisposed()) return;
      this.director ??= new VoyageDirector({
        map: this.map,
        isDisposed: this.isDisposed,
        getDirectedToken: this.getDirectedToken,
      });
      launch(this.director);
    });
  }

  public stop(): void {
    this.sessionId++;
    this.director?.stop();
  }

  public pauseCameraFollow(): void {
    this.director?.pauseCameraFollow();
  }

  /** 有船在走就让镜头重新跟船，返回 true；没有航行返回 false（调用方照旧做别的运镜） */
  public resumeCameraFollow(): boolean {
    if (!this.director || !this.isActive()) return false;
    this.director.resumeCameraFollow(this.bumpDirectedToken());
    return true;
  }

  public renderThreeVehicle(ctx: VoyageFrameMatrixInput): boolean {
    return this.director?.renderThreeVehicle(ctx) ?? false;
  }

  public getDebugState(): VoyageDebugState | null {
    return this.director?.getDebugState() ?? null;
  }

  public isActive(): boolean {
    return Boolean(this.director?.getDebugState().active);
  }

  public dispose(): void {
    this.director?.dispose();
    this.director = null;
    delete (window as unknown as { __seebibleVoyage?: unknown }).__seebibleVoyage;
  }
}
