import { Injectable } from "@nestjs/common";

interface Answer {
  origin: string;
  features: ReadonlySet<string>;
}

@Injectable()
export class ServerFeaturesService {
  private seen: ReadonlySet<string> | null = null;
  private lastAnswer: Answer | null = null;

  public saw(features: readonly string[]): void {
    this.seen = new Set(features);
  }

  public answered(origin: string, features: readonly string[]): void {
    this.lastAnswer = { origin, features: new Set(features) };
  }

  public follow(origin: string | null): void {
    const answer = this.lastAnswer;
    this.lastAnswer = null;
    this.seen = answer?.origin === origin ? answer.features : null;
  }

  public offers(feature: string): boolean {
    return this.seen?.has(feature) ?? false;
  }
}
