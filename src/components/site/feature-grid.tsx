import { FeatureArt } from "@/components/site/illustrations";
import { Reveal } from "@/components/site/reveal";
import { features } from "@/lib/site";

export function FeatureGrid() {
  return (
    <div className="grid gap-6 md:grid-cols-2">
      {features.map((feature, index) => (
        <Reveal key={feature.title} delay={index * 0.06} className="h-full">
          <article className="flex h-full flex-col gap-6 rounded-2xl border border-border bg-background p-6">
            <FeatureArt kind={feature.illustration} />
            <div>
              <h3 className="text-xl font-semibold tracking-tight">
                {feature.title}
              </h3>
              <p className="mt-2.5 text-sm leading-relaxed text-muted-foreground">
                {feature.copy}
              </p>
            </div>
          </article>
        </Reveal>
      ))}
    </div>
  );
}
